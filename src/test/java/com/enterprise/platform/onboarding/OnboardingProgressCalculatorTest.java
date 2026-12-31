package com.enterprise.platform.onboarding;

import com.enterprise.platform.company.Company;
import com.enterprise.platform.company.Department;
import com.enterprise.platform.user.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(MockitoExtension.class)
class OnboardingProgressCalculatorTest {

    @Mock private OnboardingTaskRepository taskRepository;
    @Mock private OnboardingDocumentRepository documentRepository;
    @Mock private AgreementSignatureRepository agreementSignatureRepository;
    @Mock private ITProvisioningRepository itProvisioningRepository;
    @Mock private AssetAllocationReferenceRepository assetAllocationRepository;
    @Mock private PayrollOnboardingDetailsRepository payrollRepository;
    @Mock private OrientationSessionRepository orientationSessionRepository;
    @Mock private TrainingAssignmentRepository trainingAssignmentRepository;
    @Mock private OnboardingSettingsRepository settingsRepository;

    private OnboardingProgressCalculator calculator;
    private OnboardingRecord record;

    @BeforeEach
    void setUp() {
        calculator = new OnboardingProgressCalculator(
                taskRepository, documentRepository, agreementSignatureRepository,
                itProvisioningRepository, assetAllocationRepository, payrollRepository,
                orientationSessionRepository, trainingAssignmentRepository, settingsRepository
        );

        Company company = new Company();
        company.setId(UUID.randomUUID());
        Department dept = new Department();
        dept.setId(UUID.randomUUID());
        dept.setName("Engineering");
        User manager = new User();
        manager.setId(UUID.randomUUID());
        manager.setFullName("Mgr One");

        record = OnboardingRecord.builder()
                .company(company)
                .positionTitle("Backend Engineer")
                .startDate(LocalDate.now())
                .status(OnboardingStatus.IN_PROGRESS)
                .department(dept)
                .reportingManager(manager)
                .accountStatus("ACTIVE")
                .activationStatus(EmployeeActivationStatus.ACTIVATED)
                .joiningConfirmed(true)
                .build();
        record.setId(UUID.randomUUID());
    }

    private OnboardingTask completedTask(String title, boolean mandatory) {
        return OnboardingTask.builder()
                .title(title)
                .mandatory(mandatory)
                .status(OnboardingTaskStatus.COMPLETED)
                .stage(OnboardingLifecycleStage.PRE_JOINING)
                .build();
    }

    private OnboardingDocumentRepository.StatusSummaryView doc(OnboardingDocumentStatus status, boolean mandatory) {
        return new OnboardingDocumentRepository.StatusSummaryView() {
            @Override public UUID getId() { return UUID.randomUUID(); }
            @Override public UUID getOnboardingId() { return record.getId(); }
            @Override public OnboardingDocumentStatus getStatus() { return status; }
            @Override public UUID getStageId() { return null; }
            @Override public String getStageCode() { return "PRE_JOINING"; }
            @Override public boolean isMandatory() { return mandatory; }
        };
    }

    @Test
    void tasksAndDocsCompleted_butEmailPending_mustNotShow100PercentOrReadyToStart() {
        ITProvisioning it = ITProvisioning.builder()
                .emailStatus("PENDING")
                .ssoStatus("ACTIVE")
                .idCardStatus("ISSUED")
                .build();

        OnboardingProgressCalculator.ProgressSummary summary = calculator.calculate(
                record,
                List.of(completedTask("Complete profile", true)),
                List.of(doc(OnboardingDocumentStatus.APPROVED, true)),
                List.of(),
                it,
                List.of(),
                null,
                List.of(),
                List.of(),
                null
        );

        assertThat(summary.getCompletionPercentage()).isLessThan(100);
        assertThat(summary.isAllMandatoryCompleted()).isFalse();
        assertThat(summary.isPreJoiningReady()).isFalse();
        assertThat(summary.getPendingRequirements()).anyMatch(s -> s.contains("Company Email"));
    }

    @Test
    void emailCompleted_butIdCardPending_mustNotShow100Percent() {
        ITProvisioning it = ITProvisioning.builder()
                .emailStatus("ACTIVE")
                .ssoStatus("ACTIVE")
                .idCardStatus("PENDING")
                .build();

        OnboardingProgressCalculator.ProgressSummary summary = calculator.calculate(
                record,
                List.of(completedTask("Complete profile", true)),
                List.of(doc(OnboardingDocumentStatus.APPROVED, true)),
                List.of(),
                it,
                List.of(),
                null,
                List.of(),
                List.of(),
                null
        );

        assertThat(summary.getCompletionPercentage()).isLessThan(100);
        assertThat(summary.isAllMandatoryCompleted()).isFalse();
        assertThat(summary.isPreJoiningReady()).isTrue(); // ID card is post-joining; email/SSO are ready
        assertThat(summary.getPendingRequirements()).anyMatch(s -> s.contains("ID Card"));
    }

