package com.enterprise.platform.hiring;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.*;
import com.enterprise.platform.company.dto.CompanyAdminDtos.*;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.candidates.Candidate;
import com.enterprise.platform.hiring.candidates.CandidateRepository;
import com.enterprise.platform.hiring.candidates.CandidateResume;
import com.enterprise.platform.hiring.candidates.CandidateResumeRepository;
import com.enterprise.platform.hiring.dto.EmployeeConversionDtos.*;
import com.enterprise.platform.onboarding.*;
import com.enterprise.platform.permission.Permission;
import com.enterprise.platform.permission.PermissionRepository;
import com.enterprise.platform.permission.PermissionScope;
import com.enterprise.platform.role.Role;
import com.enterprise.platform.role.RoleRepository;
import com.enterprise.platform.role.RoleScope;
import com.enterprise.platform.role.RoleService;
import com.enterprise.platform.role.dto.RoleDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.user.UserStatus;
import com.enterprise.platform.user.UserType;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class EmployeeConversionService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long ACTIVATION_EXPIRY_HOURS = 72;

    private final OfferLetterRepository offerLetterRepository;
    private final JobApplicationRepository jobApplicationRepository;
    private final CandidateProfileRepository candidateProfileRepository;
    private final CandidateRepository candidateRepository;
    private final CandidateResumeRepository candidateResumeRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RoleService roleService;
    private final CompanyUserService companyUserService;
    private final PermissionRepository permissionRepository;
    private final EmployeeActivationTokenRepository activationTokenRepository;
    private final OnboardingRecordRepository onboardingRecordRepository;
    private final OnboardingService onboardingService;
    private final EmployeeOnboardingProfileRepository employeeOnboardingProfileRepository;
    private final EmployeeNotificationService notificationService;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    @Transactional
    public ConversionOptionsResponse getConversionOptions() {
        UUID companyId = TenantContext.requireCompanyId();
        ensureDefaultEmployeeRolesExist(companyId);

        List<DepartmentResponse> departments = companyUserService.listDepartments().stream()
                .filter(DepartmentResponse::isActive)
                .toList();
        List<RoleResponse> roles = roleService.listCompanyRoles();
        List<PermissionResponse> permissions = roleService.listCompanyPermissions();
        List<CompanyUserResponse> managers = companyUserService.listCompanyUsers().stream()
                .filter(u -> u.getStatus() == MembershipStatus.ACTIVE)
                .filter(u -> isEligibleReportingManagerRoleCodes(u.getRoles()))
                .toList();

        return ConversionOptionsResponse.builder()
                .departments(departments)
                .roles(roles)
                .permissions(permissions)
                .managers(managers)
                .build();
    }

    @Transactional
    public List<ConversionCandidateSummary> listConversionCandidates() {
        UUID companyId = TenantContext.requireCompanyId();
        ensureDefaultEmployeeRolesExist(companyId);

        List<OfferLetter> acceptedOffers = offerLetterRepository.findAllByCompanyIdOrderBySentAtDesc(companyId).stream()
                .filter(o -> o.getStatus() == OfferStatus.ACCEPTED)
                .toList();

        List<ConversionCandidateSummary> result = new ArrayList<>(acceptedOffers.stream()
                .map(offer -> toSummary(offer, companyId))
                .toList());

        // Also include direct-converted candidates from the Candidate Module (no OfferLetter)
        membershipRepository.findAllByCompanyId(companyId).stream()
                .filter(m -> m.getSourceOfferId() == null && m.getSourceCandidateRecordId() != null)
                .forEach(m -> {
                    Candidate cand = candidateRepository.findByIdAndCompanyId(m.getSourceCandidateRecordId(), companyId).orElse(null);
                    OnboardingRecord ob = onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                            .filter(r -> m.getId().equals(r.getActivatedMembership() != null ? r.getActivatedMembership().getId() : null))
                            .findFirst().orElse(null);
                    String convStatus = "ACTIVATED".equalsIgnoreCase(m.getAccountActivationStatus())
                            ? "ACCOUNT_ACTIVATED"
                            : "EMPLOYEE_ACCOUNT_CREATED";
                    result.add(ConversionCandidateSummary.builder()
                            .offerId(m.getId()) // fallback key for UI row
                            .candidateRecordId(m.getSourceCandidateRecordId())
                            .fullName(m.getUser().getFullName())
                            .personalEmail(m.getPersonalEmail() != null ? m.getPersonalEmail() : m.getUser().getEmail())
                            .phone(m.getUser().getPhone())
                            .address(m.getAddress())
                            .skills(cand != null ? cand.getSkillsSummary() : null)
                            .experienceYears(cand != null && cand.getTotalExperienceYears() != null ? cand.getTotalExperienceYears().intValue() : null)
                            .highestEducation(cand != null ? cand.getHighestEducation() : null)
                            .linkedinUrl(cand != null ? cand.getLinkedinUrl() : null)
                            .offeredDesignation(m.getDesignation())
                            .joiningDate(m.getJoiningDate())
                            .conversionStatus(convStatus)
                            .recruitmentStatus(cand != null ? cand.getRecruitmentStatus() : "SELECTED")
                            .accountActivationStatus(m.getAccountActivationStatus())
                            .onboardingStatus(ob != null ? ob.getStatus().name() : "NOT_STARTED")
                            .employmentStatus(m.getEmploymentStatus())
                            .membershipId(m.getId())
                            .employeeUserId(m.getUser().getId())
                            .employeeId(m.getEmployeeId())
                            .officialEmail(m.getUser().getEmail())
                            .departmentId(m.getDepartment() != null ? m.getDepartment().getId() : null)
                            .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                            .reportingManagerId(m.getReportingManager() != null ? m.getReportingManager().getId() : null)
                            .reportingManagerName(m.getReportingManager() != null ? m.getReportingManager().getFullName() : null)
                            .onboardingId(ob != null ? ob.getId() : null)
                            .suggestedEmployeeId(m.getEmployeeId())
                            .build());
                });

        return result;
    }

    @Transactional(readOnly = true)
    public List<EligibleCandidateDto> listEligibleCandidatesForConversion() {
        UUID companyId = TenantContext.requireCompanyId();
        List<Candidate> all = candidateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<EligibleCandidateDto> eligible = new ArrayList<>();
        String nextEmpId = generateNextEmployeeId(companyId);
        for (Candidate c : all) {
            if ("ARCHIVED".equalsIgnoreCase(c.getStatus())) {
                continue;
            }
            List<JobApplication> apps = jobApplicationRepository
                    .findAllByCandidateRecordIdAndCompanyIdOrderByAppliedAtDesc(c.getId(), companyId);
            JobApplication latestApp = apps.isEmpty() ? null : apps.get(0);
            OfferLetter acceptedOffer = null;
            if (latestApp != null) {
                acceptedOffer = offerLetterRepository.findByApplicationId(latestApp.getId())
                        .filter(o -> o.getStatus() == OfferStatus.ACCEPTED)
                        .orElse(null);
            }

            String recStatus = c.getRecruitmentStatus() != null ? c.getRecruitmentStatus().trim() : "";
            String lower = recStatus.toLowerCase(Locale.ROOT);
            boolean statusEligible = lower.contains("selected")
                    || lower.contains("offer accepted")
                    || lower.equals("hired")
                    || (latestApp != null && (latestApp.getStage() == ApplicationStage.SELECTED || latestApp.getStage() == ApplicationStage.HIRED))
                    || acceptedOffer != null;

            if (!statusEligible) {
                continue;
            }

            boolean alreadyConverted = membershipRepository.existsBySourceCandidateRecordId(c.getId())
                    || (acceptedOffer != null && membershipRepository.existsBySourceOfferId(acceptedOffer.getId()));

            Department dept = latestApp != null && latestApp.getJob() != null ? latestApp.getJob().getDepartment() : null;
            String position = latestApp != null && latestApp.getJob() != null
                    ? latestApp.getJob().getTitle()
                    : c.getCurrentDesignation();

            eligible.add(EligibleCandidateDto.builder()
                    .candidateId(c.getId())
                    .fullName(c.getFullName())
                    .email(c.getEmail())
                    .phone(c.getPhone())
                    .location(c.getLocation())
                    .appliedPosition(position)
                    .departmentId(dept != null ? dept.getId() : null)
                    .departmentName(dept != null ? dept.getName() : null)
                    .recruitmentStatus(recStatus.isEmpty() && latestApp != null ? latestApp.getStage().name() : recStatus)
                    .offerAccepted(acceptedOffer != null || lower.contains("offer accepted") || lower.contains("selected") || lower.equals("hired"))
                    .alreadyConverted(alreadyConverted)
                    .skills(c.getSkillsSummary())
                    .experienceYears(c.getTotalExperienceYears() != null ? c.getTotalExperienceYears().intValue() : null)
                    .highestEducation(c.getHighestEducation())
                    .linkedinUrl(c.getLinkedinUrl())
                    .applicationId(latestApp != null ? latestApp.getId() : null)
                    .offerId(acceptedOffer != null ? acceptedOffer.getId() : null)
                    .suggestedEmployeeId(nextEmpId)
                    .build());
        }
        return eligible;
    }

    @Transactional
    public ConvertCandidateResponse convertDirectCandidateToEmployee(
            UUID candidateId,
            ConvertCandidateRequest request,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findByIdForUpdate(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        Candidate candidate = candidateRepository.findByIdAndCompanyId(candidateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Candidate not found"));

        if ("ARCHIVED".equalsIgnoreCase(candidate.getStatus())) {
            throw ApiException.badRequest("Archived candidate cannot be converted");
        }
        if (membershipRepository.existsBySourceCandidateRecordId(candidateId)) {
            throw ApiException.conflict("This candidate has already been converted to an employee account");
        }

        List<JobApplication> apps = jobApplicationRepository
                .findAllByCandidateRecordIdAndCompanyIdOrderByAppliedAtDesc(candidateId, companyId);
        JobApplication latestApp = apps.isEmpty() ? null : apps.get(0);
        OfferLetter acceptedOffer = latestApp != null
                ? offerLetterRepository.findByApplicationId(latestApp.getId())
                        .filter(o -> o.getStatus() == OfferStatus.ACCEPTED)
                        .orElse(null)
                : null;

        if (acceptedOffer != null) {
            return convertCandidateToEmployee(acceptedOffer.getId(), request, actor);
        }

        String lower = (candidate.getRecruitmentStatus() != null ? candidate.getRecruitmentStatus().trim() : "").toLowerCase(Locale.ROOT);
        boolean eligible = lower.contains("selected")
                || lower.contains("offer accepted")
                || lower.equals("hired")
                || (latestApp != null && (latestApp.getStage() == ApplicationStage.SELECTED || latestApp.getStage() == ApplicationStage.HIRED));
        if (!eligible) {
            throw ApiException.badRequest("Candidate must be Selected or have Offer Accepted before employee conversion");
        }

        String officialEmail = request.getOfficialEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmailIgnoreCase(officialEmail).isPresent()) {
            throw ApiException.conflict("Official email '" + officialEmail + "' is already in use");
        }

        String employeeId = generateNextEmployeeId(companyId);
        if (membershipRepository.existsByCompanyIdAndEmployeeIdIgnoreCase(companyId, employeeId)) {
            throw ApiException.conflict("Employee ID '" + employeeId + "' already exists in this company");
        }

        String fullName = (request.getFullName() != null && !request.getFullName().isBlank())
                ? request.getFullName().trim()
                : candidate.getFullName();
        String phone = (request.getPhone() != null && !request.getPhone().isBlank())
                ? request.getPhone().trim()
                : candidate.getPhone();
        String address = (request.getAddress() != null && !request.getAddress().isBlank())
                ? request.getAddress().trim()
                : candidate.getLocation();

        Department department = null;
        if (request.getDepartmentId() != null) {
            department = departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId)
                    .orElseThrow(() -> ApiException.badRequest("Department does not belong to this company"));
        } else if (latestApp != null && latestApp.getJob() != null) {
            department = latestApp.getJob().getDepartment();
        }

        User reportingManager = resolveReportingManager(request.getReportingManagerId(), companyId);

        ensureDefaultEmployeeRolesExist(companyId);
        Set<Role> assignedRoles = resolveRoles(companyId, request.getRoleIds());
        Set<Permission> extraPermissions = resolveExtraPermissions(request.getExtraPermissionIds());

        User employeeUser = userRepository.save(User.builder()
                .email(officialEmail)
                .passwordHash(passwordEncoder.encode(UUID.randomUUID() + "!NexoraTemp9"))
                .fullName(fullName)
                .phone(phone)
                .userType(UserType.COMPANY_USER)
                .status(UserStatus.PENDING_INVITE)
                .emailVerified(false)
                .build());

        java.time.LocalDate joiningDate = request.getJoiningDate() != null ? request.getJoiningDate() : java.time.LocalDate.now();

        CompanyMembership membership = membershipRepository.save(CompanyMembership.builder()
                .user(employeeUser)
                .company(company)
                .department(department)
                .status(MembershipStatus.ACTIVE)
                .defaultCompany(true)
                .employeeId(employeeId)
                .designation(request.getDesignation().trim())
                .employmentType(request.getEmploymentType() != null && !request.getEmploymentType().isBlank()
                        ? request.getEmploymentType().trim()
                        : "FULL_TIME")
                .workLocation(request.getWorkLocation() != null && !request.getWorkLocation().isBlank()
                        ? request.getWorkLocation().trim()
                        : candidate.getLocation())
                .joiningDate(joiningDate)
                .personalEmail(candidate.getEmail())
                .address(address)
                .reportingManager(reportingManager)
                .sourceCandidateUser(candidate.getUser())
                .sourceCandidateRecordId(candidate.getId())
                .sourceApplicationId(latestApp != null ? latestApp.getId() : null)
                .accountActivationStatus("PENDING_ACTIVATION")
                .employmentStatus("PRE_ONBOARDING")
                .roles(assignedRoles)
                .extraPermissions(extraPermissions)
                .build());

        OnboardingRecord onboarding = onboardingService.triggerOnboardingForDirectCandidate(
                company,
                employeeUser,
                candidate.getId(),
                latestApp != null ? latestApp.getId() : null,
                null,
                request.getDesignation().trim(),
                joiningDate,
                department,
                candidate.getEmail(),
                phone,
                address
        );
        onboarding.setEmployeeIdCode(employeeId);
        onboarding.setActivatedMembership(membership);
        onboarding.setReportingManager(reportingManager);
        onboardingRecordRepository.save(onboarding);

        candidate.setStatus("HIRED");
        candidateRepository.save(candidate);

        String rawToken = generateOpaqueToken();
        Instant expiresAt = Instant.now().plus(ACTIVATION_EXPIRY_HOURS, ChronoUnit.HOURS);
        activationTokenRepository.save(EmployeeActivationToken.builder()
                .user(employeeUser)
                .company(company)
                .membership(membership)
                .tokenHash(sha256(rawToken))
                .expiresAt(expiresAt)
                .build());

        String activationLink = "/activate-account?token=" + rawToken;
        notificationService.sendEmployeeActivationNotification(
                candidate.getEmail(),
                fullName,
                company.getName(),
                officialEmail,
                employeeId,
                activationLink
        );

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "EMPLOYEE_CONVERTED", "COMPANY_MEMBERSHIP", membership.getId().toString(),
                "Converted candidate " + candidate.getEmail() + " (Candidate Module) to employee " + employeeId + " (" + officialEmail + ")", null);

        return ConvertCandidateResponse.builder()
                .membershipId(membership.getId())
                .employeeUserId(employeeUser.getId())
                .employeeId(employeeId)
                .officialEmail(officialEmail)
                .personalEmail(candidate.getEmail())
                .fullName(fullName)
                .designation(membership.getDesignation())
                .membershipStatus(membership.getStatus())
                .accountActivationStatus(membership.getAccountActivationStatus())
                .employmentStatus(membership.getEmploymentStatus())
                .onboardingId(onboarding.getId())
                .reportingManagerName(reportingManager != null ? reportingManager.getFullName() : null)
                .activationLink(activationLink)
                .activationExpiresAt(expiresAt)
                .build();
    }

    @Transactional
    public ConversionCandidateSummary getConversionCandidate(UUID offerId) {
        UUID companyId = TenantContext.requireCompanyId();
        ensureDefaultEmployeeRolesExist(companyId);

        OfferLetter offer = offerLetterRepository.findById(offerId)
                .filter(o -> o.getCompany().getId().equals(companyId))
                .orElseThrow(() -> ApiException.notFound("Accepted offer not found"));
        if (offer.getStatus() != OfferStatus.ACCEPTED) {
            throw ApiException.badRequest("Only accepted offers can be converted to employees");
        }
        return toSummary(offer, companyId);
    }

    @Transactional
    public ConvertCandidateResponse convertCandidateToEmployee(
            UUID offerId,
            ConvertCandidateRequest request,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findByIdForUpdate(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        OfferLetter offer = offerLetterRepository.findById(offerId)
                .filter(o -> o.getCompany().getId().equals(companyId))
                .orElseThrow(() -> ApiException.notFound("Offer letter not found"));

        if (offer.getStatus() != OfferStatus.ACCEPTED) {
            throw ApiException.badRequest("Candidate must accept the offer before employee conversion");
        }
        if (membershipRepository.existsBySourceOfferId(offerId)) {
            throw ApiException.conflict("An employee account has already been created for this accepted offer");
        }

        String officialEmail = request.getOfficialEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmailIgnoreCase(officialEmail).isPresent()) {
            throw ApiException.conflict("Official email '" + officialEmail + "' is already in use");
        }

        String employeeId = generateNextEmployeeId(companyId);
        if (membershipRepository.existsByCompanyIdAndEmployeeIdIgnoreCase(companyId, employeeId)) {
            throw ApiException.conflict("Employee ID '" + employeeId + "' already exists in this company");
        }

        JobApplication app = offer.getApplication();
        User candidateUser = app.getCandidate();
        CandidateProfile profile = candidateProfileRepository.findByUserId(candidateUser.getId()).orElse(null);
        Candidate centralizedCandidate = app.getCandidateRecord() != null
                ? candidateRepository.findByIdAndCompanyId(app.getCandidateRecord().getId(), companyId).orElse(null)
                : null;

        String fullName = (request.getFullName() != null && !request.getFullName().isBlank())
                ? request.getFullName().trim()
                : candidateUser.getFullName();
        String phone = (request.getPhone() != null && !request.getPhone().isBlank())
                ? request.getPhone().trim()
                : (centralizedCandidate != null && centralizedCandidate.getPhone() != null
                        ? centralizedCandidate.getPhone()
                        : candidateUser.getPhone());
        String address = (request.getAddress() != null && !request.getAddress().isBlank())
                ? request.getAddress().trim()
                : (profile != null && profile.getLocation() != null
                        ? profile.getLocation()
                        : (centralizedCandidate != null ? centralizedCandidate.getLocation() : null));

        Department department = null;
        if (request.getDepartmentId() != null) {
            department = departmentRepository.findByIdAndCompanyId(request.getDepartmentId(), companyId)
                    .orElseThrow(() -> ApiException.badRequest("Department does not belong to this company"));
        } else if (app.getJob().getDepartment() != null) {
            department = app.getJob().getDepartment();
        }

        User reportingManager = resolveReportingManager(request.getReportingManagerId(), companyId);

        Set<Role> assignedRoles = resolveRoles(companyId, request.getRoleIds());
        Set<Permission> extraPermissions = resolveExtraPermissions(request.getExtraPermissionIds());

        // 1. Create Official Employee User Account (status PENDING until activation link is used)
        User employeeUser = userRepository.save(User.builder()
                .email(officialEmail)
                .passwordHash(passwordEncoder.encode(UUID.randomUUID() + "!NexoraTemp9"))
                .fullName(fullName)
                .phone(phone)
                .userType(UserType.COMPANY_USER)
                .status(UserStatus.PENDING_INVITE)
                .emailVerified(false)
                .build());

        // 2. Create Company Membership linking candidate -> employee
        CompanyMembership membership = membershipRepository.save(CompanyMembership.builder()
                .user(employeeUser)
                .company(company)
                .department(department)
                .status(MembershipStatus.ACTIVE)
                .defaultCompany(true)
                .employeeId(employeeId)
                .designation(request.getDesignation().trim())
                .employmentType(request.getEmploymentType() != null && !request.getEmploymentType().isBlank()
                        ? request.getEmploymentType().trim()
                        : app.getJob().getEmploymentType().name())
                .workLocation(request.getWorkLocation() != null && !request.getWorkLocation().isBlank()
                        ? request.getWorkLocation().trim()
                        : app.getJob().getLocation())
                .joiningDate(request.getJoiningDate() != null ? request.getJoiningDate() : offer.getStartDate())
                .personalEmail(candidateUser.getEmail())
                .address(address)
                .reportingManager(reportingManager)
                .sourceCandidateUser(candidateUser)
                .sourceCandidateRecordId(centralizedCandidate != null ? centralizedCandidate.getId()
                        : (app.getCandidateRecord() != null ? app.getCandidateRecord().getId() : null))
                .sourceApplicationId(app.getId())
                .sourceOfferId(offer.getId())
                .accountActivationStatus("PENDING_ACTIVATION")
                .employmentStatus("PRE_ONBOARDING")
                .roles(assignedRoles)
                .extraPermissions(extraPermissions)
                .build());

        // 3. Link or create OnboardingRecord so official employee login continues seamlessly
        OnboardingRecord onboarding = onboardingRecordRepository.findByOfferId(offer.getId()).orElse(null);
        if (onboarding == null) {
            onboardingService.triggerOnboardingForAcceptedOffer(
                    company, candidateUser, app.getId(), offer.getId(), offer.getPositionTitle(), offer.getStartDate()
            );
            onboarding = onboardingRecordRepository.findByOfferId(offer.getId())
                    .orElseThrow(() -> ApiException.badRequest("Failed to initialize onboarding record"));
        }
        onboarding.setEmployeeUser(employeeUser);
        onboarding.setEmployeeIdCode(employeeId);
        onboarding.setActivatedMembership(membership);
        onboarding.setDepartment(department);
        onboarding.setReportingManager(reportingManager);
        onboarding.setPositionTitle(request.getDesignation().trim());
        onboarding.setStartDate(membership.getJoiningDate());
        onboarding.setActivationStatus(EmployeeActivationStatus.READY_FOR_ACTIVATION);
        if (onboarding.getStatus() == OnboardingStatus.NOT_STARTED) {
            onboarding.setStatus(OnboardingStatus.IN_PROGRESS);
        }
        onboardingRecordRepository.save(onboarding);

        // Pre-populate EmployeeOnboardingProfile from existing candidate info so nothing is asked twice
        if (employeeOnboardingProfileRepository.findByOnboardingIdAndCompanyId(onboarding.getId(), companyId).isEmpty()) {
            employeeOnboardingProfileRepository.save(EmployeeOnboardingProfile.builder()
                    .company(company)
                    .onboarding(onboarding)
                    .user(employeeUser)
                    .personalEmail(candidateUser.getEmail())
                    .phone(phone)
                    .address(address)
                    .build());
        }

        // 4. Update centralized Candidate status to HIRED while preserving original record
        if (centralizedCandidate != null) {
            centralizedCandidate.setStatus("HIRED");
            candidateRepository.save(centralizedCandidate);
        }

        // 5. Generate secure time-limited activation token & send notification to personal email
        String rawToken = generateOpaqueToken();
        Instant expiresAt = Instant.now().plus(ACTIVATION_EXPIRY_HOURS, ChronoUnit.HOURS);
        activationTokenRepository.save(EmployeeActivationToken.builder()
                .user(employeeUser)
                .company(company)
                .membership(membership)
                .tokenHash(sha256(rawToken))
                .expiresAt(expiresAt)
                .build());

        String activationLink = "/activate-account?token=" + rawToken;
        notificationService.sendEmployeeActivationNotification(
                candidateUser.getEmail(),
                fullName,
                company.getName(),
                officialEmail,
                employeeId,
                activationLink
        );

        // 6. Audit logs for conversion, role assignment & manager assignment
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "EMPLOYEE_CONVERTED", "COMPANY_MEMBERSHIP", membership.getId().toString(),
                "Converted candidate " + candidateUser.getEmail() + " to employee " + employeeId + " (" + officialEmail + ")", null);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "EMPLOYEE_ROLE_ASSIGNED", "COMPANY_MEMBERSHIP", membership.getId().toString(),
                "Assigned roles: " + assignedRoles.stream().map(Role::getCode).toList(), null);
        if (reportingManager != null) {
            auditService.log(companyId, actor.getId(), actor.getEmail(),
                    "REPORTING_MANAGER_ASSIGNED", "COMPANY_MEMBERSHIP", membership.getId().toString(),
                    "Assigned reporting manager: " + reportingManager.getEmail(), null);
        }

        return ConvertCandidateResponse.builder()
                .membershipId(membership.getId())
                .employeeUserId(employeeUser.getId())
                .employeeId(employeeId)
                .officialEmail(officialEmail)
                .personalEmail(candidateUser.getEmail())
                .fullName(fullName)
                .designation(membership.getDesignation())
                .membershipStatus(membership.getStatus())
                .accountActivationStatus(membership.getAccountActivationStatus())
                .employmentStatus(membership.getEmploymentStatus())
                .onboardingId(onboarding.getId())
                .reportingManagerName(reportingManager != null ? reportingManager.getFullName() : null)
                .activationLink(activationLink)
                .activationExpiresAt(expiresAt)
                .build();
    }

    @Transactional
    public ConvertCandidateResponse resendActivationLink(UUID offerId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership membership = membershipRepository.findBySourceOfferId(offerId)
                .filter(m -> m.getCompany().getId().equals(companyId))
                .or(() -> membershipRepository.findByIdAndCompanyId(offerId, companyId))
                .orElseThrow(() -> ApiException.notFound("Converted employee account not found"));

        if ("ACTIVATED".equalsIgnoreCase(membership.getAccountActivationStatus())
                && membership.getUser().getStatus() == UserStatus.ACTIVE) {
            throw ApiException.badRequest("Employee account is already activated");
        }

        String rawToken = generateOpaqueToken();
        Instant expiresAt = Instant.now().plus(ACTIVATION_EXPIRY_HOURS, ChronoUnit.HOURS);
        activationTokenRepository.save(EmployeeActivationToken.builder()
                .user(membership.getUser())
                .company(membership.getCompany())
                .membership(membership)
                .tokenHash(sha256(rawToken))
                .expiresAt(expiresAt)
                .build());

        String activationLink = "/activate-account?token=" + rawToken;
        String personalEmail = membership.getPersonalEmail() != null
                ? membership.getPersonalEmail()
                : membership.getUser().getEmail();
        notificationService.sendEmployeeActivationNotification(
                personalEmail,
                membership.getUser().getFullName(),
                membership.getCompany().getName(),
                membership.getUser().getEmail(),
                membership.getEmployeeId(),
                activationLink
        );

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ACTIVATION_LINK_RESENT", "COMPANY_MEMBERSHIP", membership.getId().toString(),
                "Resent activation link to " + personalEmail, null);

        OnboardingRecord onboarding = onboardingRecordRepository.findByOfferId(offerId).orElse(null);

        return ConvertCandidateResponse.builder()
                .membershipId(membership.getId())
                .employeeUserId(membership.getUser().getId())
                .employeeId(membership.getEmployeeId())
                .officialEmail(membership.getUser().getEmail())
                .personalEmail(personalEmail)
                .fullName(membership.getUser().getFullName())
                .designation(membership.getDesignation())
                .membershipStatus(membership.getStatus())
                .accountActivationStatus(membership.getAccountActivationStatus())
                .employmentStatus(membership.getEmploymentStatus())
                .onboardingId(onboarding != null ? onboarding.getId() : null)
                .reportingManagerName(membership.getReportingManager() != null ? membership.getReportingManager().getFullName() : null)
                .activationLink(activationLink)
                .activationExpiresAt(expiresAt)
                .build();
    }

    private ConversionCandidateSummary toSummary(OfferLetter offer, UUID companyId) {
        JobApplication app = offer.getApplication();
        User candidateUser = app.getCandidate();
        CandidateProfile profile = candidateProfileRepository.findByUserId(candidateUser.getId()).orElse(null);
        Candidate centralized = app.getCandidateRecord() != null
                ? candidateRepository.findByIdAndCompanyId(app.getCandidateRecord().getId(), companyId).orElse(null)
                : null;
        CompanyMembership membership = membershipRepository.findBySourceOfferId(offer.getId()).orElse(null);
        OnboardingRecord onboarding = onboardingRecordRepository.findByOfferId(offer.getId()).orElse(null);

        boolean hasCentralResume = centralized != null && !candidateResumeRepository
                .findAllByCandidateIdAndCompanyIdOrderByUploadedAtDesc(centralized.getId(), companyId).isEmpty();
        String resumeFilename = app.getResumeSnapshotFilename();
        if ((resumeFilename == null || resumeFilename.isBlank()) && centralized != null) {
            List<CandidateResume> resumes = candidateResumeRepository
                    .findAllByCandidateIdAndCompanyIdOrderByUploadedAtDesc(centralized.getId(), companyId);
            if (!resumes.isEmpty()) {
                resumeFilename = resumes.get(0).getFileName();
            }
        }

        String conversionStatus;
        if (membership == null) {
            conversionStatus = "PENDING_ACCOUNT_CREATION";
        } else if ("ACTIVATED".equalsIgnoreCase(membership.getAccountActivationStatus())) {
            conversionStatus = "ACCOUNT_ACTIVATED";
        } else {
            conversionStatus = "EMPLOYEE_ACCOUNT_CREATED";
        }

        return ConversionCandidateSummary.builder()
                .offerId(offer.getId())
                .applicationId(app.getId())
                .jobId(app.getJob().getId())
                .jobTitle(app.getJob().getTitle())
                .candidateUserId(candidateUser.getId())
                .candidateRecordId(centralized != null ? centralized.getId()
                        : (app.getCandidateRecord() != null ? app.getCandidateRecord().getId() : null))
                .fullName(candidateUser.getFullName())
                .personalEmail(candidateUser.getEmail())
                .phone(centralized != null && centralized.getPhone() != null ? centralized.getPhone() : candidateUser.getPhone())
                .address(profile != null && profile.getLocation() != null
                        ? profile.getLocation()
                        : (centralized != null ? centralized.getLocation() : null))
                .skills(profile != null && profile.getSkills() != null
                        ? profile.getSkills()
                        : (centralized != null ? centralized.getSkillsSummary() : null))
                .experienceYears(profile != null ? profile.getExperienceYears()
                        : (centralized != null && centralized.getTotalExperienceYears() != null
                                ? centralized.getTotalExperienceYears().intValue() : null))
                .highestEducation(profile != null && profile.getEducationalQualification() != null
                        ? profile.getEducationalQualification()
                        : (centralized != null ? centralized.getHighestEducation() : null))
                .linkedinUrl(profile != null && profile.getLinkedinUrl() != null
                        ? profile.getLinkedinUrl()
                        : (centralized != null ? centralized.getLinkedinUrl() : null))
                .resumeFilename(resumeFilename)
                .hasResume((app.getResumeSnapshotUrl() != null && !app.getResumeSnapshotUrl().isBlank()) || hasCentralResume)
                .offeredDesignation(offer.getPositionTitle())
                .offeredCtc(offer.getSalaryOffered())
                .joiningDate(offer.getStartDate())
                .offerTerms(offer.getTerms())
                .offerSentAt(offer.getSentAt())
                .offerAcceptedAt(offer.getRespondedAt())
                .conversionStatus(conversionStatus)
                .recruitmentStatus(app.getStage().name())
                .accountActivationStatus(membership != null ? membership.getAccountActivationStatus() : "NOT_CREATED")
                .onboardingStatus(onboarding != null ? onboarding.getStatus().name() : "NOT_STARTED")
                .employmentStatus(membership != null ? membership.getEmploymentStatus() : "CANDIDATE")
                .membershipId(membership != null ? membership.getId() : null)
                .employeeUserId(membership != null ? membership.getUser().getId() : null)
                .employeeId(membership != null ? membership.getEmployeeId() : null)
                .officialEmail(membership != null ? membership.getUser().getEmail() : null)
                .departmentId(membership != null && membership.getDepartment() != null
                        ? membership.getDepartment().getId()
                        : (app.getJob().getDepartment() != null ? app.getJob().getDepartment().getId() : null))
                .departmentName(membership != null && membership.getDepartment() != null
                        ? membership.getDepartment().getName()
                        : (app.getJob().getDepartment() != null ? app.getJob().getDepartment().getName() : null))
                .reportingManagerId(membership != null && membership.getReportingManager() != null
                        ? membership.getReportingManager().getId() : null)
                .reportingManagerName(membership != null && membership.getReportingManager() != null
                        ? membership.getReportingManager().getFullName() : null)
                .onboardingId(onboarding != null ? onboarding.getId() : null)
                .suggestedEmployeeId(membership != null ? membership.getEmployeeId() : generateNextEmployeeId(companyId))
                .build();
    }

    private void ensureDefaultEmployeeRolesExist(UUID companyId) {
        Company company = companyRepository.findById(companyId).orElse(null);
        if (company == null) return;

        for (String code : List.of("EMPLOYEE", "TEAM_LEAD", "MANAGER")) {
            if (roleRepository.findByCodeAndCompanyId(code, companyId).isEmpty()) {
                roleRepository.findByCodeAndCompanyIsNull(code).ifPresent(template -> {
                    Role loaded = roleRepository.findByIdWithPermissions(template.getId()).orElse(template);
                    roleRepository.save(Role.builder()
                            .company(company)
                            .name(loaded.getName())
                            .code(loaded.getCode())
                            .scope(RoleScope.COMPANY)
                            .system(true)
                            .description(loaded.getDescription())
                            .permissions(new HashSet<>(loaded.getPermissions()))
                            .build());
                });
            }
        }
    }

    private String generateNextEmployeeId(UUID companyId) {
        long seq = membershipRepository.countByCompanyId(companyId) + 1;
        String candidateId = String.format("EMP-%04d", seq);
        while (membershipRepository.existsByCompanyIdAndEmployeeIdIgnoreCase(companyId, candidateId)) {
            seq++;
            candidateId = String.format("EMP-%04d", seq);
        }
        return candidateId;
    }

    private Set<Role> resolveRoles(UUID companyId, List<UUID> roleIds) {
        Set<Role> resolved = new HashSet<>();
        for (UUID roleId : roleIds) {
            Role role = roleRepository.findByIdWithPermissions(roleId)
                    .orElseThrow(() -> ApiException.badRequest("Role not found: " + roleId));
            if (role.getScope() != RoleScope.COMPANY) {
                throw ApiException.badRequest("Only company-scoped roles can be assigned to employees");
            }
            if (role.getCompany() != null && !role.getCompany().getId().equals(companyId)) {
                throw ApiException.badRequest("Role does not belong to this company");
            }
            resolved.add(role);
        }
        return resolved;
    }

    private Set<Permission> resolveExtraPermissions(List<UUID> permissionIds) {
        if (permissionIds == null || permissionIds.isEmpty()) {
            return new HashSet<>();
        }
        Set<Permission> result = new HashSet<>();
        for (Permission p : permissionRepository.findAllById(permissionIds)) {
            if (p.getScope() == PermissionScope.COMPANY) {
                result.add(p);
            }
        }
        return result;
    }

    private static final Set<String> REPORTING_MANAGER_ROLE_CODES = Set.of("HR_MANAGER", "MANAGER", "COMPANY_ADMIN");

    private boolean isEligibleReportingManagerRoleCodes(Set<String> roleCodes) {
        if (roleCodes == null || roleCodes.isEmpty()) {
            return false;
        }
        return roleCodes.stream()
                .filter(code -> code != null)
                .map(code -> code.trim().toUpperCase(Locale.ROOT))
                .anyMatch(REPORTING_MANAGER_ROLE_CODES::contains);
    }

    private User resolveReportingManager(UUID reportingManagerId, UUID companyId) {
        if (reportingManagerId == null) {
            return null;
        }
        CompanyMembership managerMembership = membershipRepository
                .findByUserIdAndCompanyIdWithRoles(reportingManagerId, companyId)
                .orElseThrow(() -> ApiException.badRequest("Selected reporting manager does not belong to this company"));
        if (managerMembership.getStatus() != MembershipStatus.ACTIVE) {
            throw ApiException.badRequest("Selected reporting manager must be an active company user");
        }
        Set<String> roleCodes = managerMembership.getRoles() == null
                ? Set.of()
                : managerMembership.getRoles().stream()
                        .map(Role::getCode)
                        .collect(java.util.stream.Collectors.toSet());
        if (!isEligibleReportingManagerRoleCodes(roleCodes)) {
            throw ApiException.badRequest("Reporting manager must hold an HR, Manager, or Admin role");
        }
        return managerMembership.getUser();
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[36];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }
}
