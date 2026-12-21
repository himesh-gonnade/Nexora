import { apiClient } from './client';
import type {
  AssetAllocationItem,
  AssetCategory,
  AssetCategoryRecord,
  AssetCondition,
  AssetDashboard,
  AssetHistoryItem,
  AssetItem,
  AssetMaintenanceItem,
  AssetStatus,
  MaintenanceStatus,
  MaintenanceType,
} from '../types/assets';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const assetsApi = {
  getDashboard: async () =>
    (await apiClient.get<ApiResponse<AssetDashboard>>('/api/v1/assets/dashboard')).data.data,

  listCategories: async () =>
    (await apiClient.get<ApiResponse<AssetCategoryRecord[]>>('/api/v1/assets/categories')).data.data,

  createCategory: async (name: string) =>
    (await apiClient.post<ApiResponse<AssetCategoryRecord>>('/api/v1/assets/categories', { name })).data.data,

  updateCategory: async (categoryId: string, name: string) =>
    (await apiClient.put<ApiResponse<AssetCategoryRecord>>(`/api/v1/assets/categories/${categoryId}`, { name })).data.data,

  deleteCategory: async (categoryId: string, reassignTo?: string) => {
    const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
    await apiClient.delete(`/api/v1/assets/categories/${categoryId}${qs}`);
  },

  listAssets: async (params?: { search?: string; category?: AssetCategory; condition?: AssetCondition; status?: AssetStatus }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.category) q.set('category', params.category);
    if (params?.condition) q.set('condition', params.condition);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<AssetItem[]>>(`/api/v1/assets${qs}`)).data.data;
  },

  createAsset: async (payload: Record<string, unknown>, invoice?: File | null) => {
    if (invoice) {
      const fd = new FormData();
      fd.append('data', JSON.stringify(payload));
      fd.append('invoice', invoice);
      return (
        await apiClient.post<ApiResponse<AssetItem>>('/api/v1/assets', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data.data;
    }
    return (await apiClient.post<ApiResponse<AssetItem>>('/api/v1/assets', payload)).data.data;
  },

  updateAsset: async (assetId: string, payload: Record<string, unknown>, invoice?: File | null) => {
    if (invoice) {
      const fd = new FormData();
      fd.append('data', JSON.stringify(payload));
      fd.append('invoice', invoice);
      return (
        await apiClient.put<ApiResponse<AssetItem>>(`/api/v1/assets/${assetId}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data.data;
    }
    return (await apiClient.put<ApiResponse<AssetItem>>(`/api/v1/assets/${assetId}`, payload)).data.data;
  },

  retireAsset: async (assetId: string, reason?: string) =>
    (await apiClient.post<ApiResponse<AssetItem>>(`/api/v1/assets/${assetId}/retire`, { reason })).data.data,

  downloadInvoice: async (assetId: string) =>
    (await apiClient.get<Blob>(`/api/v1/assets/${assetId}/invoice`, { responseType: 'blob' })).data,

  listAllocations: async (membershipId?: string, activeOnly = false) => {
    const q = new URLSearchParams();
    if (membershipId) q.set('membershipId', membershipId);
    if (activeOnly) q.set('activeOnly', 'true');
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<AssetAllocationItem[]>>(`/api/v1/assets/allocations${qs}`)).data.data;
  },

  listMyAllocations: async () =>
    (await apiClient.get<ApiResponse<AssetAllocationItem[]>>('/api/v1/assets/my-allocations')).data.data,

  requestMyAssetReturn: async (
    allocationId: string,
    payload: { conditionAtReturn?: AssetCondition; returnNotes?: string }
  ) =>
    (await apiClient.post<ApiResponse<AssetAllocationItem>>(`/api/v1/assets/my-allocations/${allocationId}/request-return`, payload)).data.data,

  rejectReturnRequest: async (allocationId: string, reason?: string) =>
    (await apiClient.post<ApiResponse<AssetAllocationItem>>(`/api/v1/assets/allocations/${allocationId}/reject-return`, { reason })).data.data,

  allocateAsset: async (payload: {
    assetId: string;
    membershipId: string;
    allocationDate?: string;
    expectedReturnDate?: string;
    conditionAtAllocation?: AssetCondition;
    allocationNotes?: string;
  }) => (await apiClient.post<ApiResponse<AssetAllocationItem>>('/api/v1/assets/allocations', payload)).data.data,

  returnAsset: async (
    allocationId: string,
    payload: { returnDate?: string; conditionAtReturn?: AssetCondition; requiresMaintenance?: boolean; returnNotes?: string }
  ) =>
    (await apiClient.post<ApiResponse<AssetAllocationItem>>(`/api/v1/assets/allocations/${allocationId}/return`, payload)).data.data,

  transferAsset: async (
    allocationId: string,
    payload: {
      targetMembershipId: string;
      transferDate?: string;
      expectedReturnDate?: string;
      conditionAtTransfer?: AssetCondition;
      notes?: string;
    }
  ) =>
    (await apiClient.post<ApiResponse<AssetAllocationItem>>(`/api/v1/assets/allocations/${allocationId}/transfer`, payload)).data.data,

  listMaintenance: async (assetId?: string, status?: MaintenanceStatus, category?: AssetCategory) => {
    const q = new URLSearchParams();
    if (assetId) q.set('assetId', assetId);
    if (status) q.set('status', status);
    if (category) q.set('category', category);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return (await apiClient.get<ApiResponse<AssetMaintenanceItem[]>>(`/api/v1/assets/maintenance${qs}`)).data.data;
  },

  createMaintenance: async (payload: {
    assetId: string;
    assetCategory?: AssetCategory;
    issueDescription: string;
    maintenanceType?: MaintenanceType;
    vendor?: string;
    cost?: number;
    reportedDate?: string;
  }) => (await apiClient.post<ApiResponse<AssetMaintenanceItem>>('/api/v1/assets/maintenance', payload)).data.data,

  resolveMaintenance: async (
    maintenanceId: string,
    payload: { status: MaintenanceStatus; resultingCondition?: AssetCondition; finalCost?: number; resolutionNotes?: string }
  ) =>
    (await apiClient.post<ApiResponse<AssetMaintenanceItem>>(`/api/v1/assets/maintenance/${maintenanceId}/resolve`, payload)).data.data,

  listHistory: async (assetId?: string) => {
    const qs = assetId ? `?assetId=${assetId}` : '';
    return (await apiClient.get<ApiResponse<AssetHistoryItem[]>>(`/api/v1/assets/history${qs}`)).data.data;
  },
};
