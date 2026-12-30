export type AssetCategory = string;

export interface AssetCategoryRecord {
  id: string;
  name: string;
  code: string;
  systemDefault: boolean;
  assetCount: number;
  createdAt: string;
}

export type AssetCondition = 'NEW' | 'GOOD' | 'FAIR' | 'DAMAGED';
export type AssetStatus = 'AVAILABLE' | 'RESERVED' | 'ALLOCATED' | 'UNDER_MAINTENANCE' | 'DAMAGED' | 'MISSING' | 'RETIRED';
export type AllocationStatus = 'RESERVED' | 'ACTIVE' | 'RETURN_REQUESTED' | 'RETURNED' | 'TRANSFERRED' | 'CANCELLED';
export type MaintenanceType = 'REPAIR' | 'PREVENTIVE' | 'DAMAGE' | 'UPGRADE';
export type MaintenanceStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'PENDING_DISPATCH'
  | 'SENT_TO_VENDOR'
  | 'UNDER_REPAIR'
  | 'REPAIRED'
  | 'RETURNED';

export type DamageSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type DamageStatus = 'REPORTED' | 'UNDER_REVIEW' | 'APPROVED' | 'SENT_FOR_REPAIR' | 'REPAIRED' | 'WRITTEN_OFF';
export type DamageRecoveryStatus = 'NONE' | 'PENDING_APPROVAL' | 'APPROVED' | 'PAID' | 'WAIVED' | 'SETTLED_IN_FNF';
export type MaintenanceDocumentType = 'QUOTATION' | 'INVOICE' | 'REPAIR_REPORT' | 'OTHER';

export interface CategoryAvailability {
  category: AssetCategory;
  total: number;
  reserved: number;
  allocated: number;
  available: number;
  maintenance: number;
  damaged: number;
  missing: number;
  retired: number;
}

export interface AssetDashboard {
  totalAssets: number;
  reservedAssets: number;
  allocatedAssets: number;
  availableAssets: number;
  underMaintenanceAssets: number;
  damagedAssets: number;
  missingAssets: number;
  retiredAssets: number;
  categoryBreakdown: CategoryAvailability[];
}

export interface AssetItem {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  brand?: string;
  model?: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchaseCost?: number;
  warrantyExpiryDate?: string;
  vendor?: string;
  condition: AssetCondition;
  status: AssetStatus;
  description?: string;
  invoiceFilename?: string;
  hasInvoice: boolean;
  currentAllocationId?: string;
  allocatedToMembershipId?: string;
  allocatedToOnboardingId?: string;
  allocatedToName?: string;
  allocatedToEmployeeId?: string;
  allocatedToDepartment?: string;
  allocationDate?: string;
  createdAt: string;
}

export interface AssetAllocationItem {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  assetCategory: AssetCategory;
  assetBrand?: string;
  assetModel?: string;
  serialNumber?: string;
  membershipId?: string;
  onboardingId?: string;
  employeeName: string;
  employeeId?: string;
  departmentName?: string;
  allocationDate: string;
  expectedReturnDate?: string;
  actualReturnDate?: string;
  status: AllocationStatus;
  conditionAtAllocation?: AssetCondition;
  conditionAtReturn?: AssetCondition;
  allocationNotes?: string;
  returnNotes?: string;
  assetCondition?: AssetCondition;
  returnRequestedAt?: string;
  returnRequestCondition?: AssetCondition;
  returnRequestNotes?: string;
  allocatedByName?: string;
  createdAt: string;
}

export interface MaintenanceDocumentItem {
  id: string;
  maintenanceId: string;
  documentType: MaintenanceDocumentType;
  title: string;
  filename: string;
  contentType: string;
  fileSize?: number;
  uploadedByName?: string;
  createdAt: string;
}

export interface AssetMaintenanceItem {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  assetCategory?: AssetCategory;
  damageId?: string;
  issueDescription: string;
  maintenanceType: MaintenanceType;
  vendor?: string;
  vendorContact?: string;
  cost?: number;
  finalCost?: number;
  reportedDate: string;
  expectedCompletionDate?: string;
  completedDate?: string;
  status: MaintenanceStatus;
  resolutionNotes?: string;
  reportedByName?: string;
  createdAt: string;
  documents?: MaintenanceDocumentItem[];
}

export interface EmployeeAssetItem {
  allocationId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  category: string;
  allocationDate: string;
  actualReturnDate?: string;
  conditionAtAllocation?: AssetCondition;
  assetCondition: AssetCondition;
  allocationStatus: AllocationStatus;
  assetStatus: AssetStatus;
  allocationNotes?: string;
  returnNotes?: string;
}

export interface EmployeeAssetGroup {
  membershipId?: string;
  onboardingId?: string;
  employeeName: string;
  employeeId?: string;
  departmentId?: string;
  departmentName?: string;
  totalAssets: number;
  activeCount: number;
  returnedCount: number;
  damagedCount: number;
  underRepairCount: number;
  missingCount: number;
  assets: EmployeeAssetItem[];
}

export interface AssetDamageItem {
  id: string;
  damageCode: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  assetCategory?: string;
  assetPurchaseCost?: number;
  allocationId?: string;
  membershipId?: string;
  employeeName?: string;
  employeeId?: string;
  offboardingCaseId?: string;
  damageDescription: string;
  inspectionDate: string;
  severity: DamageSeverity;
  status: DamageStatus;
  employeeLiable: boolean;
  estimatedRecoveryAmount: number;
  approvedRecoveryAmount: number;
  recoveryStatus: DamageRecoveryStatus;
  recoveryPaymentMethod?: string;
  recoveryPaymentRef?: string;
  recoveryPaidAt?: string;
  liabilityNotes?: string;
  evidenceFilename?: string;
  reportedByName?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AssetHistoryItem {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  employeeName?: string;
  action: string;
  details?: string;
  actorName?: string;
  createdAt: string;
}
