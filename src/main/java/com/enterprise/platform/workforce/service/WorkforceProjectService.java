package com.enterprise.platform.workforce.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.enterprise.platform.workforce.dto.WorkforceDtos.*;
import com.enterprise.platform.workforce.model.*;
import com.enterprise.platform.workforce.model.WorkforceEnums.*;
import com.enterprise.platform.workforce.repo.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkforceProjectService {

    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final WfProjectRepository projectRepository;
    private final WfProjectMemberRepository memberRepository;
    private final WfProjectTaskRepository taskRepository;
    private final WfProjectMilestoneRepository milestoneRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<EmployeeOptionDto> listEmployees() {
        UUID companyId = TenantContext.requireCompanyId();
        return membershipRepository.findAllByCompanyId(companyId).stream()
                .map(this::toEmployeeOption)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProjectDto> listProjects(boolean includeArchived) {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfProject> list = includeArchived
                ? projectRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId)
                : projectRepository.findAllByCompanyIdAndArchivedFalseOrderByCreatedAtDesc(companyId);
        return list.stream().map(this::toProjectDto).toList();
    }

    @Transactional(readOnly = true)
    public List<ProjectDto> listMyProjects(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = requireMembership(companyId, actor.getId());
        return memberRepository.findAllByCompanyIdAndMembershipIdAndActiveTrue(companyId, me.getId()).stream()
                .map(WfProjectMember::getProject)
                .filter(p -> !p.isArchived())
                .map(this::toProjectDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProjectDto getProject(UUID projectId, UserPrincipal actor, boolean canViewAll) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        if (!canViewAll) {
            CompanyMembership me = requireMembership(companyId, actor.getId());
            boolean isMember = memberRepository.existsByProjectIdAndMembershipIdAndActiveTrue(projectId, me.getId());
            boolean isMgr = project.getManagerUser() != null && project.getManagerUser().getId().equals(actor.getId());
            if (!isMember && !isMgr) {
                throw ApiException.forbidden("You are not assigned to this project");
            }
        }
        return toProjectDto(project);
    }

    @Transactional
    public ProjectDto createProject(SaveProjectRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User manager = req.getManagerUserId() != null ? userRepository.findById(req.getManagerUserId()).orElse(null) : null;
        User creator = userRepository.findById(actor.getId()).orElse(null);

        WfProject saved = projectRepository.save(WfProject.builder()
                .company(company)
                .name(req.getName().trim())
                .description(req.getDescription())
                .objectives(req.getObjectives())
                .startDate(req.getStartDate())
                .deadline(req.getDeadline())
                .priority(req.getPriority() != null ? req.getPriority() : WorkPriority.MEDIUM)
                .status(req.getStatus() != null ? req.getStatus() : ProjectStatus.NOT_STARTED)
                .managerUser(manager)
                .budgetAmount(req.getBudgetAmount() != null ? req.getBudgetAmount() : BigDecimal.ZERO)
                .archived(Boolean.TRUE.equals(req.getArchived()))
                .createdBy(creator)
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PROJECT_CREATED", "WF_PROJECT", saved.getId().toString(),
                "Created project: " + saved.getName(), null);
        return toProjectDto(saved);
    }

    @Transactional
    public ProjectDto updateProject(UUID projectId, SaveProjectRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        project.setName(req.getName().trim());
        project.setDescription(req.getDescription());
        project.setObjectives(req.getObjectives());
        project.setStartDate(req.getStartDate());
        project.setDeadline(req.getDeadline());
        if (req.getPriority() != null) project.setPriority(req.getPriority());
        if (req.getStatus() != null) project.setStatus(req.getStatus());
        if (req.getManagerUserId() != null) {
            project.setManagerUser(userRepository.findById(req.getManagerUserId()).orElse(null));
        }
        if (req.getBudgetAmount() != null) project.setBudgetAmount(req.getBudgetAmount());
        if (req.getArchived() != null) project.setArchived(req.getArchived());
        WfProject saved = projectRepository.save(project);

        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PROJECT_UPDATED", "WF_PROJECT", saved.getId().toString(),
                "Updated project: " + saved.getName() + " (status=" + saved.getStatus() + ")", null);
        return toProjectDto(saved);
    }

    @Transactional
    public ProjectMemberDto assignMember(UUID projectId, AssignMemberRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        CompanyMembership membership = membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Employee membership not found"));

        WfProjectMember pm = memberRepository.findByProjectIdAndMembershipId(projectId, membership.getId())
                .map(existing -> {
                    existing.setActive(true);
                    if (req.getRoleOnProject() != null && !req.getRoleOnProject().isBlank()) {
                        existing.setRoleOnProject(req.getRoleOnProject().trim());
                    }
                    return existing;
                })
                .orElseGet(() -> WfProjectMember.builder()
                        .company(project.getCompany())
                        .project(project)
                        .membership(membership)
                        .roleOnProject(req.getRoleOnProject() != null && !req.getRoleOnProject().isBlank() ? req.getRoleOnProject().trim() : "MEMBER")
                        .active(true)
                        .assignedAt(Instant.now())
                        .build());

        WfProjectMember saved = memberRepository.save(pm);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MEMBER_ASSIGNED", "WF_PROJECT", projectId.toString(),
                "Assigned employee " + membership.getUser().getEmail() + " to " + project.getName(), null);
        return toMemberDto(saved);
    }

    @Transactional
    public void removeMember(UUID projectId, UUID membershipId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectMember pm = memberRepository.findByProjectIdAndMembershipId(projectId, membershipId)
                .orElseThrow(() -> ApiException.notFound("Project member not found"));
        pm.setActive(false);
        memberRepository.save(pm);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MEMBER_REMOVED", "WF_PROJECT", projectId.toString(),
                "Removed employee membership " + membershipId, null);
    }

    @Transactional
    public ProjectTaskDto createTask(UUID projectId, SaveProjectTaskRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        WfProjectTask parent = req.getParentTaskId() != null
                ? taskRepository.findByIdAndCompanyId(req.getParentTaskId(), companyId).orElse(null) : null;
        CompanyMembership assignee = req.getAssigneeMembershipId() != null
                ? membershipRepository.findByIdAndCompanyId(req.getAssigneeMembershipId(), companyId).orElse(null) : null;
        User creator = userRepository.findById(actor.getId()).orElse(null);

        WfProjectTask saved = taskRepository.save(WfProjectTask.builder()
                .company(project.getCompany())
                .project(project)
                .parentTask(parent)
                .title(req.getTitle().trim())
                .description(req.getDescription())
                .assignee(assignee)
                .dueDate(req.getDueDate())
                .estimatedHours(req.getEstimatedHours() != null ? req.getEstimatedHours() : BigDecimal.ZERO)
                .priority(req.getPriority() != null ? req.getPriority() : WorkPriority.MEDIUM)
                .status(req.getStatus() != null ? req.getStatus() : ProjectTaskStatus.PENDING)
                .progressPercent(req.getProgressPercent() != null ? Math.max(0, Math.min(100, req.getProgressPercent())) : 0)
                .feedback(req.getFeedback())
                .createdBy(creator)
                .build());
        return toTaskDto(saved);
    }

    @Transactional
    public ProjectTaskDto updateTask(UUID taskId, SaveProjectTaskRequest req, UserPrincipal actor, boolean canManage) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        if (!canManage) {
            CompanyMembership me = requireMembership(companyId, actor.getId());
            if (task.getAssignee() == null || !task.getAssignee().getId().equals(me.getId())) {
                throw ApiException.forbidden("You can only update your own assigned tasks");
            }
            if (req.getProgressPercent() != null) task.setProgressPercent(Math.max(0, Math.min(100, req.getProgressPercent())));
            if (req.getStatus() == ProjectTaskStatus.IN_PROGRESS || req.getStatus() == ProjectTaskStatus.SUBMITTED_FOR_REVIEW) {
                task.setStatus(req.getStatus());
            }
        } else {
            if (req.getTitle() != null && !req.getTitle().isBlank()) task.setTitle(req.getTitle().trim());
            if (req.getDescription() != null) task.setDescription(req.getDescription());
            if (req.getAssigneeMembershipId() != null) {
                task.setAssignee(membershipRepository.findByIdAndCompanyId(req.getAssigneeMembershipId(), companyId).orElse(null));
            }
            if (req.getDueDate() != null) task.setDueDate(req.getDueDate());
            if (req.getEstimatedHours() != null) task.setEstimatedHours(req.getEstimatedHours());
            if (req.getPriority() != null) task.setPriority(req.getPriority());
            if (req.getStatus() != null) task.setStatus(req.getStatus());
            if (req.getProgressPercent() != null) task.setProgressPercent(Math.max(0, Math.min(100, req.getProgressPercent())));
            if (req.getFeedback() != null) task.setFeedback(req.getFeedback());
        }
        return toTaskDto(taskRepository.save(task));
    }

    @Transactional
    public MilestoneDto saveMilestone(UUID projectId, SaveMilestoneRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        CompanyMembership member = req.getMembershipId() != null
                ? membershipRepository.findByIdAndCompanyId(req.getMembershipId(), companyId).orElse(null) : null;

        WfProjectMilestone saved = milestoneRepository.save(WfProjectMilestone.builder()
                .company(project.getCompany())
                .project(project)
                .membership(member)
                .title(req.getTitle().trim())
                .description(req.getDescription())
                .amount(req.getAmount())
                .dueDate(req.getDueDate())
                .status(req.getStatus() != null ? req.getStatus() : MilestoneStatus.PENDING)
                .deliverableNotes(req.getDeliverableNotes())
                .build());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MILESTONE_CREATED", "WF_PROJECT", projectId.toString(),
                "Created milestone '" + saved.getTitle() + "' amount=" + saved.getAmount(), null);
        return toMilestoneDto(saved);
    }

    @Transactional
    public MilestoneDto approveMilestone(UUID milestoneId, MilestoneStatus nextStatus, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectMilestone ms = milestoneRepository.findByIdAndCompanyId(milestoneId, companyId)
                .orElseThrow(() -> ApiException.notFound("Milestone not found"));
        ms.setStatus(nextStatus);
        if (nextStatus == MilestoneStatus.APPROVED) {
            ms.setApprovedBy(userRepository.findById(actor.getId()).orElse(null));
            ms.setApprovedAt(Instant.now());
        }
        WfProjectMilestone saved = milestoneRepository.save(ms);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MILESTONE_" + nextStatus.name(), "WF_PROJECT_MILESTONE", milestoneId.toString(),
                "Milestone '" + saved.getTitle() + "' marked " + nextStatus, null);
        return toMilestoneDto(saved);
    }

    public CompanyMembership requireMembership(UUID companyId, UUID userId) {
        return membershipRepository.findByUserIdAndCompanyIdWithRoles(userId, companyId)
                .orElseThrow(() -> ApiException.forbidden("No active company membership found for your account"));
    }

    public EmployeeOptionDto toEmployeeOption(CompanyMembership m) {
        return EmployeeOptionDto.builder()
                .membershipId(m.getId())
                .userId(m.getUser().getId())
                .employeeId(m.getEmployeeId())
                .fullName(m.getUser().getFullName())
                .email(m.getUser().getEmail())
                .designation(m.getDesignation())
                .departmentName(m.getDepartment() != null ? m.getDepartment().getName() : null)
                .employmentStatus(m.getEmploymentStatus())
                .build();
    }

    public ProjectDto toProjectDto(WfProject p) {
        List<WfProjectMember> members = memberRepository.findAllByProjectIdAndActiveTrue(p.getId());
        List<WfProjectTask> tasks = taskRepository.findAllByProjectIdOrderByCreatedAtAsc(p.getId());
        List<WfProjectMilestone> milestones = milestoneRepository.findAllByProjectIdOrderByDueDateAscCreatedAtAsc(p.getId());
        int completed = (int) tasks.stream()
                .filter(t -> t.getStatus() == ProjectTaskStatus.COMPLETED || t.getStatus() == ProjectTaskStatus.APPROVED)
                .count();
        int pct = tasks.isEmpty() ? (p.getStatus() == ProjectStatus.COMPLETED ? 100 : 0)
                : (int) Math.round((completed * 100.0) / tasks.size());

        return ProjectDto.builder()
                .id(p.getId())
                .name(p.getName())
                .description(p.getDescription())
                .objectives(p.getObjectives())
                .startDate(p.getStartDate())
                .deadline(p.getDeadline())
                .priority(p.getPriority())
                .status(p.getStatus())
                .managerUserId(p.getManagerUser() != null ? p.getManagerUser().getId() : null)
                .managerName(p.getManagerUser() != null ? p.getManagerUser().getFullName() : null)
                .budgetAmount(p.getBudgetAmount())
                .archived(p.isArchived())
                .memberCount(members.size())
                .taskCount(tasks.size())
                .completedTaskCount(completed)
                .progressPercent(pct)
                .members(members.stream().map(this::toMemberDto).toList())
                .tasks(tasks.stream().map(this::toTaskDto).toList())
                .milestones(milestones.stream().map(this::toMilestoneDto).toList())
                .createdAt(p.getCreatedAt())
                .build();
    }

    private ProjectMemberDto toMemberDto(WfProjectMember m) {
        return ProjectMemberDto.builder()
                .id(m.getId())
                .membershipId(m.getMembership().getId())
                .userId(m.getMembership().getUser().getId())
                .employeeId(m.getMembership().getEmployeeId())
                .fullName(m.getMembership().getUser().getFullName())
                .designation(m.getMembership().getDesignation())
                .roleOnProject(m.getRoleOnProject())
                .active(m.isActive())
                .assignedAt(m.getAssignedAt())
                .build();
    }

    private ProjectTaskDto toTaskDto(WfProjectTask t) {
        return ProjectTaskDto.builder()
                .id(t.getId())
                .projectId(t.getProject().getId())
                .projectName(t.getProject().getName())
                .parentTaskId(t.getParentTask() != null ? t.getParentTask().getId() : null)
                .title(t.getTitle())
                .description(t.getDescription())
                .assigneeMembershipId(t.getAssignee() != null ? t.getAssignee().getId() : null)
                .assigneeName(t.getAssignee() != null ? t.getAssignee().getUser().getFullName() : null)
                .dueDate(t.getDueDate())
                .estimatedHours(t.getEstimatedHours())
                .priority(t.getPriority())
                .status(t.getStatus())
                .progressPercent(t.getProgressPercent())
                .feedback(t.getFeedback())
                .createdAt(t.getCreatedAt())
                .build();
    }

    private MilestoneDto toMilestoneDto(WfProjectMilestone ms) {
        return MilestoneDto.builder()
                .id(ms.getId())
                .projectId(ms.getProject().getId())
                .projectName(ms.getProject().getName())
                .membershipId(ms.getMembership() != null ? ms.getMembership().getId() : null)
                .employeeName(ms.getMembership() != null ? ms.getMembership().getUser().getFullName() : null)
                .title(ms.getTitle())
                .description(ms.getDescription())
                .amount(ms.getAmount())
                .dueDate(ms.getDueDate())
                .status(ms.getStatus())
                .deliverableNotes(ms.getDeliverableNotes())
                .approvedByName(ms.getApprovedBy() != null ? ms.getApprovedBy().getFullName() : null)
                .approvedAt(ms.getApprovedAt())
                .build();
    }
}