    @Test
    void bankDetailsSubmittedButNotApproved_mustNotCountAsCompleted() {
        PayrollOnboardingDetails payroll = PayrollOnboardingDetails.builder()
                .status(PayrollSetupStatus.SUBMITTED)
                .build();

        OnboardingProgressCalculator.ProgressSummary summary = calculator.calculate(
                record,
                List.of(completedTask("Complete profile", true)),
                List.of(doc(OnboardingDocumentStatus.APPROVED, true)),
                List.of(),
                null,
                List.of(),
                payroll,
                List.of(),
                List.of(),
                null
        );

        assertThat(summary.getCompletionPercentage()).isLessThan(100);
        assertThat(summary.isAllMandatoryCompleted()).isFalse();
        assertThat(summary.isPendingApprovalOnly()).isTrue();
        assertThat(summary.isPreJoiningReady()).isFalse();
    }

    @Test
    void assetsReservedPendingJoining_mustNotShow100PercentOrReadyToStart() {
        AssetAllocationReference asset = AssetAllocationReference.builder()
                .assetName("MacBook Pro")
                .status(AssetAllocationStatus.RESERVED)
                .build();

        OnboardingProgressCalculator.ProgressSummary summary = calculator.calculate(
                record,
                List.of(completedTask("Complete profile", true)),
                List.of(doc(OnboardingDocumentStatus.APPROVED, true)),
                List.of(),
                null,
                List.of(asset),
                null,
                List.of(),
                List.of(),
                null
        );

        assertThat(summary.getCompletionPercentage()).isLessThan(100);
        assertThat(summary.isAllMandatoryCompleted()).isFalse();
        assertThat(summary.isPreJoiningReady()).isFalse();
    }

    @Test
    void orientationPending_mustNotShow100Percent() {
        OrientationSession orientation = OrientationSession.builder()
                .title("Day 1 Welcome")
                .status(OrientationSessionStatus.SCHEDULED)
                .build();

        OnboardingProgressCalculator.ProgressSummary summary = calculator.calculate(
                record,
                List.of(completedTask("Complete profile", true)),
                List.of(doc(OnboardingDocumentStatus.APPROVED, true)),
                List.of(),
                null,
                List.of(),
                null,
                List.of(orientation),
                List.of(),
                null
        );

        assertThat(summary.getCompletionPercentage()).isLessThan(100);
        assertThat(summary.isAllMandatoryCompleted()).isFalse();
    }

    @Test
    void allMandatoryCompletedAndApproved_optionalPendingIgnored_shows100Percent() {
        OnboardingTask optionalTask = OnboardingTask.builder()
                .title("Optional survey")
                .mandatory(false)
                .status(OnboardingTaskStatus.PENDING)
                .build();
        ITProvisioning it = ITProvisioning.builder()
                .emailStatus("ACTIVE")
                .ssoStatus("PROVISIONED")
                .idCardStatus("NOT_APPLICABLE")
                .build();
        PayrollOnboardingDetails payroll = PayrollOnboardingDetails.builder()
                .status(PayrollSetupStatus.VERIFIED)
                .verifiedAt(Instant.now())
                .build();
        AssetAllocationReference asset = AssetAllocationReference.builder()
                .assetName("Laptop")
                .status(AssetAllocationStatus.ALLOCATED)
                .build();
        OrientationSession orientation = OrientationSession.builder()
                .title("Day 1 Welcome")
                .status(OrientationSessionStatus.COMPLETED)
                .build();
        TrainingAssignment training = TrainingAssignment.builder()
                .title("Security 101")
                .status("COMPLETED")
                .build();

        OnboardingProgressCalculator.ProgressSummary summary = calculator.calculate(
                record,
                List.of(completedTask("Complete profile", true), optionalTask),
                List.of(doc(OnboardingDocumentStatus.APPROVED, true)),
                List.of(),
                it,
                List.of(asset),
                payroll,
                List.of(orientation),
                List.of(training),
                null
        );

        assertThat(summary.getCompletionPercentage()).isEqualTo(100);
        assertThat(summary.isAllMandatoryCompleted()).isTrue();
        assertThat(summary.isPreJoiningReady()).isTrue();
        assertThat(summary.getPendingRequirements()).isEmpty();
    }
}
