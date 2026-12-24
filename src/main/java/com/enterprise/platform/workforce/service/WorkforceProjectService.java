package com.enterprise.platform.workforce.service;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.HiringService;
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
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
    private final WfProjectTaskAssigneeRepository taskAssigneeRepository;
    private final WfProjectMilestoneRepository milestoneRepository;
    private final WfProjectMilestoneAssigneeRepository milestoneAssigneeRepository;
    private final WfProjectDocumentRepository documentRepository;
    private final WfProjectActivityRepository activityRepository;
    private final WfWorkReportEntryRepository workReportEntryRepository;
    private final AuditService auditService;

    private void validateProjectDates(LocalDate startDate, LocalDate deadline) {
        if (startDate != null && deadline != null && deadline.isBefore(startDate)) {
            throw ApiException.badRequest("End Date (Deadline) cannot be earlier than Start Date");
        }
    }

    private void recordProjectActivity(WfProject project, User actor, String action, String details) {
        if (project == null) return;
        activityRepository.save(WfProjectActivity.builder()
                .company(project.getCompany())
                .project(project)
                .action(action)
                .details(details)
                .actorUser(actor)
                .build());
    }

    @Transactional(readOnly = true)
    public List<EmployeeOptionDto> listEmployees() {
        UUID companyId = TenantContext.requireCompanyId();
        return membershipRepository.findAllByCompanyId(companyId).stream()
                .filter(m -> m.getStatus() == MembershipStatus.ACTIVE && !"EXITED".equalsIgnoreCase(m.getEmploymentStatus()))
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
        Map<UUID, WfProject> projectMap = new LinkedHashMap<>();

        memberRepository.findAllByCompanyIdAndMembershipIdAndActiveTrue(companyId, me.getId()).stream()
                .map(WfProjectMember::getProject)
                .filter(p -> p != null && !p.isArchived())
                .forEach(p -> projectMap.putIfAbsent(p.getId(), p));

        taskAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId()).stream()
                .map(a -> a.getTask().getProject())
                .filter(p -> p != null && !p.isArchived())
                .forEach(p -> projectMap.putIfAbsent(p.getId(), p));

        taskRepository.findAllByCompanyIdAndAssigneeIdOrderByDueDateAsc(companyId, me.getId()).stream()
                .map(WfProjectTask::getProject)
                .filter(p -> p != null && !p.isArchived())
                .forEach(p -> projectMap.putIfAbsent(p.getId(), p));

        milestoneAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId()).stream()
                .map(a -> a.getMilestone().getProject())
                .filter(p -> p != null && !p.isArchived())
                .forEach(p -> projectMap.putIfAbsent(p.getId(), p));

        milestoneRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId()).stream()
                .map(WfProjectMilestone::getProject)
                .filter(p -> p != null && !p.isArchived())
                .forEach(p -> projectMap.putIfAbsent(p.getId(), p));

        return projectMap.values().stream()
                .map(p -> toProjectDtoForEmployee(p, me.getId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ProjectTaskDto> listMyTasks(UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        CompanyMembership me = requireMembership(companyId, actor.getId());
        Map<UUID, WfProjectTask> taskMap = new LinkedHashMap<>();
        taskAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId())
                .forEach(a -> taskMap.putIfAbsent(a.getTask().getId(), a.getTask()));
        taskRepository.findAllByCompanyIdAndAssigneeIdOrderByDueDateAsc(companyId, me.getId())
                .forEach(t -> taskMap.putIfAbsent(t.getId(), t));
        return toTaskDtos(new ArrayList<>(taskMap.values()));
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
            boolean hasTaskOrMilestone = taskAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId()).stream()
                    .anyMatch(a -> a.getTask().getProject() != null && a.getTask().getProject().getId().equals(projectId))
                    || milestoneAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId()).stream()
                    .anyMatch(a -> a.getMilestone().getProject().getId().equals(projectId));
            if (!isMember && !isMgr && !hasTaskOrMilestone) {
                throw ApiException.forbidden("You are not assigned to this project");
            }
        }
        return toProjectDto(project);
    }

    private User requireCompanyUser(UUID userId, UUID companyId, String fieldLabel) {
        CompanyMembership membership = membershipRepository.findByUserIdAndCompanyIdWithRoles(userId, companyId)
                .orElseThrow(() -> ApiException.badRequest(fieldLabel + " does not belong to this company"));
        if (membership.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(membership.getEmploymentStatus())) {
            throw ApiException.badRequest(fieldLabel + " does not have an active membership in this company");
        }
        User user = membership.getUser();
        if (user.getUserType() != UserType.COMPANY_USER) {
            throw ApiException.badRequest(fieldLabel + " must be an internal company user");
        }
        return user;
    }

    @Transactional
    public ProjectDto createProject(SaveProjectRequest req, UserPrincipal actor) {
        validateProjectDates(req.getStartDate(), req.getDeadline());
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User manager = req.getManagerUserId() != null ? requireCompanyUser(req.getManagerUserId(), companyId, "Project manager") : null;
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

        recordProjectActivity(saved, creator, "PROJECT_CREATED", "Created project: " + saved.getName());
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_PROJECT_CREATED", "WF_PROJECT", saved.getId().toString(),
                "Created project: " + saved.getName(), null);
        return toProjectDto(saved);
    }

    @Transactional
    public ProjectDto updateProject(UUID projectId, SaveProjectRequest req, UserPrincipal actor) {
        validateProjectDates(req.getStartDate(), req.getDeadline());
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
            project.setManagerUser(requireCompanyUser(req.getManagerUserId(), companyId, "Project manager"));
        }
        if (req.getBudgetAmount() != null) project.setBudgetAmount(req.getBudgetAmount());
        if (req.getArchived() != null) project.setArchived(req.getArchived());
        WfProject saved = projectRepository.save(project);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        recordProjectActivity(saved, actorUser, "PROJECT_UPDATED", "Updated project (status=" + saved.getStatus() + ")");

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
        if (membership.getStatus() != MembershipStatus.ACTIVE || "EXITED".equalsIgnoreCase(membership.getEmploymentStatus())) {
            throw ApiException.badRequest("Cannot assign an exited or inactive employee to a project");
        }

        WfProjectMember pm = memberRepository.findByProjectIdAndMembershipId(projectId, membership.getId())
                .map(existing -> {
                    existing.setActive(true);
                    if (req.getRoleOnProject() != null && !req.getRoleOnProject().isBlank()) {
                        existing.setRoleOnProject(req.getRoleOnProject().trim());
                    }
                    if (req.getResponsibilities() != null) {
                        existing.setResponsibilities(req.getResponsibilities().trim());
                    }
                    return existing;
                })
                .orElseGet(() -> WfProjectMember.builder()
                        .company(project.getCompany())
                        .project(project)
                        .membership(membership)
                        .roleOnProject(req.getRoleOnProject() != null && !req.getRoleOnProject().isBlank() ? req.getRoleOnProject().trim() : "MEMBER")
                        .responsibilities(req.getResponsibilities() != null ? req.getResponsibilities().trim() : null)
                        .active(true)
                        .assignedAt(Instant.now())
                        .build());

        WfProjectMember saved = memberRepository.save(pm);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        recordProjectActivity(project, actorUser, "MEMBER_ASSIGNED",
                "Assigned " + membership.getUser().getFullName() + " as " + saved.getRoleOnProject());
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
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        recordProjectActivity(pm.getProject(), actorUser, "MEMBER_REMOVED",
                "Removed " + pm.getMembership().getUser().getFullName() + " from project");
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MEMBER_REMOVED", "WF_PROJECT", projectId.toString(),
                "Removed employee membership " + membershipId, null);
    }

    private List<UUID> resolveDistinctMembershipIds(List<UUID> ids, UUID singleId) {
        Set<UUID> unique = new LinkedHashSet<>();
        if (ids != null) {
            for (UUID id : ids) {
                if (id != null) unique.add(id);
            }
        }
        if (unique.isEmpty() && singleId != null) {
            unique.add(singleId);
        }
        return new ArrayList<>(unique);
    }

    private void syncTaskAssignees(WfProjectTask task, List<UUID> targetMembershipIds) {
        UUID companyId = task.getCompany().getId();
        List<CompanyMembership> resolved = new ArrayList<>();
        for (UUID memId : targetMembershipIds) {
            CompanyMembership m = membershipRepository.findByIdAndCompanyId(memId, companyId)
                    .orElseThrow(() -> ApiException.notFound("Employee membership not found: " + memId));
            resolved.add(m);
        }
        Set<UUID> targetSet = new LinkedHashSet<>(targetMembershipIds);
        List<WfProjectTaskAssignee> existing = taskAssigneeRepository.findAllByTaskIdOrderByAssignedAtAsc(task.getId());
        for (WfProjectTaskAssignee a : existing) {
            if (!targetSet.contains(a.getMembership().getId())) {
                taskAssigneeRepository.delete(a);
            }
        }
        taskAssigneeRepository.flush();
        Set<UUID> existingSet = existing.stream()
                .map(a -> a.getMembership().getId())
                .filter(targetSet::contains)
                .collect(java.util.stream.Collectors.toSet());
        for (CompanyMembership m : resolved) {
            if (!existingSet.contains(m.getId())) {
                taskAssigneeRepository.save(WfProjectTaskAssignee.builder()
                        .company(task.getCompany())
                        .task(task)
                        .membership(m)
                        .assignedAt(Instant.now())
                        .build());
            }
        }
        task.setAssignee(resolved.isEmpty() ? null : resolved.get(0));
        taskRepository.save(task);
    }

    private void syncMilestoneAssignees(WfProjectMilestone ms, List<UUID> targetMembershipIds) {
        UUID companyId = ms.getCompany().getId();
        List<CompanyMembership> resolved = new ArrayList<>();
        for (UUID memId : targetMembershipIds) {
            CompanyMembership m = membershipRepository.findByIdAndCompanyId(memId, companyId)
                    .orElseThrow(() -> ApiException.notFound("Employee membership not found: " + memId));
            resolved.add(m);
        }
        Set<UUID> targetSet = new LinkedHashSet<>(targetMembershipIds);
        List<WfProjectMilestoneAssignee> existing = milestoneAssigneeRepository.findAllByMilestoneIdOrderByAssignedAtAsc(ms.getId());
        for (WfProjectMilestoneAssignee a : existing) {
            if (!targetSet.contains(a.getMembership().getId())) {
                milestoneAssigneeRepository.delete(a);
            }
        }
        milestoneAssigneeRepository.flush();
        Set<UUID> existingSet = existing.stream()
                .map(a -> a.getMembership().getId())
                .filter(targetSet::contains)
                .collect(java.util.stream.Collectors.toSet());
        for (CompanyMembership m : resolved) {
            if (!existingSet.contains(m.getId())) {
                milestoneAssigneeRepository.save(WfProjectMilestoneAssignee.builder()
                        .company(ms.getCompany())
                        .milestone(ms)
                        .membership(m)
                        .assignedAt(Instant.now())
                        .build());
            }
        }
        ms.setMembership(resolved.isEmpty() ? null : resolved.get(0));
        milestoneRepository.save(ms);
    }

    private boolean isTaskAssignedTo(WfProjectTask task, UUID membershipId) {
        if (task.getAssignee() != null && task.getAssignee().getId().equals(membershipId)) {
            return true;
        }
        return taskAssigneeRepository.existsByTaskIdAndMembershipId(task.getId(), membershipId);
    }

    @Transactional
    public ProjectTaskDto createTask(UUID projectId, SaveProjectTaskRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        WfProjectTask parent = req.getParentTaskId() != null
                ? taskRepository.findByIdAndCompanyId(req.getParentTaskId(), companyId).orElse(null) : null;
        List<UUID> assigneeIds = resolveDistinctMembershipIds(req.getAssigneeMembershipIds(), req.getAssigneeMembershipId());
        User creator = userRepository.findById(actor.getId()).orElse(null);

        WfProjectTask saved = taskRepository.save(WfProjectTask.builder()
                .company(project.getCompany())
                .project(project)
                .parentTask(parent)
                .title(req.getTitle().trim())
                .description(req.getDescription())
                .startDate(req.getStartDate())
                .dueDate(req.getDueDate())
                .estimatedHours(req.getEstimatedHours() != null ? req.getEstimatedHours() : BigDecimal.ZERO)
                .priority(req.getPriority() != null ? req.getPriority() : WorkPriority.MEDIUM)
                .status(req.getStatus() != null ? req.getStatus()
                        : (!assigneeIds.isEmpty() ? ProjectTaskStatus.ASSIGNED : ProjectTaskStatus.PENDING))
                .progressPercent(req.getProgressPercent() != null ? Math.max(0, Math.min(100, req.getProgressPercent())) : 0)
                .feedback(req.getFeedback())
                .createdBy(creator)
                .build());
        if (!assigneeIds.isEmpty()) {
            syncTaskAssignees(saved, assigneeIds);
        }
        recordProjectActivity(project, creator, "TASK_CREATED", "Created task: " + saved.getTitle());
        return toTaskDto(saved);
    }

    @Transactional
    public ProjectTaskDto updateTask(UUID taskId, SaveProjectTaskRequest req, UserPrincipal actor, boolean canManage) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        if (!canManage) {
            CompanyMembership me = requireMembership(companyId, actor.getId());
            if (!isTaskAssignedTo(task, me.getId())) {
                throw ApiException.forbidden("You can only update your own assigned tasks");
            }
            if (req.getStatus() == ProjectTaskStatus.COMPLETED || req.getStatus() == ProjectTaskStatus.APPROVED) {
                throw ApiException.badRequest("Tasks cannot be marked as completed directly. Submit a daily work report for manager approval.");
            }
            if (req.getProgressPercent() != null) {
                task.setProgressPercent(Math.max(0, Math.min(99, req.getProgressPercent())));
            }
            if (req.getStatus() == ProjectTaskStatus.IN_PROGRESS) {
                task.setStatus(ProjectTaskStatus.IN_PROGRESS);
            }
        } else {
            if (req.getTitle() != null && !req.getTitle().isBlank()) task.setTitle(req.getTitle().trim());
            if (req.getDescription() != null) task.setDescription(req.getDescription());
            if (req.getAssigneeMembershipIds() != null) {
                syncTaskAssignees(task, resolveDistinctMembershipIds(req.getAssigneeMembershipIds(), null));
            } else if (req.getAssigneeMembershipId() != null) {
                syncTaskAssignees(task, List.of(req.getAssigneeMembershipId()));
            }
            if (req.getStartDate() != null) task.setStartDate(req.getStartDate());
            if (req.getDueDate() != null) task.setDueDate(req.getDueDate());
            if (req.getEstimatedHours() != null) task.setEstimatedHours(req.getEstimatedHours());
            if (req.getPriority() != null) task.setPriority(req.getPriority());
            if (req.getStatus() != null) task.setStatus(req.getStatus());
            if (req.getProgressPercent() != null) task.setProgressPercent(Math.max(0, Math.min(100, req.getProgressPercent())));
            if (req.getFeedback() != null) task.setFeedback(req.getFeedback());
        }
        WfProjectTask saved = taskRepository.save(task);
        if (saved.getProject() != null) {
            User actorUser = userRepository.findById(actor.getId()).orElse(null);
            recordProjectActivity(saved.getProject(), actorUser, "TASK_UPDATED",
                    "Updated task '" + saved.getTitle() + "' (status=" + saved.getStatus() + ")");
        }
        return toTaskDto(saved);
    }

    @Transactional
    public void deleteTask(UUID taskId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        WfProject project = task.getProject();
        String title = task.getTitle();
        taskRepository.delete(task);
        if (project != null) {
            User actorUser = userRepository.findById(actor.getId()).orElse(null);
            recordProjectActivity(project, actorUser, "TASK_DELETED", "Deleted task: " + title);
        }
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_TASK_DELETED", "WF_PROJECT_TASK", taskId.toString(),
                "Deleted task: " + title, null);
    }

    @Transactional(readOnly = true)
    public List<ProjectTaskDto> listIndependentTasks(
            UUID assigneeMembershipId,
            WorkPriority priority,
            ProjectTaskStatus status,
            UserPrincipal actor,
            boolean canViewAll
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfProjectTask> base;
        if (!canViewAll) {
            CompanyMembership me = requireMembership(companyId, actor.getId());
            base = taskRepository.findAllByCompanyIdAndProjectIsNullAndAssigneeIdOrderByCreatedAtDesc(companyId, me.getId());
        } else if (assigneeMembershipId != null) {
            base = taskRepository.findAllByCompanyIdAndProjectIsNullAndAssigneeIdOrderByCreatedAtDesc(companyId, assigneeMembershipId);
        } else {
            base = taskRepository.findAllByCompanyIdAndProjectIsNullOrderByCreatedAtDesc(companyId);
        }
        return toTaskDtos(base.stream()
                .filter(t -> priority == null || t.getPriority() == priority)
                .filter(t -> status == null || t.getStatus() == status)
                .toList());
    }

    @Transactional
    public List<ProjectTaskDto> createIndependentTasks(
            SaveProjectTaskRequest req,
            MultipartFile attachment,
            UserPrincipal actor
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        User creator = userRepository.findById(actor.getId()).orElse(null);

        byte[] attachmentBytes = null;
        String attachmentName = null;
        String attachmentMime = null;
        if (attachment != null && !attachment.isEmpty()) {
            HiringService.validateDocumentFile(attachment);
            try {
                attachmentBytes = attachment.getBytes();
            } catch (IOException e) {
                throw ApiException.badRequest("Failed to read task attachment");
            }
            attachmentName = attachment.getOriginalFilename() != null ? attachment.getOriginalFilename().trim() : "attachment";
            attachmentMime = HiringService.resolveContentType(attachmentName, attachment.getContentType());
        }

        List<UUID> targets = new ArrayList<>();
        if (req.getAssigneeMembershipIds() != null && !req.getAssigneeMembershipIds().isEmpty()) {
            targets.addAll(req.getAssigneeMembershipIds());
        } else if (req.getAssigneeMembershipId() != null) {
            targets.add(req.getAssigneeMembershipId());
        }

        if (targets.isEmpty()) {
            WfProjectTask saved = taskRepository.save(WfProjectTask.builder()
                    .company(company)
                    .project(null)
                    .title(req.getTitle().trim())
                    .description(req.getDescription())
                    .startDate(req.getStartDate())
                    .dueDate(req.getDueDate())
                    .estimatedHours(req.getEstimatedHours() != null ? req.getEstimatedHours() : BigDecimal.ZERO)
                    .priority(req.getPriority() != null ? req.getPriority() : WorkPriority.MEDIUM)
                    .status(req.getStatus() != null ? req.getStatus() : ProjectTaskStatus.ASSIGNED)
                    .progressPercent(0)
                    .attachmentName(attachmentName)
                    .attachmentContentType(attachmentMime)
                    .attachmentData(attachmentBytes)
                    .createdBy(creator)
                    .build());
            return List.of(toTaskDto(saved));
        }

        List<ProjectTaskDto> created = new ArrayList<>();
        for (UUID memId : targets) {
            CompanyMembership assignee = membershipRepository.findByIdAndCompanyId(memId, companyId)
                    .orElseThrow(() -> ApiException.notFound("Employee membership not found: " + memId));
            WfProjectTask saved = taskRepository.save(WfProjectTask.builder()
                    .company(company)
                    .project(null)
                    .title(req.getTitle().trim())
                    .description(req.getDescription())
                    .assignee(assignee)
                    .startDate(req.getStartDate())
                    .dueDate(req.getDueDate())
                    .estimatedHours(req.getEstimatedHours() != null ? req.getEstimatedHours() : BigDecimal.ZERO)
                    .priority(req.getPriority() != null ? req.getPriority() : WorkPriority.MEDIUM)
                    .status(req.getStatus() != null ? req.getStatus() : ProjectTaskStatus.ASSIGNED)
                    .progressPercent(0)
                    .attachmentName(attachmentName)
                    .attachmentContentType(attachmentMime)
                    .attachmentData(attachmentBytes)
                    .createdBy(creator)
                    .build());
            syncTaskAssignees(saved, List.of(memId));
            created.add(toTaskDto(saved));
        }
        return created;
    }

    @Transactional(readOnly = true)
    public HiringService.ResumeFilePayload downloadTaskAttachment(UUID taskId) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        if (task.getAttachmentData() == null || task.getAttachmentData().length == 0) {
            throw ApiException.notFound("No attachment found for this task");
        }
        return new HiringService.ResumeFilePayload(
                task.getAttachmentData(),
                task.getAttachmentName() != null ? task.getAttachmentName() : "attachment",
                task.getAttachmentContentType() != null ? task.getAttachmentContentType() : "application/octet-stream"
        );
    }

    @Transactional(readOnly = true)
    public List<ProjectDocumentDto> listProjectDocuments(UUID projectId) {
        UUID companyId = TenantContext.requireCompanyId();
        return documentRepository.findMetadataByCompanyIdAndProjectIdOrderByCreatedAtDesc(companyId, projectId).stream()
                .map(d -> ProjectDocumentDto.builder()
                        .id(d.getId())
                        .projectId(d.getProjectId())
                        .fileName(d.getFileName())
                        .contentType(d.getContentType())
                        .fileSizeBytes(d.getFileSizeBytes())
                        .uploadedByName(d.getUploadedByName())
                        .createdAt(d.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public ProjectDocumentDto uploadProjectDocument(UUID projectId, MultipartFile file, UserPrincipal actor) {
        HiringService.validateDocumentFile(file);
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        User uploader = userRepository.findById(actor.getId()).orElse(null);
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Failed to read project document");
        }
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "document";
        String contentType = HiringService.resolveContentType(fileName, file.getContentType());
        WfProjectDocument saved = documentRepository.save(WfProjectDocument.builder()
                .company(project.getCompany())
                .project(project)
                .fileName(fileName)
                .contentType(contentType)
                .fileSizeBytes(file.getSize())
                .fileData(bytes)
                .uploadedBy(uploader)
                .build());
        recordProjectActivity(project, uploader, "DOCUMENT_UPLOADED", "Uploaded document: " + fileName);
        return ProjectDocumentDto.builder()
                .id(saved.getId())
                .projectId(project.getId())
                .fileName(saved.getFileName())
                .contentType(saved.getContentType())
                .fileSizeBytes(saved.getFileSizeBytes())
                .uploadedByName(uploader != null ? uploader.getFullName() : null)
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public HiringService.ResumeFilePayload downloadProjectDocument(UUID docId) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectDocument doc = documentRepository.findByIdAndCompanyId(docId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project document not found"));
        return new HiringService.ResumeFilePayload(
                doc.getFileData(),
                doc.getFileName(),
                doc.getContentType() != null ? doc.getContentType() : "application/octet-stream"
        );
    }

    @Transactional
    public void deleteProjectDocument(UUID docId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectDocument doc = documentRepository.findByIdAndCompanyId(docId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project document not found"));
        WfProject project = doc.getProject();
        String name = doc.getFileName();
        documentRepository.delete(doc);
        User actorUser = userRepository.findById(actor.getId()).orElse(null);
        recordProjectActivity(project, actorUser, "DOCUMENT_DELETED", "Removed document: " + name);
    }

    @Transactional(readOnly = true)
    public List<ProjectActivityDto> listProjectActivities(UUID projectId) {
        UUID companyId = TenantContext.requireCompanyId();
        return activityRepository.findAllByCompanyIdAndProjectIdOrderByCreatedAtDesc(companyId, projectId).stream()
                .map(a -> ProjectActivityDto.builder()
                        .id(a.getId())
                        .projectId(a.getProject().getId())
                        .action(a.getAction())
                        .details(a.getDetails())
                        .actorName(a.getActorUser() != null ? a.getActorUser().getFullName() : "System")
                        .createdAt(a.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public MilestoneDto saveMilestone(UUID projectId, SaveMilestoneRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProject project = projectRepository.findByIdAndCompanyId(projectId, companyId)
                .orElseThrow(() -> ApiException.notFound("Project not found"));
        List<UUID> assigneeIds = resolveDistinctMembershipIds(req.getMembershipIds(), req.getMembershipId());

        WfProjectMilestone saved = milestoneRepository.save(WfProjectMilestone.builder()
                .company(project.getCompany())
                .project(project)
                .title(req.getTitle().trim())
                .description(req.getDescription())
                .amount(req.getAmount())
                .dueDate(req.getDueDate())
                .status(req.getStatus() != null ? req.getStatus() : MilestoneStatus.PENDING)
                .deliverableNotes(req.getDeliverableNotes())
                .build());
        if (!assigneeIds.isEmpty()) {
            syncMilestoneAssignees(saved, assigneeIds);
        }
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MILESTONE_CREATED", "WF_PROJECT", projectId.toString(),
                "Created milestone '" + saved.getTitle() + "' amount=" + saved.getAmount(), null);
        return toMilestoneDto(saved);
    }

    @Transactional
    public MilestoneDto updateMilestone(UUID milestoneId, SaveMilestoneRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectMilestone ms = milestoneRepository.findByIdAndCompanyId(milestoneId, companyId)
                .orElseThrow(() -> ApiException.notFound("Milestone not found"));
        if (req.getTitle() != null && !req.getTitle().isBlank()) ms.setTitle(req.getTitle().trim());
        if (req.getDescription() != null) ms.setDescription(req.getDescription());
        if (req.getAmount() != null) ms.setAmount(req.getAmount());
        if (req.getDueDate() != null) ms.setDueDate(req.getDueDate());
        if (req.getStatus() != null) ms.setStatus(req.getStatus());
        if (req.getDeliverableNotes() != null) ms.setDeliverableNotes(req.getDeliverableNotes());
        if (req.getMembershipIds() != null) {
            syncMilestoneAssignees(ms, resolveDistinctMembershipIds(req.getMembershipIds(), null));
        } else if (req.getMembershipId() != null) {
            syncMilestoneAssignees(ms, List.of(req.getMembershipId()));
        }
        WfProjectMilestone saved = milestoneRepository.save(ms);
        auditService.log(companyId, actor.getId(), actor.getEmail(),
                "WF_MILESTONE_UPDATED", "WF_PROJECT_MILESTONE", milestoneId.toString(),
                "Updated milestone '" + saved.getTitle() + "'", null);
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
                .membershipStatus(m.getStatus() != null ? m.getStatus().name() : null)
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
                .tasks(toTaskDtos(tasks))
                .milestones(toMilestoneDtos(milestones))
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
                .responsibilities(m.getResponsibilities())
                .active(m.isActive())
                .assignedAt(m.getAssignedAt())
                .build();
    }

    private ProjectDto toProjectDtoForEmployee(WfProject p, UUID myMembershipId) {
        ProjectDto dto = toProjectDto(p);
        List<ProjectTaskDto> myTasks = dto.getTasks().stream()
                .filter(t -> t.getAssigneeMembershipIds() != null && t.getAssigneeMembershipIds().contains(myMembershipId))
                .toList();
        List<MilestoneDto> myMilestones = dto.getMilestones().stream()
                .filter(m -> m.getMembershipIds() != null && m.getMembershipIds().contains(myMembershipId))
                .toList();
        dto.setTasks(myTasks);
        dto.setMilestones(myMilestones);
        return dto;
    }

    @Transactional(readOnly = true)
    public List<WorkReportEntryDto> listTaskReports(UUID taskId, UserPrincipal actor, boolean canManage) {
        UUID companyId = TenantContext.requireCompanyId();
        WfProjectTask task = taskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Task not found"));
        if (!canManage) {
            CompanyMembership me = requireMembership(companyId, actor.getId());
            if (!isTaskAssignedTo(task, me.getId())) {
                throw ApiException.forbidden("You can only view reports for your own assigned tasks");
            }
        }
        return workReportEntryRepository.findAllByTaskIdAndCompanyIdOrderByCreatedAtDesc(taskId, companyId).stream()
                .map(e -> WorkReportEntryDto.builder()
                        .id(e.getId())
                        .projectId(e.getProject() != null ? e.getProject().getId() : null)
                        .projectName(e.getProject() != null ? e.getProject().getName() : null)
                        .taskId(taskId)
                        .taskTitle(task.getTitle())
                        .activityType(e.getActivityType())
                        .description(e.getDescription())
                        .durationMinutes(e.getDurationMinutes())
                        .progressPercent(e.getProgressPercent())
                        .deliverableNotes(e.getDeliverableNotes())
                        .attachmentUrl(e.getAttachmentUrl())
                        .remarks(e.getRemarks())
                        .pendingWork(e.getPendingWork())
                        .challenges(e.getChallenges())
                        .workDate(e.getReport().getWorkDate())
                        .employeeName(e.getReport().getMembership().getUser().getFullName())
                        .approverUserId(e.getApproverUser() != null ? e.getApproverUser().getId() : null)
                        .approverName(e.getApproverUser() != null ? e.getApproverUser().getFullName() : null)
                        .status(e.getStatus())
                        .feedback(e.getFeedback())
                        .reviewedByName(e.getReviewedBy() != null ? e.getReviewedBy().getFullName() : null)
                        .reviewedAt(e.getReviewedAt())
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public TaskOverviewDto getTaskOverview(UserPrincipal actor, boolean canManage) {
        UUID companyId = TenantContext.requireCompanyId();
        List<WfProjectTask> tasks;
        if (canManage) {
            tasks = taskRepository.findAllByCompanyIdAndProjectIsNullOrderByCreatedAtDesc(companyId);
            // Include project tasks too
            List<WfProjectTask> allProjectTasks = projectRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                    .flatMap(p -> taskRepository.findAllByProjectIdOrderByCreatedAtAsc(p.getId()).stream())
                    .toList();
            List<WfProjectTask> combined = new ArrayList<>(tasks);
            combined.addAll(allProjectTasks);
            tasks = combined;
        } else {
            CompanyMembership me = requireMembership(companyId, actor.getId());
            Map<UUID, WfProjectTask> taskMap = new LinkedHashMap<>();
            taskAssigneeRepository.findAllByCompanyIdAndMembershipId(companyId, me.getId())
                    .forEach(a -> taskMap.putIfAbsent(a.getTask().getId(), a.getTask()));
            taskRepository.findAllByCompanyIdAndAssigneeIdOrderByDueDateAsc(companyId, me.getId())
                    .forEach(t -> taskMap.putIfAbsent(t.getId(), t));
            tasks = new ArrayList<>(taskMap.values());
        }
        LocalDate today = LocalDate.now();
        long assigned = 0, inProg = 0, pendingReview = 0, revision = 0, completed = 0, overdue = 0;
        for (WfProjectTask t : tasks) {
            ProjectTaskStatus s = t.getStatus();
            if (s == ProjectTaskStatus.COMPLETED) completed++;
            else {
                if (t.getDueDate() != null && t.getDueDate().isBefore(today)) overdue++;
                if (s == ProjectTaskStatus.ASSIGNED || s == ProjectTaskStatus.PENDING) assigned++;
                else if (s == ProjectTaskStatus.IN_PROGRESS || s == ProjectTaskStatus.APPROVED) inProg++;
                else if (s == ProjectTaskStatus.REPORT_SUBMITTED || s == ProjectTaskStatus.UNDER_REVIEW || s == ProjectTaskStatus.SUBMITTED_FOR_REVIEW) pendingReview++;
                else if (s == ProjectTaskStatus.REVISION_REQUIRED || s == ProjectTaskStatus.REJECTED) revision++;
            }
        }
        return TaskOverviewDto.builder()
                .totalTasks(tasks.size())
                .assignedCount(assigned)
                .inProgressCount(inProg)
                .pendingReviewCount(pendingReview)
                .revisionRequiredCount(revision)
                .completedCount(completed)
                .overdueCount(overdue)
                .build();
    }

    private AssigneeSummaryDto toAssigneeSummary(CompanyMembership m) {
        return AssigneeSummaryDto.builder()
                .membershipId(m.getId())
                .userId(m.getUser().getId())
                .employeeId(m.getEmployeeId())
                .fullName(m.getUser().getFullName())
                .designation(m.getDesignation())
                .email(m.getUser().getEmail())
                .build();
    }

    private List<ProjectTaskDto> toTaskDtos(List<WfProjectTask> tasks) {
        if (tasks.isEmpty()) return List.of();
        List<UUID> taskIds = tasks.stream().map(WfProjectTask::getId).toList();
        UUID companyId = tasks.get(0).getCompany() != null ? tasks.get(0).getCompany().getId() : null;

        Map<UUID, List<WfProjectTaskAssignee>> assigneesByTask = taskAssigneeRepository
                .findAllByTaskIdInOrderByAssignedAtAsc(taskIds)
                .stream()
                .collect(java.util.stream.Collectors.groupingBy(a -> a.getTask().getId()));

        Map<UUID, Long> reportCountsByTask = new java.util.HashMap<>();
        if (companyId != null) {
            for (Object[] row : workReportEntryRepository.countByTaskIdsAndCompanyId(companyId, taskIds)) {
                reportCountsByTask.put((UUID) row[0], (Long) row[1]);
            }
        }

        return tasks.stream()
                .map(t -> toTaskDtoWithData(
                        t,
                        assigneesByTask.getOrDefault(t.getId(), List.of()),
                        reportCountsByTask.getOrDefault(t.getId(), 0L)))
                .toList();
    }

    private ProjectTaskDto toTaskDto(WfProjectTask t) {
        long reportCount = t.getCompany() != null
                ? workReportEntryRepository.countByTaskIdAndCompanyId(t.getId(), t.getCompany().getId())
                : 0L;
        List<WfProjectTaskAssignee> assigneeRows = taskAssigneeRepository.findAllByTaskIdOrderByAssignedAtAsc(t.getId());
        return toTaskDtoWithData(t, assigneeRows, reportCount);
    }

    private ProjectTaskDto toTaskDtoWithData(WfProjectTask t, List<WfProjectTaskAssignee> assigneeRows, long reportCount) {
        boolean isOverdue = t.getDueDate() != null
                && t.getDueDate().isBefore(LocalDate.now())
                && t.getStatus() != ProjectTaskStatus.COMPLETED;
        List<AssigneeSummaryDto> assignees = new ArrayList<>();
        Set<UUID> seenIds = new LinkedHashSet<>();
        for (WfProjectTaskAssignee row : assigneeRows) {
            CompanyMembership m = row.getMembership();
            if (m != null && seenIds.add(m.getId())) {
                assignees.add(toAssigneeSummary(m));
            }
        }
        if (assignees.isEmpty() && t.getAssignee() != null) {
            seenIds.add(t.getAssignee().getId());
            assignees.add(toAssigneeSummary(t.getAssignee()));
        }
        List<UUID> assigneeIds = new ArrayList<>(seenIds);
        String joinedNames = assignees.isEmpty() ? null
                : assignees.stream().map(AssigneeSummaryDto::getFullName).collect(java.util.stream.Collectors.joining(", "));
        return ProjectTaskDto.builder()
                .id(t.getId())
                .projectId(t.getProject() != null ? t.getProject().getId() : null)
                .projectName(t.getProject() != null ? t.getProject().getName() : null)
                .parentTaskId(t.getParentTask() != null ? t.getParentTask().getId() : null)
                .title(t.getTitle())
                .description(t.getDescription())
                .assigneeMembershipId(!assigneeIds.isEmpty() ? assigneeIds.get(0) : null)
                .assigneeName(joinedNames)
                .assigneeMembershipIds(assigneeIds)
                .assignees(assignees)
                .startDate(t.getStartDate())
                .dueDate(t.getDueDate())
                .estimatedHours(t.getEstimatedHours())
                .priority(t.getPriority())
                .status(t.getStatus())
                .progressPercent(t.getProgressPercent())
                .reportedProgressPercent(t.getReportedProgressPercent())
                .lastProgressAt(t.getLastProgressAt())
                .feedback(t.getFeedback())
                .attachmentName(t.getAttachmentName())
                .hasAttachment(t.getAttachmentData() != null && t.getAttachmentData().length > 0)
                .createdByName(t.getCreatedBy() != null ? t.getCreatedBy().getFullName() : null)
                .createdAt(t.getCreatedAt())
                .overdue(isOverdue)
                .reviewedByName(t.getReviewedBy() != null ? t.getReviewedBy().getFullName() : null)
                .reviewedAt(t.getReviewedAt())
                .completedAt(t.getCompletedAt())
                .reportCount(reportCount)
                .build();
    }

    private List<MilestoneDto> toMilestoneDtos(List<WfProjectMilestone> milestones) {
        if (milestones.isEmpty()) return List.of();
        List<UUID> msIds = milestones.stream().map(WfProjectMilestone::getId).toList();
        Map<UUID, List<WfProjectMilestoneAssignee>> assigneesByMs = milestoneAssigneeRepository
                .findAllByMilestoneIdInOrderByAssignedAtAsc(msIds)
                .stream()
                .collect(java.util.stream.Collectors.groupingBy(a -> a.getMilestone().getId()));
        return milestones.stream()
                .map(ms -> toMilestoneDtoWithData(ms, assigneesByMs.getOrDefault(ms.getId(), List.of())))
                .toList();
    }

    private MilestoneDto toMilestoneDto(WfProjectMilestone ms) {
        List<WfProjectMilestoneAssignee> assigneeRows = milestoneAssigneeRepository.findAllByMilestoneIdOrderByAssignedAtAsc(ms.getId());
        return toMilestoneDtoWithData(ms, assigneeRows);
    }

    private MilestoneDto toMilestoneDtoWithData(WfProjectMilestone ms, List<WfProjectMilestoneAssignee> assigneeRows) {
        List<AssigneeSummaryDto> assignees = new ArrayList<>();
        Set<UUID> seenIds = new LinkedHashSet<>();
        for (WfProjectMilestoneAssignee row : assigneeRows) {
            CompanyMembership m = row.getMembership();
            if (m != null && seenIds.add(m.getId())) {
                assignees.add(toAssigneeSummary(m));
            }
        }
        if (assignees.isEmpty() && ms.getMembership() != null) {
            seenIds.add(ms.getMembership().getId());
            assignees.add(toAssigneeSummary(ms.getMembership()));
        }
        List<UUID> membershipIds = new ArrayList<>(seenIds);
        String joinedNames = assignees.isEmpty() ? null
                : assignees.stream().map(AssigneeSummaryDto::getFullName).collect(java.util.stream.Collectors.joining(", "));
        return MilestoneDto.builder()
                .id(ms.getId())
                .projectId(ms.getProject().getId())
                .projectName(ms.getProject().getName())
                .membershipId(!membershipIds.isEmpty() ? membershipIds.get(0) : null)
                .employeeName(joinedNames)
                .membershipIds(membershipIds)
                .assignees(assignees)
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
