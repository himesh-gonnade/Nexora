package com.enterprise.platform.assets.model;

public final class AssetEnums {
    private AssetEnums() {}

    public enum AssetCategory {
        LAPTOP, DESKTOP, MOBILE, MONITOR, KEYBOARD, MOUSE, ACCESSORY, PRINTER, OFFICE_EQUIPMENT, OTHER_IT
    }

    public enum AssetCondition {
        NEW, GOOD, FAIR, DAMAGED
    }

    public enum AssetStatus {
        AVAILABLE, RESERVED, ALLOCATED, UNDER_MAINTENANCE, DAMAGED, MISSING, RETIRED
    }

    public enum AllocationStatus {
        RESERVED, ACTIVE, RETURN_REQUESTED, RETURNED, TRANSFERRED, CANCELLED
    }

    public enum MaintenanceType {
        REPAIR, PREVENTIVE, DAMAGE, UPGRADE
    }

    public enum MaintenanceStatus {
        OPEN, IN_PROGRESS, COMPLETED, CANCELLED,
        PENDING_DISPATCH, SENT_TO_VENDOR, UNDER_REPAIR, REPAIRED, RETURNED
    }

    public enum DamageSeverity {
        LOW, MEDIUM, HIGH, CRITICAL
    }

    public enum DamageStatus {
        REPORTED, UNDER_REVIEW, APPROVED, SENT_FOR_REPAIR, REPAIRED, WRITTEN_OFF
    }

    public enum DamageRecoveryStatus {
        NONE, PENDING_APPROVAL, APPROVED, PAID, WAIVED, SETTLED_IN_FNF
    }

    public enum MaintenanceDocumentType {
        QUOTATION, INVOICE, REPAIR_REPORT, OTHER
    }
}
