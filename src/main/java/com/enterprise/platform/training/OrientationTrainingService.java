package com.enterprise.platform.training;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.training.OrientationTrainingDtos.*;
import com.enterprise.platform.training.OrientationTrainingSession.SessionStatus;
import com.enterprise.platform.training.OrientationTrainingSession.SessionType;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrientationTrainingService {

    private final OrientationTrainingSessionRepository sessionRepository;
    private final OrientationTrainingAssignmentRepository assignmentRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<AssignedEmployeeDto> listAssignableEmployees() {
        UUID companyId = TenantContext.requireCompanyId();
        return membershipRepository.findAllByCompanyId(companyId).stream()
                .filter(m -> m.getStatus() == MembershipStatus.ACTIVE)
                .map(m -> AssignedEmployeeDto.builder()
                        .membershipId(m.getId())
                        .fullName(m.getUser().getFullName())
                        .email(m.getUser().getEmail())
                        .employeeId(m.getEmployeeId())
                        .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrientationTrainingSessionDto> listCompanySessions(SessionType type, SessionStatus status) {
        UUID companyId = TenantContext.requireCompanyId();
        return sessionRepository.findAllByCompanyIdOrderBySessionDateAscStartTimeAsc(companyId).stream()
                .filter(s -> type == null || s.getSessionType() == type)
                .filter(s -> status == null || s.getStatus() == status)
                .map(s -> toDto(s, assignmentRepository.findAllBySessionId(s.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrientationTrainingSessionDto> listMySessions(UserPrincipal principal) {
        UUID companyId = TenantContext.requireCompanyId();
        return assignmentRepository
                .findAllByCompanyIdAndMembershipUserIdOrderBySessionSessionDateAscSessionStartTimeAsc(companyId, principal.getId())
                .stream()
                .map(a -> {
                    OrientationTrainingSession s = a.getSession();
                    return toDto(s, List.of(a));
                })
                .toList();
    }

    @Transactional
    public OrientationTrainingSessionDto createSession(SaveOrientationTrainingSessionRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        validateTimes(req);
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User actorUser = userRepository.findById(actor.getId()).orElse(null);

        OrientationTrainingSession session = sessionRepository.save(OrientationTrainingSession.builder()
                .company(company)
                .title(req.getTitle().trim())
                .sessionType(req.getSessionType())
                .description(trimOrNull(req.getDescription()))
                .trainerName(req.getTrainerName().trim())
                .sessionDate(req.getSessionDate())
                .startTime(req.getStartTime())
                .endTime(req.getEndTime())
                .meetingLocation(trimOrNull(req.getMeetingLocation()))
                .meetingLink(trimOrNull(req.getMeetingLink()))
                .additionalInstructions(trimOrNull(req.getAdditionalInstructions()))
                .status(req.getStatus() != null ? req.getStatus() : SessionStatus.UPCOMING)
                .createdBy(actorUser)
                .build());

        List<OrientationTrainingAssignment> assignments = syncAssignments(company, session, req.getMembershipIds());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ORIENTATION_TRAINING_CREATED", "ORIENTATION_TRAINING_SESSION", session.getId().toString(),
                "Created " + session.getSessionType() + " session: " + session.getTitle() + " (" + assignments.size() + " employee(s))",
                null);
        return toDto(session, assignments);
    }

    @Transactional
    public OrientationTrainingSessionDto updateSession(UUID sessionId, SaveOrientationTrainingSessionRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        validateTimes(req);
        OrientationTrainingSession session = sessionRepository.findByIdAndCompanyId(sessionId, companyId)
                .orElseThrow(() -> ApiException.notFound("Session not found"));

        session.setTitle(req.getTitle().trim());
        session.setSessionType(req.getSessionType());
        session.setDescription(trimOrNull(req.getDescription()));
        session.setTrainerName(req.getTrainerName().trim());
        session.setSessionDate(req.getSessionDate());
        session.setStartTime(req.getStartTime());
        session.setEndTime(req.getEndTime());
        session.setMeetingLocation(trimOrNull(req.getMeetingLocation()));
        session.setMeetingLink(trimOrNull(req.getMeetingLink()));
        session.setAdditionalInstructions(trimOrNull(req.getAdditionalInstructions()));
        if (req.getStatus() != null) {
            session.setStatus(req.getStatus());
        }
        OrientationTrainingSession saved = sessionRepository.save(session);

        assignmentRepository.deleteAllBySessionId(saved.getId());
        assignmentRepository.flush();
        List<OrientationTrainingAssignment> assignments = syncAssignments(saved.getCompany(), saved, req.getMembershipIds());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ORIENTATION_TRAINING_UPDATED", "ORIENTATION_TRAINING_SESSION", saved.getId().toString(),
                "Updated session: " + saved.getTitle() + " (status=" + saved.getStatus() + ")",
                null);
        return toDto(saved, assignments);
    }

    @Transactional
    public OrientationTrainingSessionDto cancelSession(UUID sessionId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OrientationTrainingSession session = sessionRepository.findByIdAndCompanyId(sessionId, companyId)
                .orElseThrow(() -> ApiException.notFound("Session not found"));
        session.setStatus(SessionStatus.CANCELLED);
        OrientationTrainingSession saved = sessionRepository.save(session);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "ORIENTATION_TRAINING_CANCELLED", "ORIENTATION_TRAINING_SESSION", saved.getId().toString(),
                "Cancelled session: " + saved.getTitle(), null);
        return toDto(saved, assignmentRepository.findAllBySessionId(saved.getId()));
    }

    @Transactional
    public void deleteSession(UUID sessionId) {
        UUID companyId = TenantContext.requireCompanyId();
        OrientationTrainingSession session = sessionRepository.findByIdAndCompanyId(sessionId, companyId)
                .orElseThrow(() -> ApiException.notFound("Session not found"));
        sessionRepository.delete(session);
    }

    private List<OrientationTrainingAssignment> syncAssignments(
            Company company,
            OrientationTrainingSession session,
            List<UUID> membershipIds
    ) {
        Set<UUID> uniqueIds = new LinkedHashSet<>(membershipIds);
        return uniqueIds.stream().map(memId -> {
            CompanyMembership member = membershipRepository.findByIdAndCompanyId(memId, company.getId())
                    .orElseThrow(() -> ApiException.notFound("Employee membership not found: " + memId));
            return assignmentRepository.save(OrientationTrainingAssignment.builder()
                    .company(company)
                    .session(session)
                    .membership(member)
                    .build());
        }).toList();
    }

    private void validateTimes(SaveOrientationTrainingSessionRequest req) {
        if (!req.getEndTime().isAfter(req.getStartTime())) {
            throw ApiException.badRequest("End time must be after start time");
        }
    }

    private String trimOrNull(String val) {
        return val != null && !val.isBlank() ? val.trim() : null;
    }

    private OrientationTrainingSessionDto toDto(
            OrientationTrainingSession s,
            List<OrientationTrainingAssignment> assignments
    ) {
        List<AssignedEmployeeDto> emps = assignments.stream()
                .map(a -> AssignedEmployeeDto.builder()
                        .membershipId(a.getMembership().getId())
                        .fullName(a.getMembership().getUser().getFullName())
                        .email(a.getMembership().getUser().getEmail())
                        .employeeId(a.getMembership().getEmployeeId())
                        .departmentName(a.getMembership().getDepartment() != null ? a.getMembership().getDepartment().getName() : null)
                        .build())
                .toList();
        return OrientationTrainingSessionDto.builder()
                .id(s.getId())
                .title(s.getTitle())
                .sessionType(s.getSessionType())
                .description(s.getDescription())
                .trainerName(s.getTrainerName())
                .sessionDate(s.getSessionDate())
                .startTime(s.getStartTime())
                .endTime(s.getEndTime())
                .meetingLocation(s.getMeetingLocation())
                .meetingLink(s.getMeetingLink())
                .additionalInstructions(s.getAdditionalInstructions())
                .status(s.getStatus())
                .createdByName(s.getCreatedBy() != null ? s.getCreatedBy().getFullName() : null)
                .createdAt(s.getCreatedAt())
                .assignedEmployees(emps)
                .build();
    }
}
