package com.enterprise.platform.assets.model;

public final class AssetEnums {
    private AssetEnums() {}

    public enum AssetCategory {
        LAPTOP, DESKTOP, MOBILE, MONITOR, KEYBOARD, MOUSE, PRINTER, OFFICE_EQUIPMENT, OTHER_IT
    }

    public enum AssetCondition {
        NEW, GOOD, FAIR, DAMAGED
    }

    public enum AssetStatus {
        AVAILABLE, ALLOCATED, UNDER_MAINTENANCE, DAMAGED, RETIRED
    }

    public enum AllocationStatus {
        ACTIVE, RETURNED, TRANSFERRED
    }

    public enum MaintenanceType {
        REPAIR, PREVENTIVE, DAMAGE, UPGRADE
    }

    public enum MaintenanceStatus {
        OPEN, IN_PROGRESS, COMPLETED, CANCELLED
    }
}
