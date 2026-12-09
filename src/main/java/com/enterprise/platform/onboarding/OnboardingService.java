package com.enterprise.platform.onboarding;

import com.enterprise.platform.audit.AuditService;
import com.enterprise.platform.company.Company;
import com.enterprise.platform.exception.ApiException;
import com.enterprise.platform.onboarding.dto.OnboardingDtos.*;
import com.enterprise.platform.security.UserPrincipal;
import com.enterprise.platform.tenant.TenantContext;
import com.enterprise.platform.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OnboardingService {

    private final OnboardingRecordRepository onboardingRecordRepository;
    private final OnboardingTaskRepository onboardingTaskRepository;
    private final AuditService auditService;

    @Transactional
    public OnboardingRecord triggerOnboardingForAcceptedOffer(
            Company company,
            User candidateUser,
            UUID applicationId,
            UUID offerId,
            String positionTitle,
            LocalDate startDate
    ) {
        if (onboardingRecordRepository.findByOfferId(offerId).isPresent()) {
            return onboardingRecordRepository.findByOfferId(offerId).get();
        }

        OnboardingRecord record = onboardingRecordRepository.save(OnboardingRecord.builder()
                .company(company)
                .candidateUser(candidateUser)
                .applicationId(applicationId)
                .offerId(offerId)
                .positionTitle(positionTitle)
                .startDate(startDate)
                .status(OnboardingStatus.PENDING)
                .build());

        List<String> defaultTasks = List.of(
                "Complete identity and tax verification",
                "Sign employee handbook & NDA",
                "Provision corporate email & SSO access",
                "Assign workstation & hardware assets",
                "Schedule Day-1 orientation session"
        );

        for (int i = 0; i < defaultTasks.size(); i++) {
            onboardingTaskRepository.save(OnboardingTask.builder()
                    .onboarding(record)
                    .company(company)
                    .title(defaultTasks.get(i))
                    .description("Automated onboarding task triggered on offer acceptance")
                    .status(OnboardingTaskStatus.PENDING)
                    .dueDate(startDate.plusDays(i))
                    .build());
        }

        auditService.log(
                company.getId(),
                candidateUser.getId(),
                candidateUser.getEmail(),
                "ONBOARDING_TRIGGERED",
                "ONBOARDING",
                record.getId().toString(),
                "Triggered onboarding for " + positionTitle,
                null
        );

        return record;
    }

    @Transactional(readOnly = true)
    public List<OnboardingRecordResponse> listCompanyOnboardings() {
        UUID companyId = TenantContext.requireCompanyId();
        return onboardingRecordRepository.findAllByCompanyIdOrderByCreatedAtDesc(companyId).stream()
                .map(r -> toRecordResponse(r, onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(r.getId(), companyId)))
                .toList();
    }

    @Transactional
    public OnboardingTaskResponse addTask(UUID onboardingId, CreateOnboardingTaskRequest request, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingRecord record = onboardingRecordRepository.findByIdAndCompanyId(onboardingId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding record not found"));

        OnboardingTask task = onboardingTaskRepository.save(OnboardingTask.builder()
                .onboarding(record)
                .company(record.getCompany())
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .status(OnboardingTaskStatus.PENDING)
                .dueDate(request.getDueDate())
                .build());

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "ONBOARDING_TASK_ADDED",
                "ONBOARDING_TASK",
                task.getId().toString(),
                "Added onboarding task: " + task.getTitle(),
                null
        );

        return toTaskResponse(task);
    }

    @Transactional
    public OnboardingTaskResponse updateTaskStatus(UUID taskId, OnboardingTaskStatus status, UserPrincipal actor) {
        UUID companyId = TenantContext.requireCompanyId();
        OnboardingTask task = onboardingTaskRepository.findByIdAndCompanyId(taskId, companyId)
                .orElseThrow(() -> ApiException.notFound("Onboarding task not found"));

        task.setStatus(status);
        task.setCompletedAt(status == OnboardingTaskStatus.COMPLETED ? Instant.now() : null);
        OnboardingTask saved = onboardingTaskRepository.save(task);

        OnboardingRecord record = saved.getOnboarding();
        List<OnboardingTask> allTasks = onboardingTaskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(record.getId(), companyId);
        boolean allCompleted = allTasks.stream().allMatch(t -> t.getStatus() == OnboardingTaskStatus.COMPLETED);
        boolean anyStarted = allTasks.stream().anyMatch(t -> t.getStatus() != OnboardingTaskStatus.PENDING);

        if (allCompleted) {
            record.setStatus(OnboardingStatus.COMPLETED);
        } else if (anyStarted) {
            record.setStatus(OnboardingStatus.IN_PROGRESS);
        } else {
            record.setStatus(OnboardingStatus.PENDING);
        }
        onboardingRecordRepository.save(record);

        auditService.log(
                companyId,
                actor.getId(),
                actor.getEmail(),
                "ONBOARDING_TASK_UPDATED",
                "ONBOARDING_TASK",
                saved.getId().toString(),
                "Updated task status to " + status.name(),
                null
        );

        return toTaskResponse(saved);
    }

    private OnboardingRecordResponse toRecordResponse(OnboardingRecord r, List<OnboardingTask> tasks) {
        return OnboardingRecordResponse.builder()
                .id(r.getId())
                .candidateUserId(r.getCandidateUser().getId())
                .candidateName(r.getCandidateUser().getFullName())
                .candidateEmail(r.getCandidateUser().getEmail())
                .positionTitle(r.getPositionTitle())
                .startDate(r.getStartDate())
                .status(r.getStatus())
                .tasks(tasks.stream().map(this::toTaskResponse).toList())
                .createdAt(r.getCreatedAt())
                .build();
    }

    private OnboardingTaskResponse toTaskResponse(OnboardingTask t) {
        return OnboardingTaskResponse.builder()
                .id(t.getId())
                .title(t.getTitle())
                .description(t.getDescription())
                .status(t.getStatus())
                .dueDate(t.getDueDate())
                .completedAt(t.getCompletedAt())
                .build();
    }
}
