package com.enterprise.platform.onboarding;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.CompanyMembership;
import com.enterprise.platform.company.CompanyMembershipRepository;
import com.enterprise.platform.company.CompanyRepository;
import com.enterprise.platform.company.Department;
import com.enterprise.platform.company.DepartmentRepository;
import com.enterprise.platform.company.MembershipStatus;
import com.enterprise.platform.user.UserType;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.hiring.EmploymentType;
import com.enterprise.platform.onboarding.dto.ConfigurableOnboardingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import com.enterprise.platform.user.UserRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ConfigurableOnboardingService {

    private final OnboardingStageRepository stageRepository;
    private final OnboardingStageTaskRepository stageTaskRepository;
    private final OnboardingStageProgressRepository stageProgressRepository;
    private final OnboardingTemplateRepository templateRepository;
    private final OnboardingFormFieldRepository formFieldRepository;
    private final OnboardingFormResponseRepository formResponseRepository;
    private final OnboardingDocumentConfigRepository documentConfigRepository;
    private final OnboardingDocumentRepository documentRepository;
    private final OnboardingRecordRepository recordRepository;
    private final OnboardingTaskRepository taskRepository;
    private final OnboardingNotificationRepository notificationRepository;
    private final OnboardingActivityLogRepository activityLogRepository;
    private final OnboardingProgressCalculator onboardingProgressCalculator;
    private final AgreementSignatureRepository agreementSignatureRepository;
    private final ITProvisioningRepository itProvisioningRepository;
    private final AssetAllocationReferenceRepository assetAllocationRepository;
    private final PayrollOnboardingDetailsRepository payrollRepository;
    private final OrientationSessionRepository orientationSessionRepository;
    private final TrainingAssignmentRepository trainingAssignmentRepository;
    private final OnboardingSettingsRepository settingsRepository;
    private final DepartmentRepository departmentRepository;
    private final CompanyRepository companyRepository;
    private final CompanyMembershipRepository membershipRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final PlatformTransactionManager transactionManager;
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    // =========================================================================
    // Default Configurable Seed (editable/deletable/reorderable by HR/Admin)
    // =========================================================================

    @Transactional
    public void ensureDefaultWorkflowConfigured(Company company) {
        UUID companyId = company.getId();
        List<OnboardingStage> existingStages = stageRepository.findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(companyId);
        if (existingStages.isEmpty()) {
            existingStages = seedDefaultStagesAndTasksForScope(company, null);
        }

        if (documentConfigRepository.findAllByCompanyIdAndTemplateIsNullOrderByCategoryAscDocumentNameAsc(companyId).isEmpty()) {
            seedDefaultDocsForScope(company, null, existingStages);
        }

        if (formFieldRepository.findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(companyId).isEmpty()) {
            OnboardingStage pre = existingStages.get(0);
            OnboardingStage day1 = existingStages.size() > 1 ? existingStages.get(1) : pre;
            seedDefaultFormFields(company, null, pre, day1);
        }
    }

    private List<OnboardingStage> seedDefaultStagesAndTasksForScope(Company company, OnboardingTemplate template) {
        OnboardingStage s1 = stageRepository.save(OnboardingStage.builder()
                .company(company).template(template).code("PRE_JOINING").name("Pre-Joining")
                .description("Employee information, required documents, agreements & policies, and joining confirmation.")
                .sortOrder(1).active(true).build());
        OnboardingStage s2 = stageRepository.save(OnboardingStage.builder()
                .company(company).template(template).code("JOINING_SETUP").name("Joining & Setup")
                .description("Bank & payroll information, company email, IT access, ID card, asset allocation, and HR formalities.")
                .sortOrder(2).active(true).build());
        OnboardingStage s3 = stageRepository.save(OnboardingStage.builder()
                .company(company).template(template).code("POST_JOINING").name("Post-Joining")
                .description("Manager introduction, department onboarding, orientation, initial training, and remaining formalities.")
                .sortOrder(3).active(true).build());

        seedDefaultStageTasks(company, template, s1, s2, s3);
        return List.of(s1, s2, s3);
    }

    private void seedDefaultDocsForScope(Company company, OnboardingTemplate template, List<OnboardingStage> stages) {
        Map<String, OnboardingStage> byCode = stages.stream()
                .collect(Collectors.toMap(OnboardingStage::getCode, s -> s, (a, b) -> a));
        OnboardingStage pre = byCode.getOrDefault("PRE_JOINING", stages.get(0));
        OnboardingStage setup = byCode.getOrDefault("JOINING_SETUP", stages.size() > 1 ? stages.get(1) : pre);

        saveDefaultDoc(company, template, "IDENTITY_PROOF", "Aadhaar Card", true, pre, 1);
        saveDefaultDoc(company, template, "IDENTITY_PROOF", "PAN Card", true, pre, 2);
        saveDefaultDoc(company, template, "IDENTITY_PROOF", "Passport Size Photo", true, pre, 3);
        saveDefaultDoc(company, template, "EDUCATION", "Educational Certificates", true, pre, 4);
        saveDefaultDoc(company, template, "EXPERIENCE", "Previous Employment Letter", false, pre, 5);
        saveDefaultDoc(company, template, "BANK_PAYROLL", "Bank Account Details", true, setup, 6);
        saveDefaultDoc(company, template, "OFFER_JOINING", "Signed Offer Letter", true, pre, 7);
        saveDefaultDoc(company, template, "OFFER_JOINING", "Signed Joining Form", true, pre, 8);
        saveDefaultDoc(company, template, "AGREEMENTS", "NDA / Confidentiality Agreement", true, pre, 9);
        saveDefaultDoc(company, template, "EXPERIENCE", "Experience Certificate", false, setup, 10);
    }

    private void saveDefaultDoc(Company c, OnboardingTemplate tpl, String cat, String name, boolean mandatory, OnboardingStage stage, int order) {
        documentConfigRepository.save(OnboardingDocumentConfig.builder()
                .company(c).template(tpl).category(cat).documentName(name).mandatory(mandatory)
                .verificationRequired(true).active(true).stage(stage)
                .stageCode(stage.getCode()).uploadedByRole("EMPLOYEE").sortOrder(order).build());
    }

    private void seedDefaultStageTasks(Company c, OnboardingTemplate tpl, OnboardingStage s1, OnboardingStage s2, OnboardingStage s3) {
        List<OnboardingStageTask> tasks = List.of(
                // Stage 1: Pre-Joining
                st(c, tpl, s1, "Complete personal & emergency contact details", "Fill out personal information and emergency contact forms", "EMPLOYEE", "BEFORE_JOINING", 3, true, false, "PARALLEL", 1),
                st(c, tpl, s1, "Submit PAN, Aadhaar & educational documents", "Upload required pre-joining identity and education documents", "EMPLOYEE", "BEFORE_JOINING", 3, true, true, "PARALLEL", 2),
                st(c, tpl, s1, "Sign NDA & company agreements", "Review and sign NDA and employment policies", "EMPLOYEE", "BEFORE_JOINING", 2, true, false, "PARALLEL", 3),
                st(c, tpl, s1, "Verify pre-joining documents & confirm joining", "HR verification of documents and joining confirmation", "HR", "BEFORE_JOINING", 1, true, false, "PARALLEL", 4),
                // Stage 2: Joining & Setup
                st(c, tpl, s2, "Submit bank & payroll information", "Submit bank account, PAN, and tax declarations", "EMPLOYEE", "ON_JOINING", 0, true, false, "PARALLEL", 1),
                st(c, tpl, s2, "Create company email, IT access & ID card", "Provision official email, SSO access, and ID card", "IT_ADMIN", "ON_JOINING", 0, true, false, "PARALLEL", 2),
                st(c, tpl, s2, "Allocate laptop & required assets", "Assign workstation and hardware assets", "IT_ADMIN", "AFTER_JOINING", 1, true, false, "PARALLEL", 3),
                st(c, tpl, s2, "Complete HR joining formalities", "Verify original documents and complete HR formalities", "HR", "AFTER_JOINING", 1, true, true, "PARALLEL", 4),
                // Stage 3: Post-Joining
                st(c, tpl, s3, "Manager & department introduction", "Conduct welcome 1:1 and team introduction session", "REPORTING_MANAGER", "AFTER_JOINING", 2, true, false, "PARALLEL", 1),
                st(c, tpl, s3, "Explain role expectations & initial work", "Walk through responsibilities and assign initial work", "REPORTING_MANAGER", "AFTER_JOINING", 3, true, true, "PARALLEL", 2),
                st(c, tpl, s3, "Complete orientation & initial training", "Attend orientation session and complete assigned training", "EMPLOYEE", "AFTER_JOINING", 5, false, false, "PARALLEL", 3)
        );
        stageTaskRepository.saveAll(tasks);
    }

    private OnboardingStageTask st(Company c, OnboardingTemplate tpl, OnboardingStage s, String title, String desc, String assignedTo, String dueDateRule, int offset, boolean mandatory, boolean approval, String execMode, int order) {
        return OnboardingStageTask.builder()
                .company(c).template(tpl).stage(s).title(title).description(desc)
                .assignedToType(assignedTo).dueDateRule(dueDateRule).dueDaysOffset(offset)
                .mandatory(mandatory).requiresApproval(approval).executionMode(execMode)
                .active(true).sortOrder(order)
                .build();
    }

    private void seedDefaultFormFields(Company c, OnboardingTemplate tpl, OnboardingStage pre, OnboardingStage day1) {
        List<OnboardingFormField> fields = List.of(
                ff(c, tpl, "Personal Information", "full_name", "Full Name", "TEXT", true, pre, 1),
                ff(c, tpl, "Personal Information", "date_of_birth", "Date of Birth", "DATE", true, pre, 2),
                ff(c, tpl, "Personal Information", "gender", "Gender", "DROPDOWN", false, pre, 3, "[\"Male\",\"Female\",\"Other\",\"Prefer not to say\"]"),
                ff(c, tpl, "Personal Information", "blood_group", "Blood Group", "DROPDOWN", false, pre, 4, "[\"A+\",\"A-\",\"B+\",\"B-\",\"AB+\",\"AB-\",\"O+\",\"O-\"]"),
                ff(c, tpl, "Personal Information", "contact_number", "Contact Number", "PHONE", true, pre, 5),
                ff(c, tpl, "Personal Information", "personal_email", "Personal Email", "EMAIL", true, pre, 6),
                ff(c, tpl, "Address Details", "current_address", "Current Residential Address", "TEXTAREA", true, pre, 7),
                ff(c, tpl, "Address Details", "same_as_current_address", "Same as Current Address", "CHECKBOX", false, pre, 8),
                ff(c, tpl, "Address Details", "permanent_address", "Permanent Address", "TEXTAREA", false, pre, 9),
                ff(c, tpl, "Emergency Contact", "emergency_contact_name", "Emergency Contact Name", "TEXT", true, pre, 10),
                ff(c, tpl, "Emergency Contact", "emergency_contact_relationship", "Relationship", "TEXT", false, pre, 11),
                ff(c, tpl, "Emergency Contact", "emergency_contact_phone", "Emergency Contact Phone", "PHONE", true, pre, 12),
                ff(c, tpl, "Educational Details", "highest_qualification", "Highest Qualification", "TEXT", false, pre, 13),
                ff(c, tpl, "Educational Details", "university_institution", "University / Institution", "TEXT", false, pre, 14),
                ff(c, tpl, "Educational Details", "passing_year", "Passing Year", "NUMBER", false, pre, 15),
                ff(c, tpl, "Previous Employment Details", "previous_employer", "Previous Company", "TEXT", false, pre, 16),
                ff(c, tpl, "Previous Employment Details", "previous_designation", "Designation", "TEXT", false, pre, 17),
                ff(c, tpl, "Previous Employment Details", "previous_experience", "Experience", "TEXT", false, pre, 18),
                ff(c, tpl, "Previous Employment Details", "previous_employment_details", "Relevant Employment Details", "TEXTAREA", false, pre, 19)
        );
        formFieldRepository.saveAll(fields);
    }

    private OnboardingFormField ff(Company c, OnboardingTemplate tpl, String section, String key, String label, String type, boolean mandatory, OnboardingStage stage, int order) {
        return ff(c, tpl, section, key, label, type, mandatory, stage, order, null);
    }

    private OnboardingFormField ff(Company c, OnboardingTemplate tpl, String section, String key, String label, String type, boolean mandatory, OnboardingStage stage, int order, String optionsJson) {
        return OnboardingFormField.builder()
                .company(c).template(tpl).sectionName(section).fieldKey(key).fieldLabel(label)
                .fieldType(type).optionsJson(optionsJson).mandatory(mandatory).active(true)
                .stage(stage).stageCode(stage.getCode()).sortOrder(order).build();
    }

    // =========================================================================
    // Stages CRUD & Reordering
    // =========================================================================

    @Transactional
    public List<OnboardingStageDto> listStages(boolean activeOnly) {
        return listStages(activeOnly, null);
    }

    @Transactional
    public List<OnboardingStageDto> listStages(boolean activeOnly, UUID templateId) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultWorkflowConfigured(company);

        List<OnboardingStage> stages;
        if (templateId != null) {
            stages = activeOnly
                    ? stageRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, templateId)
                    : stageRepository.findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(companyId, templateId);
        } else {
            stages = activeOnly
                    ? stageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId)
                    : stageRepository.findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(companyId);
        }

        return stages.stream().map(s -> toStageDto(s, companyId)).toList();
    }

    @Transactional
    public OnboardingStageDto createStage(OnboardingStageRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        OnboardingTemplate template = request.getTemplateId() != null
                ? templateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId)
                        .orElseThrow(() -> ApiException.notFound("Onboarding template not found"))
                : null;

        String code = (request.getCode() != null && !request.getCode().isBlank()
                ? request.getCode() : request.getName())
                .trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_");
        boolean codeExists = template != null
                ? stageRepository.findByCompanyIdAndTemplateIdAndCodeIgnoreCase(companyId, template.getId(), code).isPresent()
                : stageRepository.findByCompanyIdAndTemplateIsNullAndCodeIgnoreCase(companyId, code).isPresent();
        if (codeExists) {
            code = code + "_" + (System.currentTimeMillis() % 10000);
        }

        int nextOrder = request.getSortOrder() != null ? request.getSortOrder()
                : ((template != null
                        ? stageRepository.findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(companyId, template.getId()).size()
                        : stageRepository.findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(companyId).size()) + 1);

        OnboardingStage saved = stageRepository.save(OnboardingStage.builder()
                .company(company)
                .template(template)
                .code(code)
                .name(request.getName().trim())
                .description(request.getDescription())
                .sortOrder(nextOrder)
                .active(request.getActive() == null || request.getActive())
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_STAGE_CREATED",
                "ONBOARDING_STAGE", saved.getId().toString(), "Created stage: " + saved.getName(), null);
        return toStageDto(saved, companyId);
    }

    @Transactional
    public OnboardingStageDto updateStage(UUID stageId, OnboardingStageRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingStage stage = stageRepository.findByIdAndCompanyId(stageId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding stage not found"));

        stage.setName(request.getName().trim());
        if (request.getDescription() != null) stage.setDescription(request.getDescription());
        if (request.getSortOrder() != null) stage.setSortOrder(request.getSortOrder());
        if (request.getActive() != null) stage.setActive(request.getActive());

        OnboardingStage saved = stageRepository.save(stage);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_STAGE_UPDATED",
                "ONBOARDING_STAGE", saved.getId().toString(), "Updated stage: " + saved.getName(), null);
        return toStageDto(saved, companyId);
    }

    @Transactional
    public List<OnboardingStageDto> reorderStages(ReorderIdsRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        if (request.getOrderedIds() == null || request.getOrderedIds().isEmpty()) {
            return listStages(false);
        }
        int order = 1;
        for (UUID id : request.getOrderedIds()) {
            OnboardingStage stage = stageRepository.findByIdAndCompanyId(id, companyId).orElse(null);
            if (stage != null) {
                stage.setSortOrder(order++);
                stageRepository.save(stage);
            }
        }
        auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_STAGES_REORDERED",
                "ONBOARDING_STAGE", companyId.toString(), "Reordered onboarding stages", null);
        return listStages(false);
    }

    @Transactional
    public void deleteStage(UUID stageId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingStage stage = stageRepository.findByIdAndCompanyId(stageId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding stage not found"));

        boolean usedByRecord = recordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .anyMatch(r -> r.getCurrentStage() != null && r.getCurrentStage().getId().equals(stageId));
        boolean usedByTask = taskRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .anyMatch(t -> t.getConfigurableStage() != null && t.getConfigurableStage().getId().equals(stageId));

        if (usedByRecord || usedByTask) {
            throw ApiException.conflict("This stage is currently in use by active onboarding records or tasks. Deactivate it instead.");
        }

        stageRepository.delete(stage);
        auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_STAGE_DELETED",
                "ONBOARDING_STAGE", stageId.toString(), "Deleted stage: " + stage.getName(), null);
    }

    // =========================================================================
    // Stage Tasks CRUD & Reordering
    // =========================================================================

    @Transactional
    public List<StageTaskConfigDto> listStageTasks(UUID stageId) {
        return listStageTasks(stageId, null);
    }

    @Transactional
    public List<StageTaskConfigDto> listStageTasks(UUID stageId, UUID templateId) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultWorkflowConfigured(company);

        List<OnboardingStageTask> list;
        if (stageId != null) {
            list = stageTaskRepository.findAllByStageIdAndCompanyIdOrderBySortOrderAscCreatedAtAsc(stageId, companyId);
        } else if (templateId != null) {
            list = stageTaskRepository.findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(companyId, templateId);
        } else {
            list = stageTaskRepository.findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(companyId);
        }
        return list.stream().map(this::toStageTaskDto).toList();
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
    public StageTaskConfigDto createStageTask(StageTaskConfigRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        if (request.getStageId() == null) {
            throw ApiException.badRequest("Stage ID is required");
        }
        OnboardingStage stage = stageRepository.findByIdAndCompanyId(request.getStageId(), companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding stage not found"));

        OnboardingTemplate template = request.getTemplateId() != null
                ? templateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId).orElse(stage.getTemplate())
                : stage.getTemplate();
        OnboardingStageTask prereq = request.getPrerequisiteTaskId() != null
                ? stageTaskRepository.findByIdAndCompanyId(request.getPrerequisiteTaskId(), companyId).orElse(null)
                : null;

        User assignedUser = request.getAssignedUserId() != null
                ? requireCompanyUser(request.getAssignedUserId(), companyId, "Assigned user")
                : null;
        int nextOrder = request.getSortOrder() != null ? request.getSortOrder()
                : (int) (stageTaskRepository.countByStageIdAndCompanyId(stage.getId(), companyId) + 1);

        OnboardingStageTask saved = stageTaskRepository.save(OnboardingStageTask.builder()
                .company(company)
                .template(template)
                .stage(stage)
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .assignedToType(request.getAssignedToType() != null && !request.getAssignedToType().isBlank()
                        ? request.getAssignedToType().trim().toUpperCase(Locale.ROOT) : "HR")
                .assignedUser(assignedUser)
                .dueDaysOffset(request.getDueDaysOffset() != null ? request.getDueDaysOffset() : 0)
                .dueDateRule(request.getDueDateRule() != null && !request.getDueDateRule().isBlank()
                        ? request.getDueDateRule().trim().toUpperCase(Locale.ROOT) : "ON_JOINING")
                .customDueDate(request.getCustomDueDate())
                .executionMode(request.getExecutionMode() != null && !request.getExecutionMode().isBlank()
                        ? request.getExecutionMode().trim().toUpperCase(Locale.ROOT) : "PARALLEL")
                .prerequisiteTask(prereq)
                .mandatory(request.getMandatory() == null || request.getMandatory())
                .requiresApproval(request.getRequiresApproval() != null && request.getRequiresApproval())
                .active(request.getActive() == null || request.getActive())
                .sortOrder(nextOrder)
                .build());

        auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_STAGE_TASK_CREATED",
                "ONBOARDING_STAGE_TASK", saved.getId().toString(), "Created stage task: " + saved.getTitle(), null);
        return toStageTaskDto(saved);
    }

    @Transactional
    public StageTaskConfigDto updateStageTask(UUID taskId, StageTaskConfigRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingStageTask task = stageTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Stage task not found"));

        if (request.getStageId() != null) {
            OnboardingStage stage = stageRepository.findByIdAndCompanyId(request.getStageId(), companyId)
                    .orElseThrow(() -> ApiException.notFound("Onboarding stage not found"));
            task.setStage(stage);
        }
        task.setTitle(request.getTitle().trim());
        if (request.getDescription() != null) task.setDescription(request.getDescription());
        if (request.getAssignedToType() != null && !request.getAssignedToType().isBlank()) {
            task.setAssignedToType(request.getAssignedToType().trim().toUpperCase(Locale.ROOT));
        }
        task.setAssignedUser(request.getAssignedUserId() != null
                ? requireCompanyUser(request.getAssignedUserId(), companyId, "Assigned user")
                : null);
        if (request.getDueDaysOffset() != null) task.setDueDaysOffset(request.getDueDaysOffset());
        if (request.getDueDateRule() != null && !request.getDueDateRule().isBlank()) {
            task.setDueDateRule(request.getDueDateRule().trim().toUpperCase(Locale.ROOT));
        }
        task.setCustomDueDate(request.getCustomDueDate());
        if (request.getExecutionMode() != null && !request.getExecutionMode().isBlank()) {
            task.setExecutionMode(request.getExecutionMode().trim().toUpperCase(Locale.ROOT));
        }
        task.setPrerequisiteTask(request.getPrerequisiteTaskId() != null
                ? stageTaskRepository.findByIdAndCompanyId(request.getPrerequisiteTaskId(), companyId).orElse(null)
                : null);
        if (request.getMandatory() != null) task.setMandatory(request.getMandatory());
        if (request.getRequiresApproval() != null) task.setRequiresApproval(request.getRequiresApproval());
        if (request.getActive() != null) task.setActive(request.getActive());
        if (request.getSortOrder() != null) task.setSortOrder(request.getSortOrder());

        OnboardingStageTask saved = stageTaskRepository.save(task);
        return toStageTaskDto(saved);
    }

    @Transactional
    public void deleteStageTask(UUID taskId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingStageTask task = stageTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Stage task not found"));
        stageTaskRepository.delete(task);
    }

    @Transactional
    public List<StageTaskConfigDto> reorderStageTasks(UUID stageId, ReorderIdsRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        if (request.getOrderedIds() != null) {
            int order = 1;
            for (UUID id : request.getOrderedIds()) {
                OnboardingStageTask t = stageTaskRepository.findByIdAndCompanyId(id, companyId).orElse(null);
                if (t != null) {
                    t.setSortOrder(order++);
                    stageTaskRepository.save(t);
                }
            }
        }
        return listStageTasks(stageId);
    }

    // =========================================================================
    // Form Fields & Responses
    // =========================================================================

    @Transactional
    public List<FormFieldConfigDto> listFormFields(boolean activeOnly) {
        return listFormFields(activeOnly, null);
    }

    @Transactional
    public List<FormFieldConfigDto> listFormFields(boolean activeOnly, UUID templateId) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultWorkflowConfigured(company);

        List<OnboardingFormField> list;
        if (templateId != null) {
            list = activeOnly
                    ? formFieldRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, templateId)
                    : formFieldRepository.findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(companyId, templateId);
        } else {
            list = activeOnly
                    ? formFieldRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId)
                    : formFieldRepository.findAllByCompanyIdAndTemplateIsNullOrderBySortOrderAscCreatedAtAsc(companyId);
        }
        return list.stream().map(this::toFormFieldDto).toList();
    }

    @Transactional
    public FormFieldConfigDto createFormField(FormFieldConfigRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));

        OnboardingTemplate template = request.getTemplateId() != null
                ? templateRepository.findByIdAndCompanyId(request.getTemplateId(), companyId).orElse(null)
                : null;

        String key = (request.getFieldKey() != null && !request.getFieldKey().isBlank()
                ? request.getFieldKey() : request.getFieldLabel())
                .trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_");
        boolean keyExists = template != null
                ? formFieldRepository.existsByCompanyIdAndTemplateIdAndFieldKeyIgnoreCase(companyId, template.getId(), key)
                : formFieldRepository.existsByCompanyIdAndTemplateIsNullAndFieldKeyIgnoreCase(companyId, key);
        if (keyExists) {
            key = key + "_" + (System.currentTimeMillis() % 10000);
        }

        OnboardingStage stage = request.getStageId() != null
                ? stageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(null)
                : null;
        int nextOrder = request.getSortOrder() != null ? request.getSortOrder()
                : (formFieldRepository.findAllByCompanyIdOrderBySortOrderAscCreatedAtAsc(companyId).size() + 1);

        OnboardingFormField saved = formFieldRepository.save(OnboardingFormField.builder()
                .company(company)
                .template(template)
                .sectionName(request.getSectionName().trim())
                .fieldKey(key)
                .fieldLabel(request.getFieldLabel().trim())
                .fieldType(request.getFieldType() != null && !request.getFieldType().isBlank()
                        ? request.getFieldType().trim().toUpperCase(Locale.ROOT) : "TEXT")
                .optionsJson(serializeOptions(request.getOptions()))
                .placeholder(request.getPlaceholder())
                .mandatory(request.getMandatory() != null && request.getMandatory())
                .active(request.getActive() == null || request.getActive())
                .stage(stage)
                .stageCode(stage != null ? stage.getCode() : null)
                .sortOrder(nextOrder)
                .build());
        return toFormFieldDto(saved);
    }

    @Transactional
    public FormFieldConfigDto updateFormField(UUID fieldId, FormFieldConfigRequest request) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingFormField field = formFieldRepository.findByIdAndCompanyId(fieldId, companyId)
                .orElseThrow(() -> ApiException.notFound("Form field not found"));

        field.setSectionName(request.getSectionName().trim());
        field.setFieldLabel(request.getFieldLabel().trim());
        if (request.getFieldType() != null && !request.getFieldType().isBlank()) {
            field.setFieldType(request.getFieldType().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getOptions() != null) field.setOptionsJson(serializeOptions(request.getOptions()));
        if (request.getPlaceholder() != null) field.setPlaceholder(request.getPlaceholder());
        if (request.getMandatory() != null) field.setMandatory(request.getMandatory());
        if (request.getActive() != null) field.setActive(request.getActive());
        if (request.getStageId() != null) {
            OnboardingStage stage = stageRepository.findByIdAndCompanyId(request.getStageId(), companyId).orElse(null);
            field.setStage(stage);
            field.setStageCode(stage != null ? stage.getCode() : null);
        }
        if (request.getSortOrder() != null) field.setSortOrder(request.getSortOrder());
        return toFormFieldDto(formFieldRepository.save(field));
    }

    @Transactional
    public void deleteFormField(UUID fieldId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingFormField field = formFieldRepository.findByIdAndCompanyId(fieldId, companyId)
                .orElseThrow(() -> ApiException.notFound("Form field not found"));
        formFieldRepository.delete(field);
    }

    @Transactional(readOnly = true)
    public List<FormFieldResponseDto> getFormResponsesForOnboarding(UUID onboardingId, UserPrincipal actor) {
        if (actor == null) {
            throw ApiException.unauthorized("Authentication required");
        }
        OnboardingRecord rec = recordRepository.findById(onboardingId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        boolean isOwner = (rec.getCandidateUser() != null && rec.getCandidateUser().getId().equals(actor.getId()))
                || (rec.getEmployeeUser() != null && rec.getEmployeeUser().getId().equals(actor.getId()));
        boolean isAuthorizedHr = actor.getActiveCompanyId() != null
                && actor.getActiveCompanyId().equals(rec.getCompany().getId())
                && actor.getAuthorities().stream().anyMatch(a ->
                        "onboarding.hires.view".equals(a.getAuthority())
                                || "onboarding.hires.edit".equals(a.getAuthority())
                                || "ROLE_COMPANY_ADMIN".equals(a.getAuthority()));
        if (!isOwner && !isAuthorizedHr) {
            throw ApiException.forbidden("Not authorized to view onboarding form responses");
        }
        UUID companyId = rec.getCompany().getId();
        List<OnboardingFormField> rawFields = rec.getTemplate() != null
                ? formFieldRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, rec.getTemplate().getId())
                : List.of();
        if (rawFields.isEmpty()) {
            rawFields = formFieldRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        }
        if (rawFields.isEmpty()) {
            rawFields = formFieldRepository.findAllByCompanyIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        }

        // Deduplicate by fieldKey and exclude bank fields (handled in secure Section F)
        Set<String> bankKeys = Set.of("bank_name", "account_number", "ifsc_code", "confirm_account_number", "account_holder_name", "branch_name");
        Map<String, OnboardingFormField> uniqueFields = new LinkedHashMap<>();
        for (OnboardingFormField f : rawFields) {
            if (f.getFieldKey() == null) continue;
            String normalizedKey = f.getFieldKey().trim().toLowerCase(Locale.ROOT);
            if (bankKeys.contains(normalizedKey)) continue;
            uniqueFields.putIfAbsent(normalizedKey, f);
        }

        Map<String, OnboardingFormResponse> responseByKey = formResponseRepository.findAllByOnboardingId(onboardingId)
                .stream().collect(Collectors.toMap(r -> r.getFieldKey().trim().toLowerCase(Locale.ROOT), r -> r, (a, b) -> a));

        User candidate = rec.getCandidateUser();
        return uniqueFields.values().stream().map(f -> {
            String normKey = f.getFieldKey().trim().toLowerCase(Locale.ROOT);
            OnboardingFormResponse resp = responseByKey.get(normKey);
            String val = resp != null && resp.getFieldValue() != null ? resp.getFieldValue() : "";
            if (val.isBlank() && candidate != null) {
                if ("full_name".equals(normKey)) val = Optional.ofNullable(candidate.getFullName()).orElse("");
                else if ("personal_email".equals(normKey)) val = Optional.ofNullable(candidate.getEmail()).orElse("");
                else if ("contact_number".equals(normKey)) val = Optional.ofNullable(candidate.getPhone()).orElse("");
            }
            return FormFieldResponseDto.builder()
                    .fieldId(f.getId())
                    .sectionName(f.getSectionName())
                    .fieldKey(f.getFieldKey())
                    .fieldLabel(f.getFieldLabel())
                    .fieldType(f.getFieldType())
                    .options(deserializeOptions(f.getOptionsJson()))
                    .placeholder(f.getPlaceholder())
                    .mandatory(f.isMandatory())
                    .stageId(f.getStage() != null ? f.getStage().getId() : null)
                    .stageCode(f.getStageCode())
                    .value(val)
                    .updatedAt(resp != null ? resp.getUpdatedAt() : null)
                    .build();
        }).toList();
    }

    @Transactional
    public List<FormFieldResponseDto> saveFormResponses(UUID onboardingId, SaveFormResponsesRequest request, UserPrincipal actor) {
        OnboardingRecord rec = recordRepository.findById(onboardingId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        boolean isOwner = (rec.getCandidateUser() != null && rec.getCandidateUser().getId().equals(actor.getId()))
                || (rec.getEmployeeUser() != null && rec.getEmployeeUser().getId().equals(actor.getId()));
        boolean isCompanyHr = actor.getActiveCompanyId() != null
                && actor.getActiveCompanyId().equals(rec.getCompany().getId())
                && actor.getAuthorities().stream().anyMatch(a ->
                        "onboarding.hires.edit".equals(a.getAuthority())
                                || "ROLE_COMPANY_ADMIN".equals(a.getAuthority()));
        if (!isOwner && !isCompanyHr) {
            throw ApiException.forbidden("Not authorized to update onboarding form responses");
        }

        User user = userRepository.findById(actor.getId()).orElse(null);
        Map<String, OnboardingFormField> fieldMap = formFieldRepository
                .findAllByCompanyIdOrderBySortOrderAscCreatedAtAsc(rec.getCompany().getId())
                .stream().collect(Collectors.toMap(OnboardingFormField::getFieldKey, f -> f, (a, b) -> a));

        if (request.getResponses() != null) {
            for (SaveFormResponsesRequest.FieldValueItem item : request.getResponses()) {
                OnboardingFormResponse resp = formResponseRepository
                        .findByOnboardingIdAndFieldKey(onboardingId, item.getFieldKey())
                        .orElseGet(() -> OnboardingFormResponse.builder()
                                .company(rec.getCompany())
                                .onboarding(rec)
                                .fieldKey(item.getFieldKey())
                                .field(fieldMap.get(item.getFieldKey()))
                                .build());
                resp.setFieldValue(item.getValue());
                resp.setSubmittedBy(user);
                formResponseRepository.save(resp);
            }
        }
        return getFormResponsesForOnboarding(onboardingId, actor);
    }

    // =========================================================================
    // Centralized Onboarding Dashboard (6 KPIs + Organized List)
    // =========================================================================

    @Transactional
    public CentralizedOnboardingSummary getCentralizedDashboard(
            String search,
            UUID departmentId,
            String designation,
            UUID stageId,
            String status,
            String pendingAction,
            LocalDate fromDate,
            LocalDate toDate,
            String sortBy,
            String sortDir
    ) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultWorkflowConfigured(company);

        List<OnboardingStage> stages = stageRepository.findAllByCompanyIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        List<OnboardingRecord> allRecords = recordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<OnboardingTask> allTasks = taskRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<OnboardingDocumentRepository.StatusSummaryView> allDocs = documentRepository.findAllStatusSummariesByCompanyId(companyId);
        List<AgreementSignature> allAgreements = agreementSignatureRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<ITProvisioning> allIt = itProvisioningRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<AssetAllocationReference> allAssets = assetAllocationRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<PayrollOnboardingDetails> allPayrolls = payrollRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        List<OrientationSession> allOrientations = orientationSessionRepository.findAllByCompanyIdOrderByScheduledAtAscCreatedAtDesc(companyId);
        List<TrainingAssignment> allTrainings = trainingAssignmentRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId);
        OnboardingSettings settings = settingsRepository.findByCompanyId(companyId).orElse(null);

        Map<UUID, List<OnboardingTask>> tasksByOnb = allTasks.stream().collect(Collectors.groupingBy(t -> t.getOnboarding().getId()));
        Map<UUID, List<OnboardingDocumentRepository.StatusSummaryView>> docsByOnb = allDocs.stream()
                .collect(Collectors.groupingBy(OnboardingDocumentRepository.StatusSummaryView::getOnboardingId));
        Map<UUID, List<AgreementSignature>> agreementsByOnb = allAgreements.stream().collect(Collectors.groupingBy(a -> a.getOnboarding().getId()));
        Map<UUID, ITProvisioning> itByOnb = allIt.stream().collect(Collectors.toMap(i -> i.getOnboarding().getId(), i -> i, (a, b) -> a));
        Map<UUID, List<AssetAllocationReference>> assetsByOnb = allAssets.stream().collect(Collectors.groupingBy(a -> a.getOnboarding().getId()));
        Map<UUID, PayrollOnboardingDetails> payrollByOnb = allPayrolls.stream().collect(Collectors.toMap(p -> p.getOnboarding().getId(), p -> p, (a, b) -> a));
        Map<UUID, List<OrientationSession>> orientationsByOnb = allOrientations.stream().collect(Collectors.groupingBy(o -> o.getOnboarding().getId()));
        Map<UUID, List<TrainingAssignment>> trainingsByOnb = allTrainings.stream().collect(Collectors.groupingBy(t -> t.getOnboarding().getId()));

        long notStarted = 0, inProgress = 0, pendingEmp = 0, pendingHr = 0, completed = 0;
        List<CentralizedOnboardingRow> rows = new ArrayList<>();

        for (OnboardingRecord rec : allRecords) {
            List<OnboardingTask> tasks = tasksByOnb.getOrDefault(rec.getId(), List.of());
            List<OnboardingDocumentRepository.StatusSummaryView> docs = docsByOnb.getOrDefault(rec.getId(), List.of());

            OnboardingProgressCalculator.ProgressSummary progress = onboardingProgressCalculator.calculate(
                    rec,
                    tasks,
                    docs,
                    agreementsByOnb.getOrDefault(rec.getId(), List.of()),
                    itByOnb.get(rec.getId()),
                    assetsByOnb.getOrDefault(rec.getId(), List.of()),
                    payrollByOnb.get(rec.getId()),
                    orientationsByOnb.getOrDefault(rec.getId(), List.of()),
                    trainingsByOnb.getOrDefault(rec.getId(), List.of()),
                    settings
            );

            long completedCount = tasks.stream().filter(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED).count();
            long pendingCount = tasks.size() - completedCount;
            int pct = progress.getCompletionPercentage();

            boolean hasEmpPending = rec.getStatus() != OnboardingStatus.COMPLETED && rec.getStatus() != OnboardingStatus.CANCELLED && (
                    tasks.stream().anyMatch(t -> t.getStatus() != OnboardingTaskStatus.COMPLETED && "EMPLOYEE".equalsIgnoreCase(t.getAssignedToType()))
                    || docs.stream().anyMatch(d -> d.getStatus() == OnboardingDocumentStatus.PENDING_UPLOAD || d.getStatus() == OnboardingDocumentStatus.REJECTED)
            );
            boolean hasHrPending = rec.getStatus() != OnboardingStatus.COMPLETED && rec.getStatus() != OnboardingStatus.CANCELLED && (
                    tasks.stream().anyMatch(t -> t.getStatus() != OnboardingTaskStatus.COMPLETED && ("HR".equalsIgnoreCase(t.getAssignedToType()) || "IT_ADMIN".equalsIgnoreCase(t.getAssignedToType())))
                    || docs.stream().anyMatch(d -> d.getStatus() == OnboardingDocumentStatus.UPLOADED)
            );
            boolean hasMgrPending = rec.getStatus() != OnboardingStatus.COMPLETED && rec.getStatus() != OnboardingStatus.CANCELLED &&
                    tasks.stream().anyMatch(t -> t.getStatus() != OnboardingTaskStatus.COMPLETED && "REPORTING_MANAGER".equalsIgnoreCase(t.getAssignedToType()));

            if (rec.getStatus() == OnboardingStatus.NOT_STARTED) notStarted++;
            else if (rec.getStatus() == OnboardingStatus.COMPLETED) completed++;
            else if (rec.getStatus() != OnboardingStatus.CANCELLED && rec.getStatus() != OnboardingStatus.ON_HOLD) inProgress++;
            if (hasEmpPending || rec.getStatus() == OnboardingStatus.PENDING_EMPLOYEE) pendingEmp++;
            if (hasHrPending || rec.getStatus() == OnboardingStatus.PENDING_HR) pendingHr++;

            OnboardingStage currentStage = resolveCurrentStage(rec, tasks, stages);
            String responsible = rec.getStatus() == OnboardingStatus.COMPLETED ? "Completed"
                    : hasEmpPending ? "Employee"
                    : hasHrPending ? "HR"
                    : hasMgrPending ? "Manager"
                    : "HR";

            // Apply filters
            if (search != null && !search.isBlank()) {
                String q = search.trim().toLowerCase(Locale.ROOT);
                String empIdStr = rec.getEmployeeIdCode() != null ? rec.getEmployeeIdCode().toLowerCase(Locale.ROOT) : "";
                String emailStr = rec.getEmployeeUser() != null ? rec.getEmployeeUser().getEmail().toLowerCase(Locale.ROOT) : rec.getCandidateUser().getEmail().toLowerCase(Locale.ROOT);
                if (!rec.getCandidateUser().getFullName().toLowerCase(Locale.ROOT).contains(q)
                        && !emailStr.contains(q) && !empIdStr.contains(q)) {
                    continue;
                }
            }
            if (departmentId != null && (rec.getDepartment() == null || !rec.getDepartment().getId().equals(departmentId))) continue;
            if (designation != null && !designation.isBlank() && !rec.getPositionTitle().toLowerCase(Locale.ROOT).contains(designation.trim().toLowerCase(Locale.ROOT))) continue;
            if (stageId != null && (currentStage == null || !currentStage.getId().equals(stageId))) continue;
            if (status != null && !status.isBlank() && !rec.getStatus().name().equalsIgnoreCase(status)) continue;
            if (fromDate != null && rec.getStartDate().isBefore(fromDate)) continue;
            if (toDate != null && rec.getStartDate().isAfter(toDate)) continue;
            if ("EMPLOYEE".equalsIgnoreCase(pendingAction) && !hasEmpPending) continue;
            if ("HR".equalsIgnoreCase(pendingAction) && !hasHrPending) continue;
            if ("MANAGER".equalsIgnoreCase(pendingAction) && !hasMgrPending) continue;

            rows.add(CentralizedOnboardingRow.builder()
                    .onboardingId(rec.getId())
                    .fullName(rec.getCandidateUser().getFullName())
                    .email(rec.getEmployeeUser() != null ? rec.getEmployeeUser().getEmail() : rec.getCandidateUser().getEmail())
                    .employeeId(rec.getEmployeeIdCode() != null ? rec.getEmployeeIdCode()
                            : (rec.getActivatedMembership() != null ? rec.getActivatedMembership().getEmployeeId() : null))
                    .designation(rec.getPositionTitle())
                    .departmentId(rec.getDepartment() != null ? rec.getDepartment().getId() : null)
                    .departmentName(rec.getDepartment() != null ? rec.getDepartment().getName() : null)
                    .joiningDate(rec.getStartDate())
                    .currentStageId(currentStage != null ? currentStage.getId() : null)
                    .currentStageName(currentStage != null ? currentStage.getName() : rec.getLifecycleStage().name())
                    .currentStageCode(currentStage != null ? currentStage.getCode() : rec.getLifecycleStage().name())
                    .completionPercentage(pct)
                    .pendingTasksCount(pendingCount)
                    .completedTasksCount(completedCount)
                    .completedRequirementsCount(progress.getCompletedRequirements())
                    .totalRequirementsCount(progress.getTotalRequirements())
                    .pendingRequirements(progress.getPendingRequirements())
                    .responsiblePerson(responsible)
                    .status(rec.getStatus().name())
                    .activationStatus(rec.getActivationStatus().name())
                    .reportingManagerId(rec.getReportingManager() != null ? rec.getReportingManager().getId() : null)
                    .reportingManagerName(rec.getReportingManager() != null ? rec.getReportingManager().getFullName() : null)
                    .recruitmentStatus(rec.getRecruitmentStatus())
                    .accountStatus(rec.getAccountStatus())
                    .employmentStatus(rec.getEmploymentStatus())
                    .probationStatus(rec.getProbationStatus())
                    .readyToStart(rec.isReadyToStart())
                    .templateId(rec.getTemplate() != null ? rec.getTemplate().getId() : null)
                    .templateName(rec.getTemplate() != null ? rec.getTemplate().getName() : "Default")
                    .build());
        }

        Comparator<CentralizedOnboardingRow> comp = switch (sortBy != null ? sortBy : "joiningDate") {
            case "fullName" -> Comparator.comparing(CentralizedOnboardingRow::getFullName, String.CASE_INSENSITIVE_ORDER);
            case "completionPercentage" -> Comparator.comparingInt(CentralizedOnboardingRow::getCompletionPercentage);
            case "departmentName" -> Comparator.comparing(r -> r.getDepartmentName() != null ? r.getDepartmentName() : "", String.CASE_INSENSITIVE_ORDER);
            case "designation" -> Comparator.comparing(CentralizedOnboardingRow::getDesignation, String.CASE_INSENSITIVE_ORDER);
            default -> Comparator.comparing(CentralizedOnboardingRow::getJoiningDate);
        };
        if ("desc".equalsIgnoreCase(sortDir)) comp = comp.reversed();
        rows.sort(comp);

        return CentralizedOnboardingSummary.builder()
                .totalOnboarding(allRecords.size())
                .notStarted(notStarted)
                .inProgress(inProgress)
                .pendingEmployeeAction(pendingEmp)
                .pendingHrAction(pendingHr)
                .completed(completed)
                .records(rows)
                .build();
    }

    private OnboardingStage resolveCurrentStage(OnboardingRecord rec, List<OnboardingTask> tasks, List<OnboardingStage> stages) {
        if (stages.isEmpty()) return rec.getCurrentStage();
        for (OnboardingStage s : stages) {
            boolean hasIncompleteInStage = tasks.stream().anyMatch(t ->
                    t.getStatus() != OnboardingTaskStatus.COMPLETED &&
                            ((t.getConfigurableStage() != null && t.getConfigurableStage().getId().equals(s.getId()))
                                    || (t.getStageCode() != null && t.getStageCode().equalsIgnoreCase(s.getCode()))));
            if (hasIncompleteInStage) return s;
        }
        return rec.getCurrentStage() != null ? rec.getCurrentStage() : stages.get(stages.size() - 1);
    }

    private OnboardingStageDto toStageDto(OnboardingStage s, UUID companyId) {
        return OnboardingStageDto.builder()
                .id(s.getId())
                .code(s.getCode())
                .name(s.getName())
                .description(s.getDescription())
                .sortOrder(s.getSortOrder())
                .active(s.isActive())
                .taskCount(stageTaskRepository.countByStageIdAndCompanyId(s.getId(), companyId))
                .templateId(s.getTemplate() != null ? s.getTemplate().getId() : null)
                .build();
    }

    private StageTaskConfigDto toStageTaskDto(OnboardingStageTask t) {
        return StageTaskConfigDto.builder()
                .id(t.getId())
                .stageId(t.getStage().getId())
                .stageName(t.getStage().getName())
                .stageCode(t.getStage().getCode())
                .title(t.getTitle())
                .description(t.getDescription())
                .assignedToType(t.getAssignedToType())
                .assignedUserId(t.getAssignedUser() != null ? t.getAssignedUser().getId() : null)
                .assignedUserName(t.getAssignedUser() != null ? t.getAssignedUser().getFullName() : null)
                .dueDaysOffset(t.getDueDaysOffset())
                .mandatory(t.isMandatory())
                .requiresApproval(t.isRequiresApproval())
                .active(t.isActive())
                .sortOrder(t.getSortOrder())
                .templateId(t.getTemplate() != null ? t.getTemplate().getId() : null)
                .executionMode(t.getExecutionMode())
                .prerequisiteTaskId(t.getPrerequisiteTask() != null ? t.getPrerequisiteTask().getId() : null)
                .prerequisiteTaskTitle(t.getPrerequisiteTask() != null ? t.getPrerequisiteTask().getTitle() : null)
                .dueDateRule(t.getDueDateRule())
                .customDueDate(t.getCustomDueDate())
                .build();
    }

    private FormFieldConfigDto toFormFieldDto(OnboardingFormField f) {
        return FormFieldConfigDto.builder()
                .id(f.getId())
                .sectionName(f.getSectionName())
                .fieldKey(f.getFieldKey())
                .fieldLabel(f.getFieldLabel())
                .fieldType(f.getFieldType())
                .options(deserializeOptions(f.getOptionsJson()))
                .placeholder(f.getPlaceholder())
                .mandatory(f.isMandatory())
                .active(f.isActive())
                .stageId(f.getStage() != null ? f.getStage().getId() : null)
                .stageName(f.getStage() != null ? f.getStage().getName() : null)
                .stageCode(f.getStageCode())
                .sortOrder(f.getSortOrder())
                .templateId(f.getTemplate() != null ? f.getTemplate().getId() : null)
                .build();
    }

    // =========================================================================
    // Multiple Onboarding Templates (Full-Time, Intern, Contract, Remote, etc.)
    // =========================================================================

    @Transactional(readOnly = true)
    public List<OnboardingTemplateConfigDto> listTemplates() {
        UUID companyId = TenantContext.requireCompanyId();
        return templateRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(t -> toTemplateConfigDto(t, companyId))
                .toList();
    }

    @Transactional
    public OnboardingTemplateConfigDto createTemplate(OnboardingTemplateConfigRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> ApiException.notFound("Company not found"));
        ensureDefaultWorkflowConfigured(company);

        Department dept = req.getDepartmentId() != null
                ? departmentRepository.findByIdAndCompanyId(req.getDepartmentId(), companyId).orElse(null)
                : null;
        EmploymentType empType = null;
        if (req.getEmploymentType() != null && !req.getEmploymentType().isBlank()) {
            try {
                empType = EmploymentType.valueOf(req.getEmploymentType().trim().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException ignored) {
            }
        }
        User creator = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;
        OnboardingTemplate tpl = templateRepository.save(OnboardingTemplate.builder()
                .company(company)
                .name(req.getName().trim())
                .description(req.getDescription())
                .department(dept)
                .designation(req.getDesignation())
                .employmentType(empType)
                .defaultTemplate(Boolean.TRUE.equals(req.getDefaultTemplate()))
                .active(req.getActive() == null || req.getActive())
                .createdBy(creator)
                .build());

        List<OnboardingStage> stages = seedDefaultStagesAndTasksForScope(company, tpl);
        seedDefaultDocsForScope(company, tpl, stages);
        OnboardingStage pre = stages.get(0);
        OnboardingStage day1 = stages.size() > 1 ? stages.get(1) : pre;
        seedDefaultFormFields(company, tpl, pre, day1);

        if (actor != null) {
            auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_TEMPLATE_CREATED",
                    "ONBOARDING_TEMPLATE", tpl.getId().toString(), "Created template: " + tpl.getName(), null);
        }
        return toTemplateConfigDto(tpl, companyId);
    }

    @Transactional
    public OnboardingTemplateConfigDto updateTemplate(UUID templateId, OnboardingTemplateConfigRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTemplate tpl = templateRepository.findByIdAndCompanyId(templateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding template not found"));
        tpl.setName(req.getName().trim());
        if (req.getDescription() != null) tpl.setDescription(req.getDescription());
        if (req.getDesignation() != null) tpl.setDesignation(req.getDesignation());
        if (req.getDepartmentId() != null) {
            tpl.setDepartment(departmentRepository.findByIdAndCompanyId(req.getDepartmentId(), companyId).orElse(null));
        }
        if (req.getEmploymentType() != null && !req.getEmploymentType().isBlank()) {
            try {
                tpl.setEmploymentType(EmploymentType.valueOf(req.getEmploymentType().trim().toUpperCase(Locale.ROOT)));
            } catch (IllegalArgumentException ignored) {
            }
        }
        if (req.getDefaultTemplate() != null) tpl.setDefaultTemplate(req.getDefaultTemplate());
        if (req.getActive() != null) tpl.setActive(req.getActive());
        OnboardingTemplate saved = templateRepository.save(tpl);
        return toTemplateConfigDto(saved, companyId);
    }

    @Transactional
    public void deleteTemplate(UUID templateId, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTemplate tpl = templateRepository.findByIdAndCompanyId(templateId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding template not found"));
        boolean inUse = recordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .anyMatch(r -> r.getTemplate() != null && r.getTemplate().getId().equals(templateId));
        if (inUse) {
            tpl.setActive(false);
            templateRepository.save(tpl);
            return;
        }
        templateRepository.delete(tpl);
    }

    private OnboardingTemplateConfigDto toTemplateConfigDto(OnboardingTemplate t, UUID companyId) {
        long stageCount = stageRepository.findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(companyId, t.getId()).size();
        long taskCount = stageTaskRepository.findAllByCompanyIdAndTemplateIdOrderBySortOrderAscCreatedAtAsc(companyId, t.getId()).size();
        return OnboardingTemplateConfigDto.builder()
                .id(t.getId())
                .name(t.getName())
                .description(t.getDescription())
                .employmentType(t.getEmploymentType() != null ? t.getEmploymentType().name() : null)
                .departmentId(t.getDepartment() != null ? t.getDepartment().getId() : null)
                .departmentName(t.getDepartment() != null ? t.getDepartment().getName() : null)
                .designation(t.getDesignation())
                .defaultTemplate(t.isDefaultTemplate())
                .active(t.isActive())
                .stageCount(stageCount)
                .taskCount(taskCount)
                .build();
    }

    // =========================================================================
    // Due Date Calculation & Smart Notifications (Avoid Excessive Alerts)
    // =========================================================================

    public LocalDate computeDueDate(LocalDate joiningDate, String dueDateRule, int offsetDays, LocalDate customDueDate) {
        LocalDate base = joiningDate != null ? joiningDate : LocalDate.now();
        String rule = dueDateRule != null ? dueDateRule.trim().toUpperCase(Locale.ROOT) : "ON_JOINING";
        return switch (rule) {
            case "BEFORE_JOINING" -> base.minusDays(Math.abs(offsetDays));
            case "AFTER_JOINING" -> base.plusDays(Math.abs(offsetDays));
            case "CUSTOM" -> customDueDate != null ? customDueDate : base.plusDays(offsetDays);
            default -> offsetDays < 0 ? base.minusDays(Math.abs(offsetDays))
                    : offsetDays > 0 ? base.plusDays(offsetDays) : base;
        };
    }

    @Transactional
    public void notifyTaskAssigned(OnboardingTask task) {
        if (task == null || task.getOnboarding() == null) return;
        User recipient = resolveTaskRecipient(task);
        if (recipient == null) return;
        notificationRepository.save(OnboardingNotification.builder()
                .company(task.getCompany())
                .onboarding(task.getOnboarding())
                .recipientUser(recipient)
                .title("Onboarding Task Assigned: " + task.getTitle())
                .message("You have been assigned \"" + task.getTitle() + "\""
                        + (task.getDueDate() != null ? " (Due: " + task.getDueDate() + ")" : "") + ".")
                .notificationType("TASK_ASSIGNED")
                .build());
    }

    @Scheduled(cron = "0 0 9 * * *")
    public void scheduledDueDateReminders() {
        TransactionTemplate txTemplate = new TransactionTemplate(transactionManager);
        txTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        int page = 0;
        Page<Company> batch;
        do {
            batch = companyRepository.findAll(PageRequest.of(page, 50));
            for (Company company : batch.getContent()) {
                try {
                    txTemplate.executeWithoutResult(status -> runDueDateRemindersInternal(company.getId()));
                } catch (Exception ex) {
                    log.error("Failed onboarding due-date reminder run for company {}: {}", company.getId(), ex.getMessage());
                }
            }
            page++;
        } while (batch.hasNext());
    }

    @Transactional
    public ReminderRunResult runDueDateRemindersForCurrentCompany() {
        UUID companyId = TenantContext.requireCompanyId();
        return runDueDateRemindersInternal(companyId);
    }

    private ReminderRunResult runDueDateRemindersInternal(UUID companyIdOrNull) {
        LocalDate today = LocalDate.now();
        LocalDate soonThreshold = today.plusDays(2);
        List<OnboardingTask> openTasks = companyIdOrNull != null
                ? taskRepository.findAllByCompanyIdAndStatusNotAndDueDateIsNotNull(companyIdOrNull, OnboardingTaskStatus.COMPLETED)
                : taskRepository.findAllByStatusNotAndDueDateIsNotNull(OnboardingTaskStatus.COMPLETED);

        int approachingSent = 0;
        int overdueSent = 0;
        for (OnboardingTask task : openTasks) {
            if (task.getOnboarding() == null
                    || task.getOnboarding().getStatus() == OnboardingStatus.COMPLETED
                    || task.getOnboarding().getStatus() == OnboardingStatus.CANCELLED
                    || task.getOnboarding().getStatus() == OnboardingStatus.ON_HOLD) {
                continue;
            }
            User recipient = resolveTaskRecipient(task);
            if (recipient == null) continue;

            if (task.getDueDate().isBefore(today) && task.getReminderSentAt() == null) {
                notificationRepository.save(OnboardingNotification.builder()
                        .company(task.getCompany())
                        .onboarding(task.getOnboarding())
                        .recipientUser(recipient)
                        .title("Overdue Onboarding Task: " + task.getTitle())
                        .message("Task \"" + task.getTitle() + "\" was due on " + task.getDueDate() + " and requires attention.")
                        .notificationType("TASK_OVERDUE")
                        .build());
                task.setReminderSentAt(Instant.now());
                taskRepository.save(task);
                overdueSent++;
            } else if (!task.getDueDate().isBefore(today) && !task.getDueDate().isAfter(soonThreshold)
                    && task.getApproachingReminderSentAt() == null) {
                notificationRepository.save(OnboardingNotification.builder()
                        .company(task.getCompany())
                        .onboarding(task.getOnboarding())
                        .recipientUser(recipient)
                        .title("Upcoming Onboarding Task Due: " + task.getTitle())
                        .message("Task \"" + task.getTitle() + "\" is due on " + task.getDueDate() + ".")
                        .notificationType("TASK_DUE_SOON")
                        .build());
                task.setApproachingReminderSentAt(Instant.now());
                taskRepository.save(task);
                approachingSent++;
            }
        }
        return ReminderRunResult.builder().approachingSent(approachingSent).overdueSent(overdueSent).build();
    }

    private User resolveTaskRecipient(OnboardingTask task) {
        if (task.getAssignedToUser() != null) return task.getAssignedToUser();
        OnboardingRecord rec = task.getOnboarding();
        if (rec == null) return null;
        String type = task.getAssignedToType() != null ? task.getAssignedToType().toUpperCase(Locale.ROOT) : "HR";
        return switch (type) {
            case "EMPLOYEE" -> rec.getEmployeeUser() != null ? rec.getEmployeeUser() : rec.getCandidateUser();
            case "REPORTING_MANAGER" -> rec.getReportingManager();
            default -> rec.getCoordinatorUser();
        };
    }

    // =========================================================================
    // Automatic Stage Progression, Reopening, Readiness & Separate Statuses
    // =========================================================================

    @Transactional
    public void evaluateStageProgression(OnboardingRecord rec) {
        if (rec == null) return;
        UUID companyId = rec.getCompany().getId();
        UUID templateId = rec.getTemplate() != null ? rec.getTemplate().getId() : null;
        List<OnboardingStage> stages = templateId != null
                ? stageRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, templateId)
                : stageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        if (stages.isEmpty() && templateId != null) {
            stages = stageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        }
        if (stages.isEmpty()) return;

        List<OnboardingTask> tasks = taskRepository.findAllByOnboardingIdOrderByCreatedAtAsc(rec.getId());
        List<OnboardingDocument> docs = documentRepository.findAllByOnboardingIdOrderByCreatedAtAsc(rec.getId());
        List<OnboardingDocumentConfig> docConfigs = templateId != null
                ? documentConfigRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId, templateId)
                : documentConfigRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId);
        if (docConfigs.isEmpty() && templateId != null) {
            docConfigs = documentConfigRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderByCategoryAscDocumentNameAsc(companyId);
        }

        OnboardingStage nextCurrent = null;
        boolean previousCompleted = true;

        for (int i = 0; i < stages.size(); i++) {
            OnboardingStage stage = stages.get(i);
            boolean isFirstStage = (i == 0);
            OnboardingStageProgress sp = stageProgressRepository.findByOnboardingIdAndStageId(rec.getId(), stage.getId())
                    .orElseGet(() -> OnboardingStageProgress.builder()
                            .company(rec.getCompany()).onboarding(rec).stage(stage).status("PENDING").build());

            List<OnboardingTask> stageTasks = tasks.stream()
                    .filter(t -> taskBelongsToStage(t, stage, isFirstStage))
                    .toList();

            List<OnboardingDocument> mandatoryStageDocs = docs.stream()
                    .filter(d -> docBelongsToStage(d, stage, isFirstStage) && isMandatoryDoc(d))
                    .toList();

            boolean allMandatoryTasksDone = stageTasks.stream()
                    .filter(OnboardingTask::isMandatory)
                    .allMatch(this::isTaskFullySatisfied);

            boolean allMandatoryDocsApproved = mandatoryStageDocs.stream()
                    .allMatch(d -> d.getStatus() == OnboardingDocumentStatus.APPROVED);

            boolean anyRejectedDocInStage = docs.stream()
                    .anyMatch(d -> d.getStatus() == OnboardingDocumentStatus.REJECTED && docBelongsToStage(d, stage, isFirstStage));

            boolean anyProgress = stageTasks.stream().anyMatch(t -> t.getStatus() != OnboardingTaskStatus.PENDING)
                    || docs.stream().anyMatch(d -> docBelongsToStage(d, stage, isFirstStage)
                            && d.getStatus() != OnboardingDocumentStatus.PENDING_UPLOAD);

            boolean stageCanComplete = previousCompleted && allMandatoryTasksDone && allMandatoryDocsApproved && !anyRejectedDocInStage;

            if (stageCanComplete && (!stageTasks.isEmpty() || !mandatoryStageDocs.isEmpty() || previousCompleted)) {
                if (!"COMPLETED".equals(sp.getStatus())) {
                    if (sp.getStartedAt() == null) sp.setStartedAt(Instant.now());
                    sp.setStatus("COMPLETED");
                    sp.setCompletedAt(Instant.now());
                    stageProgressRepository.save(sp);
                    activityLogRepository.save(OnboardingActivityLog.builder()
                            .company(rec.getCompany())
                            .onboarding(rec)
                            .action("STAGE_COMPLETED")
                            .entityType("ONBOARDING_STAGE_PROGRESS")
                            .entityId(sp.getId().toString())
                            .details("Stage \"" + stage.getName() + "\" automatically completed.")
                            .build());
                }
            } else {
                if (!"REOPENED".equals(sp.getStatus())) {
                    sp.setStatus(anyProgress || previousCompleted ? "IN_PROGRESS" : "PENDING");
                    if ("IN_PROGRESS".equals(sp.getStatus()) && sp.getStartedAt() == null) {
                        sp.setStartedAt(Instant.now());
                    }
                    sp.setCompletedAt(null);
                    stageProgressRepository.save(sp);
                }
                previousCompleted = false;
                if (nextCurrent == null) nextCurrent = stage;
            }
        }

        if (nextCurrent == null) {
            nextCurrent = stages.get(stages.size() - 1);
        }
        rec.setCurrentStage(nextCurrent);

        OnboardingProgressCalculator.ProgressSummary summary = onboardingProgressCalculator.calculate(rec);
        boolean newReady = summary.isPreJoiningReady();
        if (newReady != rec.isReadyToStart()) {
            rec.setReadyToStart(newReady);
            rec.setReadinessUpdatedAt(Instant.now());
        }

        // Phase 8: Automatic Onboarding Status calculation from ALL mandatory requirements
        if (rec.getStatus() != OnboardingStatus.ON_HOLD && rec.getStatus() != OnboardingStatus.CANCELLED) {
            List<OnboardingTask> mandatoryTasks = tasks.stream().filter(OnboardingTask::isMandatory).toList();
            if (summary.isAllMandatoryCompleted()) {
                rec.setStatus(OnboardingStatus.COMPLETED);
                if (rec.getCompletedAt() == null) rec.setCompletedAt(Instant.now());
            } else {
                rec.setCompletedAt(null);
                if (summary.isPendingApprovalOnly()) {
                    boolean mgrPending = mandatoryTasks.stream().anyMatch(t -> !isTaskFullySatisfied(t) && "REPORTING_MANAGER".equalsIgnoreCase(t.getAssignedToType()));
                    boolean hrPending = mandatoryTasks.stream().anyMatch(t -> !isTaskFullySatisfied(t) && ("HR".equalsIgnoreCase(t.getAssignedToType()) || "IT_ADMIN".equalsIgnoreCase(t.getAssignedToType())));
                    rec.setStatus(mgrPending && !hrPending ? OnboardingStatus.PENDING_MANAGER : OnboardingStatus.PENDING_HR);
                } else if (summary.isAnyActivityStarted()) {
                    rec.setStatus(OnboardingStatus.IN_PROGRESS);
                } else {
                    rec.setStatus(OnboardingStatus.NOT_STARTED);
                }
            }
        }
        recordRepository.save(rec);
    }

    private boolean taskBelongsToStage(OnboardingTask t, OnboardingStage stage, boolean isFirstStage) {
        if (t.getConfigurableStage() != null) return t.getConfigurableStage().getId().equals(stage.getId());
        if (t.getStageCode() != null) return t.getStageCode().equalsIgnoreCase(stage.getCode());
        if (t.getStage() != null) {
            String code = stage.getCode() != null ? stage.getCode().toUpperCase(Locale.ROOT) : "";
            return switch (t.getStage()) {
                case DEPARTMENTAL_TASKS, JOINING_CONFIRMED -> code.contains("JOINING_SETUP") || code.contains("HR") || code.contains("FIRST_DAY");
                case ORIENTATION, ACTIVATED -> code.contains("POST_JOINING") || code.contains("COMPLETION") || code.contains("FINAL") || code.contains("MANAGER");
                default -> isFirstStage;
            };
        }
        return isFirstStage;
    }

    private boolean docBelongsToStage(OnboardingDocumentRepository.StatusSummaryView d, OnboardingStage stage, boolean isFirstStage) {
        if (d.getStageId() != null) return d.getStageId().equals(stage.getId());
        if (d.getStageCode() != null) return d.getStageCode().equalsIgnoreCase(stage.getCode());
        return isFirstStage;
    }

    private boolean docBelongsToStage(OnboardingDocument d, OnboardingStage stage, boolean isFirstStage) {
        if (d.getStage() != null) return d.getStage().getId().equals(stage.getId());
        if (d.getStageCode() != null) return d.getStageCode().equalsIgnoreCase(stage.getCode());
        return isFirstStage;
    }

    private boolean isMandatoryDoc(OnboardingDocument d) {
        return d.getConfig() == null || d.getConfig().isMandatory();
    }

    private boolean isTaskFullySatisfied(OnboardingTask t) {
        if (t.getStatus() != OnboardingTaskStatus.COMPLETED) return false;
        if (t.isApprovalRequired() && t.getApprovedAt() == null) return false;
        if (t.isRequiresManagerApproval() && !Boolean.TRUE.equals(t.getManagerApproved())) return false;
        return true;
    }

    @Transactional
    public List<StageProgressDto> getStageProgress(UUID onboardingId) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord rec = recordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        evaluateStageProgression(rec);
        return buildStageProgressDtos(rec);
    }

    public List<StageProgressDto> buildStageProgressDtos(OnboardingRecord rec) {
        UUID companyId = rec.getCompany().getId();
        UUID templateId = rec.getTemplate() != null ? rec.getTemplate().getId() : null;
        List<OnboardingStage> stages = templateId != null
                ? stageRepository.findAllByCompanyIdAndTemplateIdAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId, templateId)
                : stageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        if (stages.isEmpty() && templateId != null) {
            stages = stageRepository.findAllByCompanyIdAndTemplateIsNullAndActiveTrueOrderBySortOrderAscCreatedAtAsc(companyId);
        }
        List<OnboardingTask> tasks = taskRepository.findAllByOnboardingIdOrderByCreatedAtAsc(rec.getId());
        List<OnboardingDocumentRepository.StatusSummaryView> docs = documentRepository.findAllStatusSummariesByOnboardingId(rec.getId());
        Map<UUID, OnboardingStageProgress> progressByStage = stageProgressRepository
                .findAllByOnboardingIdOrderByStageSortOrderAsc(rec.getId()).stream()
                .collect(Collectors.toMap(sp -> sp.getStage().getId(), sp -> sp, (a, b) -> a));

        return buildStageProgressDtos(stages, tasks, docs, progressByStage);
    }

    public List<StageProgressDto> buildStageProgressDtos(
            List<OnboardingStage> stages,
            List<OnboardingTask> tasks,
            List<OnboardingDocumentRepository.StatusSummaryView> docs,
            Map<UUID, OnboardingStageProgress> progressByStage
    ) {
        List<StageProgressDto> out = new ArrayList<>();
        for (int i = 0; i < stages.size(); i++) {
            OnboardingStage stage = stages.get(i);
            boolean isFirstStage = (i == 0);
            OnboardingStageProgress sp = progressByStage.get(stage.getId());
            List<OnboardingTask> stageTasks = tasks.stream()
                    .filter(t -> taskBelongsToStage(t, stage, isFirstStage))
                    .toList();
            long completedTasks = stageTasks.stream().filter(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED).count();
            long mandatoryPending = stageTasks.stream().filter(t -> t.isMandatory() && !isTaskFullySatisfied(t)).count();
            long pendingDocs = docs.stream()
                    .filter(d -> docBelongsToStage(d, stage, isFirstStage) && d.isMandatory())
                    .filter(d -> d.getStatus() != OnboardingDocumentStatus.APPROVED)
                    .count();
            out.add(StageProgressDto.builder()
                    .stageId(stage.getId())
                    .stageCode(stage.getCode())
                    .stageName(stage.getName())
                    .sortOrder(stage.getSortOrder())
                    .status(sp != null ? sp.getStatus() : "PENDING")
                    .startedAt(sp != null ? sp.getStartedAt() : null)
                    .completedAt(sp != null ? sp.getCompletedAt() : null)
                    .reopenedAt(sp != null ? sp.getReopenedAt() : null)
                    .reopenedByName(sp != null && sp.getReopenedBy() != null ? sp.getReopenedBy().getFullName() : null)
                    .reopenReason(sp != null ? sp.getReopenReason() : null)
                    .totalTasks(stageTasks.size())
                    .completedTasks(completedTasks)
                    .mandatoryPendingTasks(mandatoryPending)
                    .pendingMandatoryDocs(pendingDocs)
                    .build());
        }
        return out;
    }

    @Transactional
    public List<StageProgressDto> reopenStage(UUID onboardingId, UUID stageId, ReopenStageRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord rec = recordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        OnboardingStage stage = stageRepository.findByIdAndCompanyId(stageId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding stage not found"));
        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;

        OnboardingStageProgress sp = stageProgressRepository.findByOnboardingIdAndStageId(onboardingId, stageId)
                .orElseGet(() -> OnboardingStageProgress.builder()
                        .company(rec.getCompany()).onboarding(rec).stage(stage).build());
        sp.setStatus("REOPENED");
        sp.setCompletedAt(null);
        sp.setReopenedAt(Instant.now());
        sp.setReopenedBy(actorUser);
        sp.setReopenReason(req.getReason().trim());
        stageProgressRepository.save(sp);

        rec.setCurrentStage(stage);
        if (rec.getStatus() == OnboardingStatus.COMPLETED) {
            rec.setStatus(OnboardingStatus.IN_PROGRESS);
            rec.setCompletedAt(null);
        }
        recordRepository.save(rec);

        activityLogRepository.save(OnboardingActivityLog.builder()
                .company(rec.getCompany())
                .onboarding(rec)
                .actorUserId(actor != null ? actor.getId() : null)
                .actorEmail(actor != null ? actor.getEmail() : null)
                .action("STAGE_REOPENED")
                .entityType("ONBOARDING_STAGE_PROGRESS")
                .entityId(sp.getId().toString())
                .details("Reopened stage \"" + stage.getName() + "\". Reason: " + req.getReason().trim())
                .build());
        if (actor != null) {
            auditService.log(companyId, actor.getId(), actor.getEmail(), "ONBOARDING_STAGE_REOPENED",
                    "ONBOARDING_STAGE_PROGRESS", sp.getId().toString(),
                    "Reopened stage " + stage.getName() + ": " + req.getReason().trim(), null);
        }
        return buildStageProgressDtos(rec);
    }

    @Transactional
    public void updateBusinessStatuses(UUID onboardingId, UpdateBusinessStatusesRequest req, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord rec = recordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));
        User actorUser = actor != null ? userRepository.findById(actor.getId()).orElse(null) : null;

        if (req.getRecruitmentStatus() != null && !req.getRecruitmentStatus().isBlank()) {
            rec.setRecruitmentStatus(req.getRecruitmentStatus().trim().toUpperCase(Locale.ROOT));
        }
        if (req.getAccountStatus() != null && !req.getAccountStatus().isBlank()) {
            rec.setAccountStatus(req.getAccountStatus().trim().toUpperCase(Locale.ROOT));
        }
        if (req.getOnboardingStatus() != null && !req.getOnboardingStatus().isBlank()) {
            OnboardingStatus st = OnboardingStatus.valueOf(req.getOnboardingStatus().trim().toUpperCase(Locale.ROOT));
            rec.setStatus(st);
            if (st == OnboardingStatus.COMPLETED && rec.getCompletedAt() == null) {
                rec.setCompletedAt(Instant.now());
            }
        }
        if (req.getEmploymentStatus() != null && !req.getEmploymentStatus().isBlank()) {
            rec.setEmploymentStatus(req.getEmploymentStatus().trim().toUpperCase(Locale.ROOT));
        }
        if (req.getProbationStatus() != null && !req.getProbationStatus().isBlank()) {
            rec.setProbationStatus(req.getProbationStatus().trim().toUpperCase(Locale.ROOT));
        }
        if (req.getReadyToStart() != null) {
            rec.setReadyToStart(req.getReadyToStart());
            rec.setReadinessUpdatedAt(Instant.now());
        }
        if (req.getReadinessNotes() != null) {
            rec.setReadinessNotes(req.getReadinessNotes());
        }
        recordRepository.save(rec);

        activityLogRepository.save(OnboardingActivityLog.builder()
                .company(rec.getCompany())
                .onboarding(rec)
                .actorUserId(actor != null ? actor.getId() : null)
                .actorEmail(actor != null ? actor.getEmail() : null)
                .action("BUSINESS_STATUS_UPDATED")
                .entityType("ONBOARDING_RECORD")
                .entityId(rec.getId().toString())
                .details("Updated lifecycle statuses (Recruitment=" + rec.getRecruitmentStatus()
                        + ", Account=" + rec.getAccountStatus()
                        + ", Onboarding=" + rec.getStatus()
                        + ", Employment=" + rec.getEmploymentStatus()
                        + ", Probation=" + rec.getProbationStatus()
                        + ", ReadyToStart=" + rec.isReadyToStart() + ")")
                .build());
    }

    private String serializeOptions(List<String> options) {
        if (options == null || options.isEmpty()) return null;
        try {
            return OBJECT_MAPPER.writeValueAsString(options);
        } catch (Exception e) {
            return null;
        }
    }

    private List<String> deserializeOptions(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return OBJECT_MAPPER.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
