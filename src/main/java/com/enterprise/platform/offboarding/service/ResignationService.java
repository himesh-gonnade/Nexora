package com.enterprise.platform.offboarding.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
import com.enterprise.platform.offboarding.dto.OffboardingDtos.*;
import com.enterprise.platform.offboarding.model.*;
import com.enterprise.platform.offboarding.model.OffboardingEnums.*;
import com.enterprise.platform.offboarding.repo.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ResignationService {

    private static final Set<ResignationStatus> ACTIVE_RESIGNATION_STATUSES = EnumSet.of(
            ResignationStatus.PENDING_HR_REVIEW,
            ResignationStatus.UNDER_REVIEW,
            ResignationStatus.CLARIFICATION_REQUESTED,
            ResignationStatus.ACCEPTED,
            ResignationStatus.WITHDRAWAL_REQUESTED
    );

    private static final long MAX_DOC_BYTES = 10L * 1024 * 1024;

    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final OffboardingResignationRequestRepository resignationRepository;
    private final OffboardingResignationHistoryRepository historyRepository;
    private final OffboardingCaseRepository caseRepository;
    private final OffboardingDocumentRepository documentRepository;
    private final OffboardingService offboardingService;
    private final OffboardingNotificationService notificationService;
    private final AuditService auditService;

    // -------------------------------------------------------------------------
    // Employee Self-Service: Submit, Track, Respond, Withdraw
    // -------------------------------------------------------------------------
    @Transactional(readOnly = true)
    public EmployeePrefillDto getMyPrefill(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership m = membershipRepository.findByUserIdAndCompanyIdWithRoles(actor.getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));
        return EmployeePrefillDto.builder()
                .membershipId(m.getId())
                .userId(m.getUser().getId())
                .employeeId(m.getEmployeeId())
                .fullName(m.getUser().getFullName())
                .email(m.getUser().getEmail())
                .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                .designation(m.getDesignation())
                .reportingManagerId(m.getReportingManager() != null ? m.getReportingManager().getId() : null)
                .reportingManagerName(m.getReportingManager() != null ? m.getReportingManager().getFullName() : null)
                .employmentStatus(m.getEmploymentStatus())
                .hasActiveOffboarding(resignationRepository.existsByCompanyIdAndMembershipIdAndStatusIn(
                        companyId, m.getId(), ACTIVE_RESIGNATION_STATUSES))
                .build();
    }

    @Transactional
    public ResignationRequestDto submitResignation(
            SubmitResignationRequest req,
            MultipartFile letter,
            MultipartFile supportingDoc,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        CompanyMembership membership = membershipRepository.findByUserIdAndCompanyIdWithRoles(actor.getId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));

        if (membership.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(membership.getEmploymentStatus())) {
            throw ApiException.badRequest("Only active employees can submit a resignation request");
        }
        if (resignationRepository.existsByCompanyIdAndMembershipIdAndStatusIn(companyId, membership.getId(), ACTIVE_RESIGNATION_STATUSES)) {
            throw ApiException.conflict("You already have an active resignation request");
        }
        if (req.getProposedLastWorkingDay().isBefore(LocalDate.now())) {
            throw ApiException.badRequest("Proposed last working day cannot be in the past");
        }
        if (letter == null || letter.isEmpty()) {
            throw ApiException.badRequest("Formal resignation letter (PDF) is mandatory");
        }
        validatePdfLetter(letter);

        byte[] letterBytes = readBytes(letter, "resignation letter");
        String letterName = letter.getOriginalFilename() != null ? letter.getOriginalFilename().trim() : "resignation-letter.pdf";

        byte[] supportBytes = null;
        String supportName = null;
        String supportMime = null;
        if (supportingDoc != null && !supportingDoc.isEmpty()) {
            HiringService.validateDocumentFile(supportingDoc);
            supportBytes = readBytes(supportingDoc, "supporting document");
            supportName = supportingDoc.getOriginalFilename() != null ? supportingDoc.getOriginalFilename().trim() : "supporting.pdf";
            supportMime = HiringService.resolveContentType(supportName, supportingDoc.getContentType());
        }

        long seq = resignationRepository.countByCompanyId(companyId) + 1;
        String code = String.format("RES-%04d", seq);
        int noticeDays = membership.getNoticePeriodDays() != null ? membership.getNoticePeriodDays() : 30;

        OffboardingResignationRequest saved = resignationRepository.save(OffboardingResignationRequest.builder()
                .company(company)
                .requestCode(code)
                .membership(membership)
                .employeeUser(membership.getUser())
                .employeeIdCode(membership.getEmployeeId())
                .employeeName(membership.getUser().getFullName())
                .employeeEmail(membership.getUser().getEmail())
                .departmentName(membership.getDepartment() != null ? membership.getDepartment().getName() : null)
                .designation(membership.getDesignation())
                .reportingManager(membership.getReportingManager())
                .reportingManagerName(membership.getReportingManager() != null ? membership.getReportingManager().getFullName() : null)
                .submissionDate(LocalDate.now())
                .proposedLastWorkingDay(req.getProposedLastWorkingDay())
                .contractualNoticeDays(noticeDays)
                .reason(req.getReason().trim())
                .detailedExplanation(req.getDetailedExplanation().trim())
                .letterFilename(letterName)
                .letterContentType("application/pdf")
                .letterData(letterBytes)
                .supportDocFilename(supportName)
                .supportDocContentType(supportMime)
                .supportDocData(supportBytes)
                .status(ResignationStatus.PENDING_HR_REVIEW)
                .build());

        recordHistory(saved, "RESIGNATION_SUBMITTED", null, ResignationStatus.PENDING_HR_REVIEW,
                membership.getUser(), "EMPLOYEE", "Submitted resignation request (" + req.getReason().trim() + ")", null);

        notificationService.notifyRoles(company, null, Set.of("HR_MANAGER", "COMPANY_ADMIN"),
                "RESIGNATION_SUBMITTED",
                "New Resignation Request: " + saved.getEmployeeName(),
                saved.getEmployeeName() + " (" + code + ") submitted a resignation request. Proposed LWD: " + saved.getProposedLastWorkingDay());
        if (saved.getReportingManager() != null) {
            notificationService.notifyUser(company, null, saved.getReportingManager(),
                    "RESIGNATION_SUBMITTED",
                    "Team Member Resignation: " + saved.getEmployeeName(),
                    saved.getEmployeeName() + " submitted a resignation request (" + code + ").");
        }

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_SUBMITTED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Submitted resignation " + code + " with proposed LWD " + saved.getProposedLastWorkingDay(), null);
        return toDto(saved, true);
    }

    @Transactional(readOnly = true)
    public List<ResignationRequestDto> listMyResignations(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return resignationRepository.findAllByCompanyIdAndEmployeeUserIdOrderByCreatedAtDesc(companyId, actor.getId())
                .stream()
                .map(r -> toDto(r, true))
                .toList();
    }

    @Transactional
    public ResignationRequestDto respondToClarification(
            UUID resignationId,
            ClarificationRequest req,
            MultipartFile attachment,
            UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (!r.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("You can only respond to your own resignation request");
        }
        if (r.getStatus() != ResignationStatus.CLARIFICATION_REQUESTED) {
            throw ApiException.badRequest("Resignation request is not awaiting employee clarification");
        }

        ResignationStatus prev = r.getStatus();
        r.setStatus(ResignationStatus.UNDER_REVIEW);
        OffboardingResignationRequest saved = resignationRepository.save(r);

        recordHistory(saved, "CLARIFICATION_RESPONDED", prev, ResignationStatus.UNDER_REVIEW,
                r.getEmployeeUser(), "EMPLOYEE", req.getRemarks().trim(), attachment);

        notificationService.notifyRoles(r.getCompany(), null, Set.of("HR_MANAGER", "COMPANY_ADMIN"),
                "RESIGNATION_CLARIFICATION_RESPONDED",
                "Clarification Provided: " + r.getEmployeeName(),
                r.getEmployeeName() + " responded to HR clarification on " + r.getRequestCode() + ".");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_CLARIFICATION_RESPONDED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Employee responded to clarification (" + prev + " -> UNDER_REVIEW)", null);
        return toDto(saved, true);
    }

    @Transactional
    public ResignationRequestDto requestWithdrawal(UUID resignationId, WithdrawalRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (!r.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("You can only withdraw your own resignation request");
        }
        if (r.getStatus() != ResignationStatus.PENDING_HR_REVIEW
                && r.getStatus() != ResignationStatus.UNDER_REVIEW
                && r.getStatus() != ResignationStatus.CLARIFICATION_REQUESTED
                && r.getStatus() != ResignationStatus.ACCEPTED) {
            throw ApiException.badRequest("Withdrawal cannot be requested in current status: " + r.getStatus());
        }
        if (r.getOffboardingCase() != null && r.getOffboardingCase().getStatus() == OffboardingStatus.COMPLETED) {
            throw ApiException.badRequest("Cannot withdraw resignation after offboarding has been completed");
        }

        ResignationStatus prev = r.getStatus();
        r.setWithdrawalReason(req.getReason().trim());
        r.setWithdrawalRequestedAt(Instant.now());
        r.setStatus(ResignationStatus.WITHDRAWAL_REQUESTED);
        OffboardingResignationRequest saved = resignationRepository.save(r);

        recordHistory(saved, "WITHDRAWAL_REQUESTED", prev, ResignationStatus.WITHDRAWAL_REQUESTED,
                r.getEmployeeUser(), "EMPLOYEE", req.getReason().trim(), null);

        notificationService.notifyRoles(r.getCompany(), r.getOffboardingCase(), Set.of("HR_MANAGER", "COMPANY_ADMIN"),
                "RESIGNATION_WITHDRAWAL_REQUESTED",
                "Resignation Withdrawal Requested: " + r.getEmployeeName(),
                r.getEmployeeName() + " requested to withdraw resignation " + r.getRequestCode() + ".");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_WITHDRAWAL_REQUESTED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Employee requested withdrawal (" + prev + " -> WITHDRAWAL_REQUESTED): " + req.getReason().trim(), null);
        return toDto(saved, true);
    }

    // -------------------------------------------------------------------------
    // HR Resignation Management Dashboard & Review
    // -------------------------------------------------------------------------
    @Transactional(readOnly = true)
    public ResignationDashboardDto getDashboard() {
        UUID companyId = TenantContext.requireCompanyId();
        List<OffboardingResignationRequest> all = resignationRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        LocalDate horizon = LocalDate.now().plusDays(14);
        List<ResignationRequestDto> upcoming = all.stream()
                .filter(r -> r.getStatus() == ResignationStatus.ACCEPTED)
                .filter(r -> {
                    LocalDate lwd = r.getApprovedLastWorkingDay() != null ? r.getApprovedLastWorkingDay() : r.getProposedLastWorkingDay();
                    return lwd != null && !lwd.isAfter(horizon);
                })
                .map(r -> toDto(r, false))
                .toList();

        return ResignationDashboardDto.builder()
                .totalRequests(all.size())
                .pendingHrReview(all.stream().filter(r -> r.getStatus() == ResignationStatus.PENDING_HR_REVIEW).count())
                .underReview(all.stream().filter(r -> r.getStatus() == ResignationStatus.UNDER_REVIEW || r.getStatus() == ResignationStatus.CLARIFICATION_REQUESTED).count())
                .clarificationRequested(all.stream().filter(r -> r.getStatus() == ResignationStatus.CLARIFICATION_REQUESTED).count())
                .accepted(all.stream().filter(r -> r.getStatus() == ResignationStatus.ACCEPTED).count())
                .declined(all.stream().filter(r -> r.getStatus() == ResignationStatus.DECLINED).count())
                .withdrawalRequested(all.stream().filter(r -> r.getStatus() == ResignationStatus.WITHDRAWAL_REQUESTED).count())
                .withdrawn(all.stream().filter(r -> r.getStatus() == ResignationStatus.WITHDRAWN).count())
                .upcomingLastWorkingDays(upcoming)
                .build();
    }

    @Transactional(readOnly = true)
    public List<ResignationRequestDto> listResignations(
            String department,
            UUID membershipId,
            ResignationStatus status,
            LocalDate from,
            LocalDate to) {
        UUID companyId = TenantContext.requireCompanyId();
        return resignationRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .filter(r -> department == null || department.isBlank()
                        || (r.getDepartmentName() != null && r.getDepartmentName().equalsIgnoreCase(department.trim())))
                .filter(r -> membershipId == null || r.getMembership().getId().equals(membershipId))
                .filter(r -> status == null || r.getStatus() == status)
                .filter(r -> from == null || !r.getSubmissionDate().isBefore(from))
                .filter(r -> to == null || !r.getSubmissionDate().isAfter(to))
                .map(r -> toDto(r, false))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ResignationRequestDto> listTeamResignations(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        return resignationRepository.findAllByCompanyIdAndReportingManagerIdOrderByCreatedAtDesc(companyId, actor.getId())
                .stream()
                .map(r -> toDto(r, false))
                .toList();
    }

    @Transactional(readOnly = true)
    public ResignationRequestDto getResignation(UUID resignationId, UserPrincipal actor, boolean canViewAll) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyId(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        boolean isOwner = r.getEmployeeUser().getId().equals(actor.getId());
        boolean isManager = r.getReportingManager() != null && r.getReportingManager().getId().equals(actor.getId());
        if (!canViewAll && !isOwner && !isManager) {
            throw ApiException.forbidden("You are not authorized to view this resignation request");
        }
        return toDto(r, true);
    }

    @Transactional
    public ResignationRequestDto acceptResignation(UUID resignationId, AcceptResignationRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (r.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot approve their own resignation");
        }
        if (r.getStatus() == ResignationStatus.ACCEPTED && r.getOffboardingCase() != null) {
            throw ApiException.conflict("Resignation is already accepted and linked to an offboarding case");
        }
        if (r.getStatus() == ResignationStatus.DECLINED || r.getStatus() == ResignationStatus.WITHDRAWN) {
            throw ApiException.badRequest("Cannot accept a " + r.getStatus() + " resignation request");
        }

        LocalDate approvedLwd = req != null && req.getApprovedLastWorkingDay() != null
                ? req.getApprovedLastWorkingDay()
                : r.getProposedLastWorkingDay();
        if (!approvedLwd.equals(r.getProposedLastWorkingDay())
                && (req == null || req.getLwdChangeReason() == null || req.getLwdChangeReason().isBlank())) {
            throw ApiException.badRequest("A mandatory reason is required when modifying the proposed last working day");
        }

        User hrUser = userRepository.findById(actor.getId()).orElse(null);
        ResignationStatus prev = r.getStatus();
        int noticeDays = (req != null && req.getNoticePeriodDays() != null)
                ? req.getNoticePeriodDays()
                : r.getContractualNoticeDays();

        r.setApprovedLastWorkingDay(approvedLwd);
        r.setLwdChangeReason(req != null ? req.getLwdChangeReason() : null);
        r.setContractualNoticeDays(noticeDays);
        r.setHrReviewer(hrUser);
        r.setHrReviewedAt(Instant.now());
        r.setHrDecisionRemarks(req != null ? req.getHrDecisionRemarks() : null);
        r.setStatus(ResignationStatus.ACCEPTED);

        OffboardingCase obCase = offboardingService.createOffboardingFromAcceptedResignation(r, hrUser);
        r.setOffboardingCase(obCase);
        OffboardingResignationRequest saved = resignationRepository.save(r);

        recordHistory(saved, "RESIGNATION_ACCEPTED", prev, ResignationStatus.ACCEPTED,
                hrUser, "HR",
                "Accepted resignation. Approved LWD: " + approvedLwd
                        + (req != null && req.getHrDecisionRemarks() != null ? " — " + req.getHrDecisionRemarks() : ""),
                null);

        // Generate Acknowledgement & Acceptance documents
        generateResignationDocs(saved, obCase, hrUser);

        notificationService.notifyUser(r.getCompany(), obCase, r.getEmployeeUser(),
                "RESIGNATION_ACCEPTED",
                "Resignation Accepted & Notice Period Started",
                "Your resignation (" + r.getRequestCode() + ") has been accepted. Approved Last Working Day: " + approvedLwd + ".");
        if (r.getReportingManager() != null) {
            notificationService.notifyUser(r.getCompany(), obCase, r.getReportingManager(),
                    "RESIGNATION_ACCEPTED",
                    "Resignation Accepted: " + r.getEmployeeName(),
                    r.getEmployeeName() + "'s resignation was accepted by HR. Notice period started; LWD: " + approvedLwd + ".");
        }

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_ACCEPTED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Accepted resignation " + saved.getRequestCode() + " and created offboarding case " + obCase.getId(), null);
        return toDto(saved, true);
    }

    @Transactional
    public ResignationRequestDto declineResignation(UUID resignationId, DeclineResignationRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (r.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot decline their own resignation");
        }
        if (r.getStatus() == ResignationStatus.ACCEPTED || r.getStatus() == ResignationStatus.WITHDRAWN) {
            throw ApiException.badRequest("Cannot decline a " + r.getStatus() + " resignation");
        }

        User hrUser = userRepository.findById(actor.getId()).orElse(null);
        ResignationStatus prev = r.getStatus();
        r.setStatus(ResignationStatus.DECLINED);
        r.setHrReviewer(hrUser);
        r.setHrReviewedAt(Instant.now());
        r.setHrDecisionRemarks(req.getReason().trim());
        OffboardingResignationRequest saved = resignationRepository.save(r);

        recordHistory(saved, "RESIGNATION_DECLINED", prev, ResignationStatus.DECLINED,
                hrUser, "HR", req.getReason().trim(), null);

        notificationService.notifyUser(r.getCompany(), null, r.getEmployeeUser(),
                "RESIGNATION_DECLINED",
                "Resignation Request Declined",
                "Your resignation request (" + r.getRequestCode() + ") was declined by HR. Reason: " + req.getReason().trim());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_DECLINED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Declined resignation " + saved.getRequestCode() + ": " + req.getReason().trim(), null);
        return toDto(saved, true);
    }

    @Transactional
    public ResignationRequestDto requestClarification(UUID resignationId, ClarificationRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (r.getStatus() == ResignationStatus.ACCEPTED || r.getStatus() == ResignationStatus.DECLINED || r.getStatus() == ResignationStatus.WITHDRAWN) {
            throw ApiException.badRequest("Cannot request clarification in status: " + r.getStatus());
        }

        User hrUser = userRepository.findById(actor.getId()).orElse(null);
        ResignationStatus prev = r.getStatus();
        r.setStatus(ResignationStatus.CLARIFICATION_REQUESTED);
        OffboardingResignationRequest saved = resignationRepository.save(r);

        recordHistory(saved, "CLARIFICATION_REQUESTED", prev, ResignationStatus.CLARIFICATION_REQUESTED,
                hrUser, "HR", req.getRemarks().trim(), null);

        notificationService.notifyUser(r.getCompany(), null, r.getEmployeeUser(),
                "RESIGNATION_CLARIFICATION_REQUESTED",
                "HR Requested Clarification on Resignation",
                "HR requested clarification on " + r.getRequestCode() + ": " + req.getRemarks().trim());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_CLARIFICATION_REQUESTED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Requested clarification on " + saved.getRequestCode(), null);
        return toDto(saved, true);
    }

    @Transactional
    public ResignationRequestDto submitManagerReview(UUID resignationId, ManagerReviewRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (r.getEmployeeUser().getId().equals(actor.getId())) {
            throw ApiException.forbidden("Employees cannot submit a manager review on their own resignation");
        }
        User mgrUser = userRepository.findById(actor.getId()).orElse(null);
        r.setManagerRecommendation(req.getRecommendation());
        r.setManagerComments(req.getComments());
        r.setManagerReviewedBy(mgrUser);
        r.setManagerReviewedAt(Instant.now());
        OffboardingResignationRequest saved = resignationRepository.save(r);

        recordHistory(saved, "MANAGER_RECOMMENDATION", r.getStatus(), r.getStatus(),
                mgrUser, "REPORTING_MANAGER",
                req.getRecommendation() + (req.getComments() != null ? ": " + req.getComments() : ""), null);

        notificationService.notifyRoles(r.getCompany(), r.getOffboardingCase(), Set.of("HR_MANAGER", "COMPANY_ADMIN"),
                "MANAGER_RECOMMENDATION_SUBMITTED",
                "Manager Recommendation: " + r.getEmployeeName(),
                "Reporting manager submitted " + req.getRecommendation() + " for " + r.getRequestCode() + ".");

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_MANAGER_REVIEW", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Manager submitted recommendation " + req.getRecommendation(), null);
        return toDto(saved, true);
    }

    @Transactional
    public ResignationRequestDto reviewWithdrawal(UUID resignationId, WithdrawalDecisionRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (r.getStatus() != ResignationStatus.WITHDRAWAL_REQUESTED) {
            throw ApiException.badRequest("No pending withdrawal request for this resignation");
        }
        User hrUser = userRepository.findById(actor.getId()).orElse(null);
        r.setWithdrawalReviewedBy(hrUser);
        r.setWithdrawalReviewedAt(Instant.now());
        r.setWithdrawalDecisionRemarks(req.getRemarks().trim());

        if (req.isApproved()) {
            r.setStatus(ResignationStatus.WITHDRAWN);
            if (r.getOffboardingCase() != null) {
                offboardingService.formallyCancelOffboardingForWithdrawal(r.getOffboardingCase().getId(), req.getRemarks().trim(), hrUser);
            }
            recordHistory(r, "WITHDRAWAL_APPROVED", ResignationStatus.WITHDRAWAL_REQUESTED, ResignationStatus.WITHDRAWN,
                    hrUser, "HR", req.getRemarks().trim(), null);
            notificationService.notifyUser(r.getCompany(), null, r.getEmployeeUser(),
                    "RESIGNATION_WITHDRAWN",
                    "Resignation Withdrawal Approved",
                    "Your withdrawal request for " + r.getRequestCode() + " has been approved.");
        } else {
            ResignationStatus restoreStatus = r.getOffboardingCase() != null ? ResignationStatus.ACCEPTED : ResignationStatus.UNDER_REVIEW;
            r.setStatus(restoreStatus);
            recordHistory(r, "WITHDRAWAL_DECLINED", ResignationStatus.WITHDRAWAL_REQUESTED, restoreStatus,
                    hrUser, "HR", req.getRemarks().trim(), null);
            notificationService.notifyUser(r.getCompany(), r.getOffboardingCase(), r.getEmployeeUser(),
                    "RESIGNATION_WITHDRAWAL_DECLINED",
                    "Resignation Withdrawal Declined",
                    "Your withdrawal request for " + r.getRequestCode() + " was declined: " + req.getRemarks().trim());
        }

        OffboardingResignationRequest saved = resignationRepository.save(r);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                req.isApproved() ? "RESIGNATION_WITHDRAWAL_APPROVED" : "RESIGNATION_WITHDRAWAL_DECLINED",
                "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                req.getRemarks().trim(), null);
        return toDto(saved, true);
    }

    @Transactional
    public ResignationRequestDto amendApprovedLwd(UUID resignationId, AmendLwdRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyIdForUpdate(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        if (r.getStatus() != ResignationStatus.ACCEPTED) {
            throw ApiException.badRequest("Only accepted resignations can have approved LWD amended");
        }
        LocalDate oldLwd = r.getApprovedLastWorkingDay();
        r.setApprovedLastWorkingDay(req.getNewLastWorkingDay());
        r.setLwdChangeReason(req.getReason().trim());
        OffboardingResignationRequest saved = resignationRepository.save(r);

        if (r.getOffboardingCase() != null) {
            NoticePeriodAdjustmentRequest adj = new NoticePeriodAdjustmentRequest();
            adj.setAction("EXTEND_LWD");
            adj.setNewLastWorkingDay(req.getNewLastWorkingDay());
            adj.setReason(req.getReason().trim());
            offboardingService.adjustNoticePeriod(r.getOffboardingCase().getId(), adj, actor);
        }

        User hrUser = userRepository.findById(actor.getId()).orElse(null);
        recordHistory(saved, "LWD_AMENDED", ResignationStatus.ACCEPTED, ResignationStatus.ACCEPTED,
                hrUser, "HR", "LWD changed from " + oldLwd + " to " + req.getNewLastWorkingDay() + ": " + req.getReason().trim(), null);

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "RESIGNATION_LWD_AMENDED", "OFFBOARDING_RESIGNATION", saved.getId().toString(),
                "Amended LWD from " + oldLwd + " to " + req.getNewLastWorkingDay(), null);
        return toDto(saved, true);
    }

    @Transactional(readOnly = true)
    public HiringService.ResumeFilePayload downloadLetter(UUID resignationId, boolean supportDoc, UserPrincipal actor, boolean canViewAll) {
        UUID companyId = TenantContext.requireCompanyId();
        OffboardingResignationRequest r = resignationRepository.findByIdAndCompanyId(resignationId, companyId)
                .orElseThrow(() -> ApiException.notFound("Resignation request not found"));
        boolean isOwner = r.getEmployeeUser().getId().equals(actor.getId());
        boolean isManager = r.getReportingManager() != null && r.getReportingManager().getId().equals(actor.getId());
        if (!canViewAll && !isOwner && !isManager) {
            throw ApiException.forbidden("Not authorized to access resignation documents");
        }
        if (supportDoc) {
            if (r.getSupportDocData() == null) throw ApiException.notFound("No supporting document uploaded");
            return new HiringService.ResumeFilePayload(r.getSupportDocData(), r.getSupportDocFilename(), r.getSupportDocContentType());
        }
        return new HiringService.ResumeFilePayload(r.getLetterData(), r.getLetterFilename(), r.getLetterContentType());
    }

    // -------------------------------------------------------------------------
    // Helpers & Mappers
    // -------------------------------------------------------------------------
    private void generateResignationDocs(OffboardingResignationRequest r, OffboardingCase obCase, User actorUser) {
        if (!documentRepository.existsByResignationRequestIdAndDocumentType(r.getId(), ExitDocumentType.RESIGNATION_ACKNOWLEDGEMENT)) {
            documentRepository.save(OffboardingDocument.builder()
                    .company(r.getCompany()).offboardingCase(obCase).resignationRequest(r)
                    .documentType(ExitDocumentType.RESIGNATION_ACKNOWLEDGEMENT)
                    .title("Resignation Acknowledgement - " + r.getRequestCode())
                    .filename("resignation-acknowledgement-" + r.getRequestCode() + ".txt")
                    .contentType("text/plain")
                    .contentText("RESIGNATION ACKNOWLEDGEMENT\nCompany: " + r.getCompany().getName()
                            + "\nEmployee: " + r.getEmployeeName() + " (" + r.getEmployeeIdCode() + ")"
                            + "\nRequest Code: " + r.getRequestCode()
                            + "\nSubmission Date: " + r.getSubmissionDate()
                            + "\nReason: " + r.getReason() + "\n")
                    .generatedBy(actorUser).build());
        }
        if (!documentRepository.existsByResignationRequestIdAndDocumentType(r.getId(), ExitDocumentType.RESIGNATION_ACCEPTANCE)) {
            documentRepository.save(OffboardingDocument.builder()
                    .company(r.getCompany()).offboardingCase(obCase).resignationRequest(r)
                    .documentType(ExitDocumentType.RESIGNATION_ACCEPTANCE)
                    .title("Resignation Acceptance Confirmation - " + r.getRequestCode())
                    .filename("resignation-acceptance-" + r.getRequestCode() + ".txt")
                    .contentType("text/plain")
                    .contentText("RESIGNATION ACCEPTANCE CONFIRMATION\nCompany: " + r.getCompany().getName()
                            + "\nEmployee: " + r.getEmployeeName() + " (" + r.getEmployeeIdCode() + ")"
                            + "\nDepartment: " + (r.getDepartmentName() != null ? r.getDepartmentName() : "N/A")
                            + "\nApproved Last Working Day: " + r.getApprovedLastWorkingDay()
                            + "\nContractual Notice Period: " + r.getContractualNoticeDays() + " days\n")
                    .generatedBy(actorUser).build());
        }
    }

    private void recordHistory(
            OffboardingResignationRequest r,
            String actionType,
            ResignationStatus prev,
            ResignationStatus next,
            User actor,
            String role,
            String remarks,
            MultipartFile attachment) {
        byte[] bytes = null;
        String fname = null;
        String mime = null;
        if (attachment != null && !attachment.isEmpty()) {
            HiringService.validateDocumentFile(attachment);
            bytes = readBytes(attachment, "attachment");
            fname = attachment.getOriginalFilename() != null ? attachment.getOriginalFilename().trim() : "attachment.pdf";
            mime = HiringService.resolveContentType(fname, attachment.getContentType());
        }
        historyRepository.save(OffboardingResignationHistory.builder()
                .company(r.getCompany())
                .resignationRequest(r)
                .actionType(actionType)
                .previousStatus(prev)
                .newStatus(next)
                .actorUser(actor)
                .actorName(actor != null ? actor.getFullName() : "System")
                .actorRole(role)
                .remarks(remarks)
                .attachmentFilename(fname)
                .attachmentContentType(mime)
                .attachmentData(bytes)
                .build());
    }

    private void validatePdfLetter(MultipartFile file) {
        if (file.getSize() > MAX_DOC_BYTES) {
            throw ApiException.badRequest("Resignation letter must be 10 MB or smaller");
        }
        String name = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase(Locale.ROOT) : "";
        String ct = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        if (!name.endsWith(".pdf") && !ct.contains("pdf")) {
            throw ApiException.badRequest("Resignation letter must be uploaded in PDF format");
        }
    }

    private byte[] readBytes(MultipartFile file, String label) {
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read " + label);
        }
    }

    private ResignationRequestDto toDto(OffboardingResignationRequest r, boolean includeDetails) {
        List<ResignationHistoryDto> history = includeDetails
                ? historyRepository.findAllByResignationRequestIdOrderByCreatedAtAsc(r.getId()).stream()
                        .map(h -> ResignationHistoryDto.builder()
                                .id(h.getId())
                                .actionType(h.getActionType())
                                .previousStatus(h.getPreviousStatus())
                                .newStatus(h.getNewStatus())
                                .actorName(h.getActorName())
                                .actorRole(h.getActorRole())
                                .remarks(h.getRemarks())
                                .attachmentFilename(h.getAttachmentFilename())
                                .hasAttachment(h.getAttachmentData() != null && h.getAttachmentData().length > 0)
                                .createdAt(h.getCreatedAt())
                                .build())
                        .toList()
                : null;

        List<ResignationRequestDto> prevRes = includeDetails
                ? resignationRepository.findAllByCompanyIdAndEmployeeUserIdOrderByCreatedAtDesc(
                                r.getCompany().getId(), r.getEmployeeUser().getId())
                        .stream()
                        .filter(other -> !other.getId().equals(r.getId()))
                        .map(other -> toDto(other, false))
                        .toList()
                : null;

        List<OffboardingDocumentDto> docs = includeDetails
                ? documentRepository.findAllByResignationRequestIdOrderByGeneratedAtDesc(r.getId()).stream()
                        .map(d -> OffboardingDocumentDto.builder()
                                .id(d.getId())
                                .offboardingCaseId(d.getOffboardingCase() != null ? d.getOffboardingCase().getId() : null)
                                .resignationRequestId(d.getResignationRequest() != null ? d.getResignationRequest().getId() : null)
                                .documentType(d.getDocumentType())
                                .title(d.getTitle())
                                .filename(d.getFilename())
                                .contentType(d.getContentType())
                                .generatedByName(d.getGeneratedBy() != null ? d.getGeneratedBy().getFullName() : null)
                                .generatedAt(d.getGeneratedAt())
                                .build())
                        .toList()
                : null;

        List<ResignationTimelineStepDto> timeline = includeDetails
                ? offboardingService.buildResignationTimeline(r, r.getOffboardingCase())
                : null;

        return ResignationRequestDto.builder()
                .id(r.getId())
                .requestCode(r.getRequestCode())
                .membershipId(r.getMembership().getId())
                .employeeUserId(r.getEmployeeUser().getId())
                .employeeIdCode(r.getEmployeeIdCode())
                .employeeName(r.getEmployeeName())
                .employeeEmail(r.getEmployeeEmail())
                .departmentName(r.getDepartmentName())
                .designation(r.getDesignation())
                .reportingManagerId(r.getReportingManager() != null ? r.getReportingManager().getId() : null)
                .reportingManagerName(r.getReportingManagerName())
                .submissionDate(r.getSubmissionDate())
                .proposedLastWorkingDay(r.getProposedLastWorkingDay())
                .approvedLastWorkingDay(r.getApprovedLastWorkingDay())
                .contractualNoticeDays(r.getContractualNoticeDays())
                .reason(r.getReason())
                .detailedExplanation(r.getDetailedExplanation())
                .letterFilename(r.getLetterFilename())
                .hasSupportDoc(r.getSupportDocData() != null && r.getSupportDocData().length > 0)
                .supportDocFilename(r.getSupportDocFilename())
                .status(r.getStatus())
                .hrReviewerName(r.getHrReviewer() != null ? r.getHrReviewer().getFullName() : null)
                .hrReviewedAt(r.getHrReviewedAt())
                .hrDecisionRemarks(r.getHrDecisionRemarks())
                .lwdChangeReason(r.getLwdChangeReason())
                .managerRecommendation(r.getManagerRecommendation())
                .managerComments(r.getManagerComments())
                .managerReviewedByName(r.getManagerReviewedBy() != null ? r.getManagerReviewedBy().getFullName() : null)
                .managerReviewedAt(r.getManagerReviewedAt())
                .withdrawalReason(r.getWithdrawalReason())
                .withdrawalRequestedAt(r.getWithdrawalRequestedAt())
                .withdrawalReviewedByName(r.getWithdrawalReviewedBy() != null ? r.getWithdrawalReviewedBy().getFullName() : null)
                .withdrawalReviewedAt(r.getWithdrawalReviewedAt())
                .withdrawalDecisionRemarks(r.getWithdrawalDecisionRemarks())
                .offboardingCaseId(r.getOffboardingCase() != null ? r.getOffboardingCase().getId() : null)
                .createdAt(r.getCreatedAt())
                .history(history)
                .previousResignations(prevRes)
                .timeline(timeline)
                .documents(docs)
                .build();
    }
}
