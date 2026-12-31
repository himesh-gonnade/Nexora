package com.enterprise.platform.onboarding;

import lombok.Builder;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@RequiredArgsConstructor
public class OnboardingProgressCalculator {

    private static final Set<String> IT_DONE_STATUSES = Set.of("ACTIVE", "PROVISIONED", "ISSUED", "COMPLETED");
    private static final Set<String> NA_STATUSES = Set.of("NOT_APPLICABLE", "NA");
    private static final Set<String> TRAINING_DONE_STATUSES = Set.of("COMPLETED", "VERIFIED", "APPROVED");

    private final OnboardingTaskRepository taskRepository;
    private final OnboardingDocumentRepository documentRepository;
    private final AgreementSignatureRepository agreementSignatureRepository;
    private final ITProvisioningRepository itProvisioningRepository;
    private final AssetAllocationReferenceRepository assetAllocationRepository;
    private final PayrollOnboardingDetailsRepository payrollRepository;
    private final OrientationSessionRepository orientationSessionRepository;
    private final TrainingAssignmentRepository trainingAssignmentRepository;
    private final OnboardingSettingsRepository settingsRepository;

    @Getter
    @Builder
    public static class ProgressSummary {
        private final int totalRequirements;
        private final int completedRequirements;
        private final int completionPercentage;
        private final boolean allMandatoryCompleted;
        private final boolean preJoiningReady;
        private final boolean pendingApprovalOnly;
        private final boolean anyActivityStarted;
        private final List<String> pendingRequirements;
    }

    public ProgressSummary calculate(OnboardingRecord record) {
        UUID onboardingId = record.getId();
        UUID companyId = record.getCompany().getId();

        List<OnboardingTask> tasks = taskRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        List<OnboardingDocumentRepository.StatusSummaryView> docs = documentRepository.findAllStatusSummariesByOnboardingId(onboardingId);
        List<AgreementSignature> agreements = agreementSignatureRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        ITProvisioning it = itProvisioningRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId).orElse(null);
        List<AssetAllocationReference> assets = assetAllocationRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        PayrollOnboardingDetails payroll = payrollRepository.findByOnboardingIdAndCompanyId(onboardingId, companyId).orElse(null);
        List<OrientationSession> orientations = orientationSessionRepository.findAllByOnboardingIdAndCompanyIdOrderByScheduledAtAsc(onboardingId, companyId);
        List<TrainingAssignment> trainings = trainingAssignmentRepository.findAllByOnboardingIdAndCompanyIdOrderByCreatedAtAsc(onboardingId, companyId);
        OnboardingSettings settings = settingsRepository.findByCompanyId(companyId).orElse(null);

