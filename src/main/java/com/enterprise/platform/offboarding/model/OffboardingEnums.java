package com.enterprise.platform.offboarding.model;

public final class OffboardingEnums {
    private OffboardingEnums() {}

    public enum ExitType {
        RESIGNATION, TERMINATION, RETIREMENT, OTHER
    }

    public enum OffboardingStatus {
        INITIATED, NOTICE_PERIOD, IN_PROGRESS, PENDING_FINAL_APPROVAL, COMPLETED, CANCELLED
    }

    public enum OffboardingCategory {
        ASSET_RETURN,
        DOCUMENT_PROPERTY,
        DEPARTMENT_CLEARANCE,
        IT_SECURITY,
        HR_ADMIN,
        FINANCE_PAYROLL
    }

    public enum OffboardingDepartment {
        HR,
        IT,
        FINANCE,
        ASSET_MANAGER,
        REPORTING_MANAGER,
        EMPLOYEE,
        DEPARTMENT
    }

    public enum OffboardingTaskStatus {
        PENDING,
        IN_PROGRESS,
        SUBMITTED,
        APPROVED,
        REJECTED,
        COMPLETED,
        SKIPPED
    }

    public enum AssetReturnStatus {
        PENDING,
        AWAITING_INSPECTION,
        RETURNED,
        DAMAGED,
        LOST
    }

    public enum AssetInspectionStatus {
        PENDING,
        PASSED,
        DAMAGED,
        MISSING
    }

    public enum AssetClearanceStatus {
        PENDING,
        IN_PROGRESS,
        CLEARED
    }

    public enum RecoveryReason {
        DAMAGED,
        MISSING
    }

    public enum RecoveryMethod {
        SALARY_DEDUCTION,
        DIRECT_PAYMENT,
        HR_ADJUSTMENT,
        FINAL_SETTLEMENT
    }

    public enum RecoveryChargeStatus {
        PENDING_APPROVAL,
        APPROVED,
        SETTLED,
        WAIVED_ADJUSTED
    }

    public enum RecoveryPaymentStatus {
        PENDING,
        DEDUCTION_AUTHORIZED,
        PAID,
        ADJUSTED,
        SETTLED
    }

    public enum ResignationStatus {
        PENDING_HR_REVIEW,
        UNDER_REVIEW,
        CLARIFICATION_REQUESTED,
        ACCEPTED,
        DECLINED,
        WITHDRAWAL_REQUESTED,
        WITHDRAWN
    }

    public enum ManagerRecommendation {
        RECOMMEND_ACCEPTANCE,
        REQUEST_DISCUSSION,
        RETENTION_RECOMMENDED
    }

    public enum DepartmentClearanceStatus {
        PENDING,
        IN_PROGRESS,
        CLEARED,
        ON_HOLD
    }

    public enum FinalSettlementStatus {
        DRAFT,
        PENDING_APPROVAL,
        APPROVED,
        PAID
    }

    public enum ExitInterviewStatus {
        SCHEDULED,
        COMPLETED,
        SKIPPED
    }

    public enum ExitDocumentType {
        RESIGNATION_ACKNOWLEDGEMENT,
        RESIGNATION_ACCEPTANCE,
        EXIT_CLEARANCE_CERTIFICATE,
        FINAL_SETTLEMENT_STATEMENT,
        RELIEVING_LETTER,
        EXPERIENCE_LETTER,
        CUSTOM_UPLOAD
    }
}
