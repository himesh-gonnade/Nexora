package com.enterprise.platform.offboarding.model;

public final class OffboardingEnums {
    private OffboardingEnums() {}

    public enum ExitType {
        RESIGNATION, TERMINATION, RETIREMENT, OTHER
    }

    public enum OffboardingStatus {
        INITIATED, IN_PROGRESS, PENDING_FINAL_APPROVAL, COMPLETED, CANCELLED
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
        RETURNED,
        DAMAGED,
        LOST
    }
}