        return calculate(record, tasks, docs, agreements, it, assets, payroll, orientations, trainings, settings);
    }

    public ProgressSummary calculate(
            OnboardingRecord record,
            List<OnboardingTask> tasks,
            List<OnboardingDocumentRepository.StatusSummaryView> docs,
            List<AgreementSignature> agreements,
            ITProvisioning it,
            List<AssetAllocationReference> assets,
            PayrollOnboardingDetails payroll,
            List<OrientationSession> orientations,
            List<TrainingAssignment> trainings,
            OnboardingSettings settings
    ) {
        List<OnboardingTask> safeTasks = tasks != null ? tasks : List.of();
        List<OnboardingDocumentRepository.StatusSummaryView> safeDocs = docs != null ? docs : List.of();
        List<AgreementSignature> safeAgreements = agreements != null ? agreements : List.of();
        List<AssetAllocationReference> safeAssets = assets != null ? assets : List.of();
        List<OrientationSession> safeOrientations = orientations != null ? orientations : List.of();
        List<TrainingAssignment> safeTrainings = trainings != null ? trainings : List.of();

        int total = 0;
        int completed = 0;
        boolean hasUnsubmittedOrIncomplete = false;
        boolean hasAwaitingApproval = false;
        List<String> pending = new ArrayList<>();

        // 1. Mandatory Onboarding Tasks
        for (OnboardingTask t : safeTasks) {
            if (!t.isMandatory()) continue;
            total++;
            if (isTaskFullySatisfied(t)) {
                completed++;
            } else if (t.getStatus() == OnboardingTaskStatus.COMPLETED) {
                hasAwaitingApproval = true;
                pending.add("Task approval pending: " + t.getTitle());
            } else {
                hasUnsubmittedOrIncomplete = true;
                pending.add("Task (" + t.getStatus().name() + "): " + t.getTitle());
            }
        }

        // 2. Mandatory Documents
        for (OnboardingDocumentRepository.StatusSummaryView d : safeDocs) {
            if (!d.isMandatory()) continue;
            total++;
            if (d.getStatus() == OnboardingDocumentStatus.APPROVED) {
                completed++;
            } else if (d.getStatus() == OnboardingDocumentStatus.UPLOADED || d.getStatus() == OnboardingDocumentStatus.UNDER_REVIEW) {
                hasAwaitingApproval = true;
                pending.add("Document awaiting verification");
            } else {
                hasUnsubmittedOrIncomplete = true;
                pending.add("Document (" + d.getStatus().name() + ")");
            }
        }

        // 3. Agreements & Signatures
        for (AgreementSignature ag : safeAgreements) {
            total++;
            if (ag.getStatus() == AgreementSignatureStatus.SIGNED) {
                completed++;
            } else {
                hasUnsubmittedOrIncomplete = true;
                String title = ag.getAgreement() != null ? ag.getAgreement().getTitle() : "Agreement";
                pending.add("Agreement (" + ag.getStatus().name() + "): " + title);
            }
        }

        // 4. IT & System Setup
        boolean emailAndSsoReady = true;
        if (it != null) {
            String emailStatus = normalize(it.getEmailStatus());
            if (!NA_STATUSES.contains(emailStatus)) {
                total++;
                if (IT_DONE_STATUSES.contains(emailStatus)) {
                    completed++;
                } else {
                    emailAndSsoReady = false;
                    hasUnsubmittedOrIncomplete = true;
                    pending.add("IT Setup: Company Email (" + emailStatus + ")");
                }
            }

            String ssoStatus = normalize(it.getSsoStatus());
            if (!NA_STATUSES.contains(ssoStatus)) {
                total++;
                if (IT_DONE_STATUSES.contains(ssoStatus)) {
                    completed++;
                } else {
                    emailAndSsoReady = false;
                    hasUnsubmittedOrIncomplete = true;
                    pending.add("IT Setup: System / SSO Access (" + ssoStatus + ")");
                }
            }

            String idCardStatus = normalize(it.getIdCardStatus());
            if (!NA_STATUSES.contains(idCardStatus)) {
                total++;
                if (IT_DONE_STATUSES.contains(idCardStatus)) {
                    completed++;
                } else {
                    hasUnsubmittedOrIncomplete = true;
                    pending.add("IT Setup: ID Card (" + idCardStatus + ")");
                }
            }
        }

        // 5. Asset Allocation (only when assets are requested/configured for this onboarding)
        boolean assetsReady = true;
        for (AssetAllocationReference asset : safeAssets) {
            if (asset.getStatus() == AssetAllocationStatus.RETURNED) continue;
            total++;
            if (asset.getStatus() == AssetAllocationStatus.ALLOCATED || asset.getStatus() == AssetAllocationStatus.ACKNOWLEDGED) {
                completed++;
            } else {
                assetsReady = false;
                hasUnsubmittedOrIncomplete = true;
                pending.add("Asset Allocation (" + asset.getStatus().name() + "): " + asset.getAssetName());
            }
        }

        // 6. Payroll & Bank Verification
        boolean bankReady = true;
        if (payroll != null) {
            total++;
            if (payroll.getStatus() == PayrollSetupStatus.VERIFIED || payroll.getStatus() == PayrollSetupStatus.APPROVED) {
                completed++;
            } else if (payroll.getStatus() == PayrollSetupStatus.SUBMITTED || payroll.getStatus() == PayrollSetupStatus.AWAITING_REVERIFICATION) {
                bankReady = false;
                hasAwaitingApproval = true;
                pending.add("Payroll & Bank Verification (" + payroll.getStatus().name() + ")");
            } else {
                bankReady = false;
                hasUnsubmittedOrIncomplete = true;
                pending.add("Payroll & Bank Details (" + payroll.getStatus().name() + ")");
            }
        }

        // 7. Manager & Department Assignment
        total++;
        boolean deptAndDesignationAssigned = record.getDepartment() != null
                && record.getPositionTitle() != null
                && !record.getPositionTitle().isBlank();
        if (deptAndDesignationAssigned) {
            completed++;
        } else {
            hasUnsubmittedOrIncomplete = true;
            pending.add("Department & Designation Assignment");
        }

        total++;
        boolean managerAssigned = record.getReportingManager() != null;
        if (managerAssigned) {
            completed++;
        } else {
            hasUnsubmittedOrIncomplete = true;
            pending.add("Reporting Manager Assignment");
        }

        // 8. Orientation & Training
        for (OrientationSession os : safeOrientations) {
            if (os.getStatus() == OrientationSessionStatus.CANCELLED) continue;
            total++;
            if (os.getStatus() == OrientationSessionStatus.COMPLETED) {
                completed++;
            } else {
                hasUnsubmittedOrIncomplete = true;
                pending.add("Orientation (" + os.getStatus().name() + "): " + os.getTitle());
            }
        }

        for (TrainingAssignment tr : safeTrainings) {
            String trStatus = normalize(tr.getStatus());
            if ("CANCELLED".equals(trStatus) || NA_STATUSES.contains(trStatus)) continue;
            total++;
            if (TRAINING_DONE_STATUSES.contains(trStatus)) {
                completed++;
            } else {
                hasUnsubmittedOrIncomplete = true;
                pending.add("Training (" + trStatus + "): " + tr.getTitle());
            }
        }

        int pct = total == 0
                ? (record.getStatus() == OnboardingStatus.COMPLETED ? 100 : 0)
                : (int) Math.round((completed * 100.0) / total);
        boolean allCompleted = total > 0 ? (completed == total) : (record.getStatus() == OnboardingStatus.COMPLETED);
        boolean pendingApprovalOnly = !allCompleted && hasAwaitingApproval && !hasUnsubmittedOrIncomplete;

        boolean anyActivityStarted = completed > 0
                || safeTasks.stream().anyMatch(t -> t.getStatus() != OnboardingTaskStatus.PENDING)
                || safeDocs.stream().anyMatch(d -> d.getStatus() != OnboardingDocumentStatus.PENDING_UPLOAD)
                || (payroll != null && payroll.getStatus() != PayrollSetupStatus.PENDING);

        // Pre-joining readiness (Ready to Start) requires configured pre-joining tasks, docs, agreements, org assignment,
        // email/SSO, bank verification, and assets (unless settings allow activation with non-critical tasks).
        boolean allowNonCritical = settings == null || settings.isAllowActivationWithNonCriticalTasks();
        boolean preJoiningTasksSatisfied = safeTasks.stream()
                .filter(t -> t.isMandatory() && (t.getStage() == OnboardingLifecycleStage.PRE_JOINING
                        || (t.getConfigurableStage() != null && t.getConfigurableStage().getSortOrder() <= 1)))
                .allMatch(this::isTaskFullySatisfied);
        boolean preJoiningDocsSatisfied = safeDocs.stream()
                .filter(OnboardingDocumentRepository.StatusSummaryView::isMandatory)
                .filter(d -> d.getStageCode() == null || "PRE_JOINING".equalsIgnoreCase(d.getStageCode()))
                .allMatch(d -> d.getStatus() == OnboardingDocumentStatus.APPROVED);
        boolean noRejectedDocs = safeDocs.stream().noneMatch(d -> d.getStatus() == OnboardingDocumentStatus.REJECTED);
        boolean agreementsReady = safeAgreements.stream().allMatch(a -> a.getStatus() == AgreementSignatureStatus.SIGNED);
        boolean accountReady = "ACTIVE".equalsIgnoreCase(record.getAccountStatus())
                || record.getActivationStatus() == EmployeeActivationStatus.ACTIVATED
                || record.isJoiningConfirmed();

        boolean preJoiningReady = preJoiningTasksSatisfied
                && preJoiningDocsSatisfied
                && noRejectedDocs
                && agreementsReady
                && emailAndSsoReady
                && bankReady
                && assetsReady
                && deptAndDesignationAssigned
                && (managerAssigned || allowNonCritical)
                && accountReady;

        return ProgressSummary.builder()
                .totalRequirements(total)
                .completedRequirements(completed)
                .completionPercentage(pct)
                .allMandatoryCompleted(allCompleted)
                .preJoiningReady(preJoiningReady)
                .pendingApprovalOnly(pendingApprovalOnly)
                .anyActivityStarted(anyActivityStarted)
                .pendingRequirements(pending)
                .build();
    }

    public boolean isTaskFullySatisfied(OnboardingTask t) {
        if (t.getStatus() != OnboardingTaskStatus.COMPLETED) return false;
        if (t.isApprovalRequired() && t.getApprovedAt() == null) return false;
        if (t.isRequiresManagerApproval() && !Boolean.TRUE.equals(t.getManagerApproved())) return false;
        return true;
    }

    private String normalize(String status) {
        return status == null ? "PENDING" : status.trim().toUpperCase(Locale.ROOT);
    }
}
