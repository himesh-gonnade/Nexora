import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  Download,
  History,
  Laptop,
  PackageCheck,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
  X,
  ChevronRight,
} from 'lucide-react';
import { assetsApi } from '../../api/assetsApi';
import { ScrollableTableWrapper } from '../common/ScrollableTableWrapper';
import { ConfirmDeleteModal } from '../ConfirmDeleteModal';
import { workforceApi } from '../../api/workforceApi';
import { platformApi } from '../../api/platformApi';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import { ASSET_CATEGORIES, CategoryAssetSelector } from './CategoryAssetSelector';
import type {
  AssetAllocationItem,
  AssetCategory,
  AssetCategoryRecord,
  AssetCondition,
  AssetDamageItem,
  AssetDashboard,
  AssetHistoryItem,
  AssetItem,
  AssetMaintenanceItem,
  AssetStatus,
  CategoryAvailability,
  DamageSeverity,
  DamageStatus,
  EmployeeAssetGroup,
  MaintenanceDocumentType,
  MaintenanceStatus,
  MaintenanceType,
} from '../../types/assets';
import type { Department } from '../../types/platform';
import type { WfEmployeeOption } from '../../types/workforce';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CATEGORIES: AssetCategory[] = ASSET_CATEGORIES;

const CONDITIONS: AssetCondition[] = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];
const STATUSES: AssetStatus[] = ['AVAILABLE', 'RESERVED', 'ALLOCATED', 'UNDER_MAINTENANCE', 'DAMAGED', 'MISSING', 'RETIRED'];

export const AssetManagementPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const canManage = hasPerm('assets.manage');
  const canAllocate = hasPerm('assets.allocate') || canManage;
  const canMaint = hasPerm('assets.maintenance') || canManage;

  const [tab, setTab] = useState<'overview' | 'all' | 'allocation' | 'employee' | 'damages' | 'maintenance' | 'history' | 'categories'>('overview');
  const [dashboard, setDashboard] = useState<AssetDashboard | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [categories, setCategories] = useState<AssetCategoryRecord[]>([]);
  const [allocations, setAllocations] = useState<AssetAllocationItem[]>([]);
  const [maintenance, setMaintenance] = useState<AssetMaintenanceItem[]>([]);
  const [damages, setDamages] = useState<AssetDamageItem[]>([]);
  const [employeeGroups, setEmployeeGroups] = useState<EmployeeAssetGroup[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [history, setHistory] = useState<AssetHistoryItem[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Employee-wise grouped view state
  const [expandedEmpKeys, setExpandedEmpKeys] = useState<Record<string, boolean>>({});
  const [empSearch, setEmpSearch] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState('');
  const [empStatusFilter, setEmpStatusFilter] = useState('ALL');

  // Damages state
  const [dmgSearch, setDmgSearch] = useState('');
  const [dmgStatusFilter, setDmgStatusFilter] = useState<'' | DamageStatus>('');
  const [dmgAssetId, setDmgAssetId] = useState('');
  const [dmgEmpId, setDmgEmpId] = useState('');
  const [dmgSeverity, setDmgSeverity] = useState<DamageSeverity>('MEDIUM');
  const [dmgDate, setDmgDate] = useState(new Date().toISOString().slice(0, 10));
  const [dmgDesc, setDmgDesc] = useState('');
  const [dmgLiable, setDmgLiable] = useState(false);
  const [dmgEstRecovery, setDmgEstRecovery] = useState('0');
  const [dmgEvidence, setDmgEvidence] = useState<File | null>(null);
  const [dmgSubmitting, setDmgSubmitting] = useState(false);

  // Assess / Pay / Send for Repair modals
  const [assessTarget, setAssessTarget] = useState<AssetDamageItem | null>(null);
  const [assessStatus, setAssessStatus] = useState<DamageStatus>('UNDER_REVIEW');
  const [assessLiable, setAssessLiable] = useState(false);
  const [assessEstAmt, setAssessEstAmt] = useState('0');
  const [assessAppAmt, setAssessAppAmt] = useState('0');
  const [assessNotes, setAssessNotes] = useState('');

  const [payDmgTarget, setPayDmgTarget] = useState<AssetDamageItem | null>(null);
  const [payDmgMethod, setPayDmgMethod] = useState('DIRECT_PAYMENT');
  const [payDmgRef, setPayDmgRef] = useState('');
  const [payDmgNotes, setPayDmgNotes] = useState('');

  const [repairTarget, setRepairTarget] = useState<AssetDamageItem | null>(null);
  const [repVendor, setRepVendor] = useState('');
  const [repContact, setRepContact] = useState('');
  const [repDesc, setRepDesc] = useState('');
  const [repCost, setRepCost] = useState('0');
  const [repExpectedDate, setRepExpectedDate] = useState('');

  // Maintenance document upload
  const [maintDocTargetId, setMaintDocTargetId] = useState<string | null>(null);
  const [maintDocType, setMaintDocType] = useState<MaintenanceDocumentType>('QUOTATION');
  const [maintDocTitle, setMaintDocTitle] = useState('');
  const [maintDocFile, setMaintDocFile] = useState<File | null>(null);

  // Category Management State
  const [newCatName, setNewCatName] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [editingCat, setEditingCat] = useState<AssetCategoryRecord | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [deletingCat, setDeletingCat] = useState<AssetCategoryRecord | null>(null);
  const [reassignCatCode, setReassignCatCode] = useState('');
  const [busyDeleteCat, setBusyDeleteCat] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [fCat, setFCat] = useState<string>('');
  const [fCond, setFCond] = useState<string>('');
  const [fStatus, setFStatus] = useState<string>('');
  const [empFilterId, setEmpFilterId] = useState('');
  const [histAssetId, setHistAssetId] = useState('');

  // Asset Add/Edit Modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);
  const [aName, setAName] = useState('');
  const [aCat, setACat] = useState<AssetCategory>('LAPTOP');
  const [aBrand, setABrand] = useState('');
  const [aModel, setAModel] = useState('');
  const [aSerial, setASerial] = useState('');
  const [aPurchaseDate, setAPurchaseDate] = useState('');
  const [aCost, setACost] = useState('0');
  const [aWarranty, setAWarranty] = useState('');
  const [aVendor, setAVendor] = useState('');
  const [aCond, setACond] = useState<AssetCondition>('NEW');
  const [aStatus, setAStatus] = useState<AssetStatus>('AVAILABLE');
  const [aDesc, setADesc] = useState('');
  const [aInvoice, setAInvoice] = useState<File | null>(null);

  // Allocation Form
  const [allocCategory, setAllocCategory] = useState<AssetCategory | ''>('');
  const [allocAssetId, setAllocAssetId] = useState('');
  const [allocEmpId, setAllocEmpId] = useState('');
  const [allocDate, setAllocDate] = useState(new Date().toISOString().slice(0, 10));
  const [allocExpectedReturn, setAllocExpectedReturn] = useState('');
  const [allocNotes, setAllocNotes] = useState('');

  // Return / Transfer Modals
  const [returningAlloc, setReturningAlloc] = useState<AssetAllocationItem | null>(null);
  const [retCond, setRetCond] = useState<AssetCondition>('GOOD');
  const [retRequiresMaintenance, setRetRequiresMaintenance] = useState(false);
  const [retNotes, setRetNotes] = useState('');
  const [transferAlloc, setTransferAlloc] = useState<AssetAllocationItem | null>(null);
  const [xferTargetEmpId, setXferTargetEmpId] = useState('');
  const [xferNotes, setXferNotes] = useState('');

  // Maintenance Form & Filters
  const [mCategory, setMCategory] = useState<AssetCategory | ''>('');
  const [mAssetId, setMAssetId] = useState('');
  const [mType, setMType] = useState<MaintenanceType>('REPAIR');
  const [mIssue, setMIssue] = useState('');
  const [mVendor, setMVendor] = useState('');
  const [mCost, setMCost] = useState('0');
  const [mFilterSearch, setMFilterSearch] = useState('');
  const [mFilterCat, setMFilterCat] = useState<AssetCategory | ''>('');
  const [mFilterStatus, setMFilterStatus] = useState<MaintenanceStatus | ''>('');

  // Category Breakdown Detail Modal
  const [selectedCategorySummary, setSelectedCategorySummary] = useState<CategoryAvailability | null>(null);
  const [categoryAssets, setCategoryAssets] = useState<AssetItem[]>([]);
  const [categoryModalLoading, setCategoryModalLoading] = useState(false);
  const [catSearch, setCatSearch] = useState('');
  const [catStatusFilter, setCatStatusFilter] = useState<AssetStatus | ''>('');
  const [catSortBy, setCatSortBy] = useState<'code' | 'name' | 'status' | 'purchaseDate'>('code');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, list, cats, allocs, maint, hist, emps, dmgs, depts, groups] = await Promise.all([
        assetsApi.getDashboard(),
        assetsApi.listAssets({
          search: search || undefined,
          category: (fCat as AssetCategory) || undefined,
          condition: (fCond as AssetCondition) || undefined,
          status: (fStatus as AssetStatus) || undefined,
        }),
        assetsApi.listCategories().catch(() => [] as AssetCategoryRecord[]),
        assetsApi.listAllocations(),
        assetsApi.listMaintenance(),
        assetsApi.listHistory(histAssetId || undefined),
        workforceApi.listEmployees().catch(() => []),
        assetsApi.listDamages({
          status: dmgStatusFilter || undefined,
          search: dmgSearch.trim() || undefined,
        }).catch(() => [] as AssetDamageItem[]),
        platformApi.listDepartments().catch(() => [] as Department[]),
        assetsApi.getEmployeeAssetGroups({
          search: empSearch.trim() || undefined,
          departmentId: empDeptFilter || undefined,
          membershipId: empFilterId || undefined,
          status: empStatusFilter !== 'ALL' ? empStatusFilter : undefined,
        }).catch(() => [] as EmployeeAssetGroup[]),
      ]);
      setDashboard(dash);
      setAssets(list);
      setCategories(cats);
      setAllocations(allocs);
      setMaintenance(maint);
      setHistory(hist);
      setEmployees(emps);
      setDamages(dmgs);
      setDepartments(depts);
      setEmployeeGroups(groups);
    } catch {
      onNotify('error', 'Failed to load asset management data');
    } finally {
      setLoading(false);
    }
  }, [search, fCat, fCond, fStatus, histAssetId, dmgStatusFilter, dmgSearch, empSearch, empDeptFilter, empFilterId, empStatusFilter, onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openNewAsset = () => {
    setEditingAsset(null);
    setAName('');
    setACat('LAPTOP');
    setABrand('');
    setAModel('');
    setASerial('');
    setAPurchaseDate('');
    setACost('0');
    setAWarranty('');
    setAVendor('');
    setACond('NEW');
    setAStatus('AVAILABLE');
    setADesc('');
    setAInvoice(null);
    setAssetModalOpen(true);
  };

  const openEditAsset = (a: AssetItem) => {
    setEditingAsset(a);
    setAName(a.name);
    setACat(a.category);
    setABrand(a.brand || '');
    setAModel(a.model || '');
    setASerial(a.serialNumber || '');
    setAPurchaseDate(a.purchaseDate || '');
    setACost(String(a.purchaseCost ?? 0));
    setAWarranty(a.warrantyExpiryDate || '');
    setAVendor(a.vendor || '');
    setACond(a.condition);
    setAStatus(a.status);
    setADesc(a.description || '');
    setAInvoice(null);
    setAssetModalOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: aName.trim(),
      category: aCat,
      brand: aBrand.trim() || undefined,
      model: aModel.trim() || undefined,
      serialNumber: aSerial.trim() || undefined,
      purchaseDate: aPurchaseDate || undefined,
      purchaseCost: Number(aCost) || 0,
      warrantyExpiryDate: aWarranty || undefined,
      vendor: aVendor.trim() || undefined,
      condition: aCond,
      status: editingAsset ? aStatus : undefined,
      description: aDesc.trim() || undefined,
    };
    try {
      if (editingAsset) {
        await assetsApi.updateAsset(editingAsset.id, payload, aInvoice);
        onNotify('success', 'Asset updated');
      } else {
        await assetsApi.createAsset(payload, aInvoice);
        onNotify('success', 'Asset added to inventory');
      }
      setAssetModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to save asset');
    }
  };

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocAssetId || !allocEmpId || !allocDate) {
      onNotify('error', 'Please select an asset, an employee, and an allocation date.');
      return;
    }
    if (allocExpectedReturn && allocExpectedReturn < allocDate) {
      onNotify('error', 'Expected Return Date cannot be earlier than Allocation Date.');
      return;
    }
    try {
      await assetsApi.allocateAsset({
        assetId: allocAssetId,
        membershipId: allocEmpId,
        allocationDate: allocDate,
        expectedReturnDate: allocExpectedReturn || undefined,
        allocationNotes: allocNotes.trim() || undefined,
      });
      setAllocCategory('');
      setAllocAssetId('');
      setAllocEmpId('');
      setAllocExpectedReturn('');
      setAllocNotes('');
      onNotify('success', 'Asset allocated to employee');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to allocate asset');
    }
  };

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningAlloc) return;
    try {
      await assetsApi.returnAsset(returningAlloc.id, {
        conditionAtReturn: retCond,
        requiresMaintenance: retRequiresMaintenance,
        returnNotes: retNotes.trim() || undefined,
      });
      setReturningAlloc(null);
      setRetRequiresMaintenance(false);
      setRetNotes('');
      onNotify('success', 'Asset returned and availability updated');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to return asset');
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferAlloc || !xferTargetEmpId) return;
    try {
      await assetsApi.transferAsset(transferAlloc.id, {
        targetMembershipId: xferTargetEmpId,
        notes: xferNotes.trim() || undefined,
      });
      setTransferAlloc(null);
      setXferTargetEmpId('');
      setXferNotes('');
      onNotify('success', 'Asset transferred to employee');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to transfer asset');
    }
  };

  const openCategoryBreakdown = async (catSummary: CategoryAvailability) => {
    setSelectedCategorySummary(catSummary);
    setCatSearch('');
    setCatStatusFilter('');
    setCatSortBy('code');
    setCategoryModalLoading(true);
    try {
      const items = await assetsApi.listAssets({ category: catSummary.category });
      setCategoryAssets(items);
    } catch {
      setCategoryAssets(assets.filter((a) => a.category === catSummary.category));
    } finally {
      setCategoryModalLoading(false);
    }
  };

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mAssetId || !mIssue.trim()) return;
    const chosenAsset = assets.find((a) => a.id === mAssetId);
    try {
      await assetsApi.createMaintenance({
        assetId: mAssetId,
        assetCategory: (mCategory as AssetCategory) || chosenAsset?.category,
        maintenanceType: mType,
        issueDescription: mIssue.trim(),
        vendor: mVendor.trim() || undefined,
        cost: Number(mCost) || 0,
      });
      setMCategory('');
      setMAssetId('');
      setMIssue('');
      setMVendor('');
      setMCost('0');
      onNotify('success', 'Maintenance record logged');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to log maintenance');
    }
  };

  const categoryOptions = categories.length > 0
    ? categories.map((c) => ({ code: c.code, name: c.name }))
    : CATEGORIES.map((c) => ({ code: c, name: formatStatusLabel(c) }));

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSavingCat(true);
    try {
      await assetsApi.createCategory(newCatName.trim());
      setNewCatName('');
      onNotify('success', 'Asset category created');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to create category');
    } finally {
      setSavingCat(false);
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat || !editCatName.trim()) return;
    try {
      await assetsApi.updateCategory(editingCat.id, editCatName.trim());
      setEditingCat(null);
      setEditCatName('');
      onNotify('success', 'Asset category updated');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update category');
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCat) return;
    setBusyDeleteCat(true);
    try {
      await assetsApi.deleteCategory(deletingCat.id, deletingCat.assetCount > 0 ? reassignCatCode : undefined);
      setDeletingCat(null);
      setReassignCatCode('');
      onNotify('success', 'Asset category deleted');
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to delete category');
    } finally {
      setBusyDeleteCat(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'overview', label: '1. Overview', icon: Laptop },
              { id: 'all', label: '2. All Assets', icon: PackageCheck },
              { id: 'allocation', label: '3. Asset Allocation', icon: ArrowLeftRight },
              { id: 'employee', label: '4. Employee Assets', icon: UserCheck },
              { id: 'damages', label: '5. Damages', icon: AlertTriangle },
              { id: 'maintenance', label: '6. Maintenance & Repairs', icon: Wrench },
              { id: 'history', label: '7. Asset History', icon: History },
              { id: 'categories', label: '8. Categories', icon: Plus },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openNewAsset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" /> Add Asset
          </button>
        )}
      </div>

      {/* 1. OVERVIEW */}
      {tab === 'overview' && dashboard && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
            {[
              { label: 'Total Assets', value: dashboard.totalAssets, cls: 'text-slate-900' },
              { label: 'Allocated Assets', value: dashboard.allocatedAssets, cls: 'text-indigo-700' },
              { label: 'Available Assets', value: dashboard.availableAssets, cls: 'text-emerald-700' },
              { label: 'Under Maintenance', value: dashboard.underMaintenanceAssets, cls: 'text-amber-700' },
              { label: 'Damaged Assets', value: dashboard.damagedAssets, cls: 'text-rose-700' },
              { label: 'Missing / Lost', value: dashboard.missingAssets ?? 0, cls: 'text-rose-800' },
              { label: 'Retired / Disposed', value: dashboard.retiredAssets, cls: 'text-slate-500' },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">{k.label}</div>
                <div className={`text-2xl font-bold mt-1 ${k.cls}`}>{k.value}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Category Availability Breakdown</h3>
            {dashboard.categoryBreakdown.length === 0 ? (
              <p className="text-sm text-slate-500">No assets recorded yet. Click "Add Asset" to build your inventory.</p>
            ) : (
              <div className="space-y-3">
                {dashboard.categoryBreakdown.map((c) => {
                  const availPct = c.total > 0 ? Math.round((c.available / c.total) * 100) : 0;
                  const allocPct = c.total > 0 ? Math.round((c.allocated / c.total) * 100) : 0;
                  return (
                    <button
                      key={c.category}
                      type="button"
                      onClick={() => void openCategoryBreakdown(c)}
                      className="w-full text-left rounded-xl border border-slate-200/80 hover:border-indigo-300 hover:bg-indigo-50/40 p-3 space-y-1.5 transition cursor-pointer group"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 group-hover:text-indigo-700">
                          {formatStatusLabel(c.category)}
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-transform" />
                        </span>
                        <span className="text-slate-600">
                          Total: <strong>{c.total}</strong> · Available: <strong className="text-emerald-700">{c.available}</strong> · Allocated:{' '}
                          <strong className="text-indigo-700">{c.allocated}</strong> · Maint: <strong className="text-amber-700">{c.maintenance}</strong>
                          {(c.damaged > 0 || c.missing > 0 || c.retired > 0) && (
                            <>
                              {' '}· Damaged/Missing/Retired: <strong className="text-rose-700">{c.damaged + (c.missing || 0) + c.retired}</strong>
                            </>
                          )}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${availPct}%` }} title={`Available: ${c.available}`} />
                        <div className="bg-indigo-500 h-full" style={{ width: `${allocPct}%` }} title={`Allocated: ${c.allocated}`} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. ALL ASSETS */}
      {tab === 'all' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Asset ID, name, brand, model, serial..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2"
              />
            </div>
            <select value={fCat} onChange={(e) => setFCat(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="">All Categories</option>
              {categoryOptions.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
            <select value={fCond} onChange={(e) => setFCond(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="">All Conditions</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{formatStatusLabel(c)}</option>
              ))}
            </select>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{formatStatusLabel(s)}</option>
              ))}
            </select>
          </div>

          <ScrollableTableWrapper className="bg-white rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Asset ID</th>
                  <th className="px-4 py-3">Name & Brand/Model</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Serial / Warranty</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Status / Assigned To</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading assets...</td></tr>
                ) : assets.length === 0 ? (
                  <tr><td colSpan={7} className="p-8 text-center text-slate-400">No assets found.</td></tr>
                ) : (
                  assets.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{a.assetCode}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{a.name}</div>
                        <div className="text-[11px] text-slate-500">{[a.brand, a.model].filter(Boolean).join(' · ') || '—'}</div>
                      </td>
                      <td className="px-4 py-3">{formatStatusLabel(a.category)}</td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px]">{a.serialNumber || '—'}</div>
                        {a.warrantyExpiryDate && <div className="text-[11px] text-slate-400">Warranty: {a.warrantyExpiryDate}</div>}
                      </td>
                      <td className="px-4 py-3">{formatStatusLabel(a.condition)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(a.status)}`}>
                          {formatStatusLabel(a.status)}
                        </span>
                        {a.allocatedToName && (
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            To: <strong>{a.allocatedToName}</strong>
                            {a.allocatedToEmployeeId ? ` (${a.allocatedToEmployeeId})` : ''}
                            {a.allocatedToDepartment ? ` · ${a.allocatedToDepartment}` : ''}
                            {a.allocationDate ? ` · ${a.allocationDate}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                        {a.hasInvoice && (
                          <button
                            type="button"
                            onClick={() =>
                              void assetsApi.downloadInvoice(a.id).then((blob) => {
                                const url = URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = url;
                                link.download = a.invoiceFilename || `${a.assetCode}_invoice.pdf`;
                                link.click();
                                URL.revokeObjectURL(url);
                              })
                            }
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Download Invoice"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canManage && (
                          <>
                            <button type="button" onClick={() => openEditAsset(a)} className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100" title="Edit">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {a.status !== 'RETIRED' && a.status !== 'ALLOCATED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void assetsApi.retireAsset(a.id, 'Retired by HR').then(() => {
                                    onNotify('success', 'Asset retired');
                                    void loadAll();
                                  })
                                }
                                className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                                title="Retire Asset"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </ScrollableTableWrapper>
        </div>
      )}

      {/* 3. ASSET ALLOCATION */}
      {tab === 'allocation' && (
        <div className="space-y-5">
          {canAllocate && (
            <form onSubmit={(e) => void handleAllocate(e)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Allocate Available Asset to Employee</h3>
              <CategoryAssetSelector
                inventoryAssets={assets}
                selectedCategory={allocCategory}
                onCategoryChange={setAllocCategory}
                selectedAssetId={allocAssetId}
                onAssetChange={(id) => setAllocAssetId(id)}
              />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Select Employee *</label>
                  <select required value={allocEmpId} onChange={(e) => setAllocEmpId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                    <option value="">Select Employee</option>
                    {employees
                      .filter((emp) => (emp.employmentStatus || '').toUpperCase() !== 'EXITED' && (!emp.membershipStatus || emp.membershipStatus.toUpperCase() === 'ACTIVE'))
                      .map((emp) => (
                        <option key={emp.membershipId} value={emp.membershipId}>
                          {emp.fullName} {emp.employeeId ? `(${emp.employeeId})` : ''} {emp.departmentName ? `· ${emp.departmentName}` : ''}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Allocation Date *</label>
                  <input required type="date" value={allocDate} onChange={(e) => setAllocDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expected Return Date (Optional)</label>
                  <input type="date" min={allocDate || undefined} value={allocExpectedReturn} onChange={(e) => setAllocExpectedReturn(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[220px]">
                  <label className="block font-semibold text-slate-700 mb-1">Allocation Notes (Optional)</label>
                  <input
                    value={allocNotes}
                    onChange={(e) => setAllocNotes(e.target.value)}
                    placeholder="Add notes regarding this allocation..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <button type="submit" disabled={!allocAssetId} className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700 disabled:opacity-50 whitespace-nowrap">
                  Allocate Asset
                </button>
              </div>
            </form>
          )}

          <ScrollableTableWrapper className="bg-white rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Asset Details</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Allocated On</th>
                  <th className="px-4 py-3">Returned On</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allocations.map((al) => (
                  <tr key={al.id}>
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-mono font-semibold">{al.assetCode}</span> · {al.assetName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatStatusLabel(al.assetCategory)}
                        {al.assetModel ? ` · ${al.assetModel}` : ''}
                        {al.serialNumber ? ` · S/N: ${al.serialNumber}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{al.employeeName}</div>
                      {al.employeeId && <div className="text-[11px] text-slate-500 font-mono">{al.employeeId}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{al.departmentName || '—'}</td>
                    <td className="px-4 py-3">{al.allocationDate}</td>
                    <td className="px-4 py-3 text-slate-500">{al.actualReturnDate || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(al.status)}`}>
                        {formatStatusLabel(al.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {canAllocate && (al.status === 'ACTIVE' || al.status === 'RESERVED' || al.status === 'RETURN_REQUESTED') && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReturningAlloc(al);
                              setRetCond(al.returnRequestCondition || al.conditionAtAllocation || 'GOOD');
                              setRetNotes(al.returnRequestNotes || '');
                              setRetRequiresMaintenance(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                          >
                            <RotateCcw className="h-3 w-3" /> {al.status === 'RETURN_REQUESTED' ? 'Verify & Return' : 'Return'}
                          </button>
                          {al.status === 'RETURN_REQUESTED' && (
                            <button
                              type="button"
                              onClick={() =>
                                void assetsApi
                                  .rejectReturnRequest(al.id)
                                  .then(() => {
                                    onNotify('success', 'Return request declined');
                                    return loadAll();
                                  })
                                  .catch(() => onNotify('error', 'Failed to decline return request'))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 font-semibold"
                            >
                              Decline
                            </button>
                          )}
                          {al.status === 'ACTIVE' && al.membershipId && (
                            <button
                              type="button"
                              onClick={() => setTransferAlloc(al)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 font-semibold"
                            >
                              <ArrowLeftRight className="h-3 w-3" /> Transfer
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableWrapper>
        </div>
      )}

      {/* 4. EMPLOYEE ASSETS (Employee-Wise Grouped View) */}
      {tab === 'employee' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search employee, ID, or asset..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2"
              />
            </div>
            <select value={empDeptFilter} onChange={(e) => setEmpDeptFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select value={empFilterId} onChange={(e) => setEmpFilterId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e.membershipId} value={e.membershipId}>{e.fullName}</option>
              ))}
            </select>
            <select value={empStatusFilter} onChange={(e) => setEmpStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="ALL">All Asset Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="RETURNED">Returned</option>
              <option value="DAMAGED">Damaged</option>
              <option value="UNDER_REPAIR">Under Repair</option>
              <option value="MISSING">Missing</option>
            </select>
          </div>

          {employeeGroups.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
              No employee asset allocations found matching your filters.
            </div>
          ) : (
            <div className="space-y-3">
              {employeeGroups.map((grp) => {
                const key = grp.membershipId || grp.onboardingId || grp.employeeName;
                const isOpen = !!expandedEmpKeys[key];
                return (
                  <div key={key} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedEmpKeys((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition"
                    >
                      <div className="flex items-center gap-3">
                        {isOpen ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{grp.employeeName}</span>
                            {grp.employeeId && <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px]">{grp.employeeId}</span>}
                            {grp.departmentName && <span className="text-xs text-slate-500">· {grp.departmentName}</span>}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Total Assets: <strong>{grp.totalAssets}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {grp.activeCount > 0 && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">{grp.activeCount} Active</span>}
                        {grp.returnedCount > 0 && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">{grp.returnedCount} Returned</span>}
                        {grp.damagedCount > 0 && <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">{grp.damagedCount} Damaged</span>}
                        {grp.underRepairCount > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">{grp.underRepairCount} Under Repair</span>}
                        {grp.missingCount > 0 && <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-semibold">{grp.missingCount} Missing</span>}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-slate-200 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 text-[10px]">
                            <tr>
                              <th className="px-4 py-2.5">Asset ID</th>
                              <th className="px-4 py-2.5">Asset Name</th>
                              <th className="px-4 py-2.5">Category</th>
                              <th className="px-4 py-2.5">Allocated</th>
                              <th className="px-4 py-2.5">Condition</th>
                              <th className="px-4 py-2.5">Status</th>
                              <th className="px-4 py-2.5 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {grp.assets.map((item) => (
                              <tr key={item.allocationId} className="hover:bg-slate-50/50">
                                <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{item.assetCode}</td>
                                <td className="px-4 py-2.5 font-medium text-slate-900">{item.assetName}</td>
                                <td className="px-4 py-2.5 text-slate-600">{formatStatusLabel(item.category)}</td>
                                <td className="px-4 py-2.5 text-slate-600">
                                  {item.allocationDate}
                                  {item.actualReturnDate && <span className="block text-[10px] text-slate-400">Returned: {item.actualReturnDate}</span>}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(item.assetCondition)}`}>
                                    {formatStatusLabel(item.assetCondition)}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(item.allocationStatus)}`}>
                                    {formatStatusLabel(item.allocationStatus)}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right space-x-2">
                                  {canAllocate && (item.allocationStatus === 'ACTIVE' || item.allocationStatus === 'RETURN_REQUESTED') && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const match = allocations.find((a) => a.id === item.allocationId);
                                        if (match) {
                                          setReturningAlloc(match);
                                          setRetCond(match.returnRequestCondition || item.assetCondition || 'GOOD');
                                          setRetNotes(match.returnRequestNotes || '');
                                          setRetRequiresMaintenance(false);
                                        }
                                      }}
                                      className="px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold text-[11px]"
                                    >
                                      Return
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHistAssetId(item.assetId);
                                      setTab('history');
                                    }}
                                    className="px-2 py-1 rounded border border-slate-200 bg-white text-slate-700 font-medium text-[11px]"
                                  >
                                    History
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. DAMAGES (Separated from Maintenance & Repairs) */}
      {tab === 'damages' && (
        <div className="space-y-5">
          {canMaint && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!dmgAssetId || !dmgDesc.trim()) return;
                setDmgSubmitting(true);
                try {
                  await assetsApi.reportDamage(
                    {
                      assetId: dmgAssetId,
                      membershipId: dmgEmpId || undefined,
                      damageDescription: dmgDesc.trim(),
                      inspectionDate: dmgDate || undefined,
                      severity: dmgSeverity,
                      employeeLiable: dmgLiable,
                      estimatedRecoveryAmount: dmgLiable ? Number(dmgEstRecovery) || 0 : 0,
                    },
                    dmgEvidence
                  );
                  onNotify('success', 'Asset damage registered');
                  setDmgAssetId('');
                  setDmgEmpId('');
                  setDmgDesc('');
                  setDmgLiable(false);
                  setDmgEstRecovery('0');
                  setDmgEvidence(null);
                  await loadAll();
                } catch (err: unknown) {
                  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                  onNotify('error', msg || 'Failed to report damage');
                } finally {
                  setDmgSubmitting(false);
                }
              }}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900">Register Asset Damage</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select required value={dmgAssetId} onChange={(e) => setDmgAssetId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="">Select Asset *</option>
                  {assets.filter((a) => a.status !== 'RETIRED').map((a) => (
                    <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>
                  ))}
                </select>
                <select value={dmgEmpId} onChange={(e) => setDmgEmpId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="">Employee (Optional)</option>
                  {employees.map((e) => (
                    <option key={e.membershipId} value={e.membershipId}>{e.fullName}</option>
                  ))}
                </select>
                <select value={dmgSeverity} onChange={(e) => setDmgSeverity(e.target.value as DamageSeverity)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="LOW">Low Severity</option>
                  <option value="MEDIUM">Medium Severity</option>
                  <option value="HIGH">High Severity</option>
                  <option value="CRITICAL">Critical Severity</option>
                </select>
                <input type="date" value={dmgDate} onChange={(e) => setDmgDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <textarea required rows={2} value={dmgDesc} onChange={(e) => setDmgDesc(e.target.value)} placeholder="Damage description *" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <input type="checkbox" checked={dmgLiable} onChange={(e) => setDmgLiable(e.target.checked)} />
                    Employee Liable
                  </label>
                  {dmgLiable && (
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={dmgEstRecovery}
                      onChange={(e) => setDmgEstRecovery(e.target.value)}
                      placeholder="Est. Recovery (₹)"
                      className="w-36 rounded-lg border border-slate-300 px-2.5 py-1.5"
                    />
                  )}
                  <input type="file" accept="image/*,.pdf" onChange={(e) => setDmgEvidence(e.target.files?.[0] || null)} className="text-[11px] text-slate-600" />
                </div>
                <button type="submit" disabled={dmgSubmitting} className="px-4 py-2 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 disabled:opacity-50">
                  {dmgSubmitting ? 'Saving...' : 'Report Damage'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input value={dmgSearch} onChange={(e) => setDmgSearch(e.target.value)} placeholder="Search damage code, asset, employee..." className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2" />
            </div>
            <select value={dmgStatusFilter} onChange={(e) => setDmgStatusFilter(e.target.value as '' | DamageStatus)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="">All Damage Statuses</option>
              <option value="REPORTED">Reported</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="APPROVED">Approved</option>
              <option value="SENT_FOR_REPAIR">Sent for Repair</option>
              <option value="REPAIRED">Repaired</option>
              <option value="WRITTEN_OFF">Written Off</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {damages.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No asset damages recorded.</div>
            ) : (
              damages.map((d) => (
                <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      <span className="font-mono text-rose-700">{d.damageCode}</span>
                      <span>· {d.assetCode} — {d.assetName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(d.status)}`}>
                        {formatStatusLabel(d.status)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px]">{d.severity}</span>
                    </div>
                    <p className="text-slate-600">{d.damageDescription}</p>
                    <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                      <span>Inspected: {d.inspectionDate}</span>
                      {d.employeeName && <span>Employee: <strong>{d.employeeName}</strong></span>}
                      {d.employeeLiable && (
                        <span>
                          Recovery: <strong className="text-rose-700">₹{(d.approvedRecoveryAmount || d.estimatedRecoveryAmount || 0).toLocaleString()}</strong> ({formatStatusLabel(d.recoveryStatus)})
                        </span>
                      )}
                      {d.evidenceFilename && (
                        <button
                          type="button"
                          onClick={async () => {
                            const blob = await assetsApi.downloadDamageEvidence(d.id);
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = d.evidenceFilename || 'damage-evidence';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="text-brand-600 underline inline-flex items-center gap-1"
                        >
                          <Download className="h-3 w-3" /> {d.evidenceFilename}
                        </button>
                      )}
                    </div>
                  </div>
                  {canMaint && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAssessTarget(d);
                          setAssessStatus(d.status);
                          setAssessLiable(d.employeeLiable);
                          setAssessEstAmt(String(d.estimatedRecoveryAmount ?? 0));
                          setAssessAppAmt(String(d.approvedRecoveryAmount || d.estimatedRecoveryAmount || 0));
                          setAssessNotes(d.liabilityNotes || '');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Assess Liability
                      </button>
                      {d.employeeLiable && d.recoveryStatus === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayDmgTarget(d);
                            setPayDmgMethod('DIRECT_PAYMENT');
                            setPayDmgRef('');
                            setPayDmgNotes('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          Record Payment
                        </button>
                      )}
                      {d.status !== 'SENT_FOR_REPAIR' && d.status !== 'REPAIRED' && d.status !== 'WRITTEN_OFF' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRepairTarget(d);
                            setRepVendor('');
                            setRepContact('');
                            setRepDesc(d.damageDescription);
                            setRepCost('0');
                            setRepExpectedDate('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                        >
                          Send for Repair
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 6. MAINTENANCE & REPAIRS */}
      {tab === 'maintenance' && (
        <div className="space-y-5">
          {canMaint && (
            <form onSubmit={(e) => void handleCreateMaintenance(e)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Log Asset Maintenance / Damage</h3>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Asset Category</label>
                  <select
                    value={mCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value as AssetCategory | '';
                      setMCategory(nextCat);
                      if (nextCat && mAssetId) {
                        const cur = assets.find((a) => a.id === mAssetId);
                        if (cur && cur.category !== nextCat) setMAssetId('');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">All Categories</option>
                    {Array.from(new Set([...CATEGORIES, ...assets.map((a) => a.category)])).map((c) => (
                      <option key={c} value={c}>{formatStatusLabel(c)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Asset *</label>
                  <select
                    required
                    value={mAssetId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMAssetId(nextId);
                      const chosen = assets.find((a) => a.id === nextId);
                      if (chosen) setMCategory(chosen.category);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">Select Asset *</option>
                    {assets
                      .filter((a) => a.status !== 'ALLOCATED' && a.status !== 'RETIRED')
                      .filter((a) => !mCategory || a.category === mCategory)
                      .map((a) => (
                        <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Maintenance Type</label>
                  <select value={mType} onChange={(e) => setMType(e.target.value as MaintenanceType)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                    <option value="REPAIR">Repair</option>
                    <option value="DAMAGE">Damage Report</option>
                    <option value="PREVENTIVE">Preventive Maintenance</option>
                    <option value="UPGRADE">Upgrade</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Service Vendor</label>
                  <input value={mVendor} onChange={(e) => setMVendor(e.target.value)} placeholder="Service Vendor" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Estimated Cost (₹)</label>
                  <input type="number" step="0.01" value={mCost} onChange={(e) => setMCost(e.target.value)} placeholder="Estimated Cost (₹)" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="flex gap-3">
                <input required value={mIssue} onChange={(e) => setMIssue(e.target.value)} placeholder="Issue description *" className="flex-1 rounded-lg border border-slate-300 px-3 py-2" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white font-semibold">Log Maintenance</button>
              </div>
            </form>
          )}

          {/* Maintenance Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 text-xs">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={mFilterSearch}
                onChange={(e) => setMFilterSearch(e.target.value)}
                placeholder="Search by Asset ID, name, issue, or vendor..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2"
              />
            </div>
            <select
              value={mFilterCat}
              onChange={(e) => setMFilterCat(e.target.value as AssetCategory | '')}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">All Categories</option>
              {Array.from(new Set([...categoryOptions.map((c) => c.code), ...assets.map((a) => a.category)])).map((c) => {
                const match = categoryOptions.find((opt) => opt.code === c);
                return (
                  <option key={c} value={c}>
                    {match ? match.name : formatStatusLabel(c)}
                  </option>
                );
              })}
            </select>
            <select
              value={mFilterStatus}
              onChange={(e) => setMFilterStatus(e.target.value as MaintenanceStatus | '')}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_DISPATCH">Pending Dispatch</option>
              <option value="SENT_TO_VENDOR">Sent to Vendor</option>
              <option value="UNDER_REPAIR">Under Repair</option>
              <option value="REPAIRED">Repaired</option>
              <option value="RETURNED">Returned</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {(() => {
              const filteredMaint = maintenance.filter((m) => {
                const resolvedCat = m.assetCategory || assets.find((a) => a.id === m.assetId)?.category;
                if (mFilterCat && resolvedCat !== mFilterCat) return false;
                if (mFilterStatus && m.status !== mFilterStatus) return false;
                if (mFilterSearch.trim()) {
                  const q = mFilterSearch.trim().toLowerCase();
                  const hay = `${m.assetCode} ${m.assetName} ${m.issueDescription} ${m.vendor || ''}`.toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              });
              if (filteredMaint.length === 0) {
                return <div className="p-8 text-center text-sm text-slate-400">No maintenance records found matching your filters.</div>;
              }
              return filteredMaint.map((m) => {
                const resolvedCat = m.assetCategory || assets.find((a) => a.id === m.assetId)?.category;
                return (
                <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      <span className="font-mono">{m.assetCode}</span> · {m.assetName} ({m.maintenanceType})
                      {resolvedCat && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold">
                          {formatStatusLabel(resolvedCat)}
                        </span>
                      )}
                      {m.damageId && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                          From Damage Assessment
                        </span>
                      )}
                    </div>
                    <div className="text-slate-600">{m.issueDescription}</div>
                    <div className="text-slate-400 flex flex-wrap gap-3">
                      <span>Reported: {m.reportedDate}</span>
                      <span>Est. Cost: ₹{(m.cost || 0).toLocaleString()}</span>
                      {(m.finalCost ?? 0) > 0 && <span>Final Cost: ₹{(m.finalCost || 0).toLocaleString()}</span>}
                      {m.vendor && <span>Vendor: <strong>{m.vendor}</strong>{m.vendorContact ? ` (${m.vendorContact})` : ''}</span>}
                      {m.expectedCompletionDate && <span>Expected: {m.expectedCompletionDate}</span>}
                    </div>
                    {m.documents && m.documents.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.documents.map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={async () => {
                              const blob = await assetsApi.downloadMaintenanceDocument(doc.id);
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = doc.filename;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-medium inline-flex items-center gap-1"
                          >
                            <Download className="h-3 w-3 text-brand-600" /> {doc.documentType}: {doc.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold ${getStatusBadgeClass(m.status)}`}>
                      {formatStatusLabel(m.status)}
                    </span>
                    {canMaint && (
                      <button
                        type="button"
                        onClick={() => {
                          setMaintDocTargetId(m.id);
                          setMaintDocType('QUOTATION');
                          setMaintDocTitle('');
                          setMaintDocFile(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Upload className="h-3 w-3" /> Upload Doc
                      </button>
                    )}
                    {canMaint && !['COMPLETED', 'REPAIRED', 'RETURNED', 'CANCELLED'].includes(m.status) && (
                      <>
                        <select
                          value={m.status}
                          onChange={(e) =>
                            void assetsApi
                              .resolveMaintenance(m.id, { status: e.target.value as MaintenanceStatus })
                              .then(() => {
                                onNotify('success', `Repair status updated to ${formatStatusLabel(e.target.value)}`);
                                void loadAll();
                              })
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1.5 bg-white text-[11px] font-medium"
                        >
                          <option value="PENDING_DISPATCH">Pending Dispatch</option>
                          <option value="SENT_TO_VENDOR">Sent to Vendor</option>
                          <option value="UNDER_REPAIR">Under Repair</option>
                          <option value="REPAIRED">Repaired</option>
                          <option value="RETURNED">Returned</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            void assetsApi
                              .resolveMaintenance(m.id, {
                                status: 'RETURNED',
                                resultingCondition: 'GOOD',
                                resolutionNotes: 'Completed repair and returned to stock',
                              })
                              .then(() => {
                                onNotify('success', 'Repair completed; asset is now Available');
                                void loadAll();
                              })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete &amp; Return
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
              });
            })()}
          </div>
        </div>
      )}

      {/* 6. ASSET HISTORY */}
      {tab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-700">Filter by Asset:</span>
            <select value={histAssetId} onChange={(e) => setHistAssetId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white min-w-[240px]">
              <option value="">All Assets</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>
              ))}
            </select>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {history.map((h) => (
              <div key={h.id} className="p-4 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-slate-900">{h.assetCode}</span> ·{' '}
                  <span className="font-semibold text-brand-700">{h.action}</span> — {h.details}
                </div>
                <div className="text-slate-400">
                  {h.actorName || 'System'} · {new Date(h.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. DYNAMIC ASSET CATEGORIES */}
      {tab === 'categories' && (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={(e) => void handleCreateCategory(e)} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-end gap-3 text-xs">
              <div className="flex-1 min-w-[220px]">
                <label className="block font-semibold text-slate-700 mb-1">New Custom Asset Category Name *</label>
                <input
                  required
                  maxLength={100}
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. T-Shirt, Hoodies, Uniform, ID Card, Headphones, Safety Equipment"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={savingCat}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" /> {savingCat ? 'Adding...' : 'Add Category'}
              </button>
            </form>
          )}

          <ScrollableTableWrapper className="bg-white rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Category Name</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Assets Count</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">{cat.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{cat.code}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{cat.assetCount}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${cat.systemDefault ? 'bg-slate-100 text-slate-700' : 'bg-indigo-50 text-indigo-700'}`}>
                        {cat.systemDefault ? 'Default' : 'Custom'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{new Date(cat.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(cat);
                              setEditCatName(cat.name);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingCat(cat);
                              const fallback = categories.find((other) => other.id !== cat.id);
                              setReassignCatCode(fallback ? fallback.code : '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableWrapper>
        </div>
      )}

      {/* Add/Edit Asset Modal */}
      {assetModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">{editingAsset ? `Edit Asset (${editingAsset.assetCode})` : 'Add New Asset'}</h3>
            <form onSubmit={(e) => void handleSaveAsset(e)} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={aName} onChange={(e) => setAName(e.target.value)} placeholder="Asset Name * (e.g. MacBook Pro 14)" className="rounded-lg border border-slate-300 px-3 py-2" />
                <select value={aCat} onChange={(e) => setACat(e.target.value as AssetCategory)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  {categoryOptions.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </select>
                <input value={aBrand} onChange={(e) => setABrand(e.target.value)} placeholder="Brand (e.g. Apple, Dell)" className="rounded-lg border border-slate-300 px-3 py-2" />
                <input value={aModel} onChange={(e) => setAModel(e.target.value)} placeholder="Model" className="rounded-lg border border-slate-300 px-3 py-2" />
                <input value={aSerial} onChange={(e) => setASerial(e.target.value)} placeholder="Serial Number" className="rounded-lg border border-slate-300 px-3 py-2" />
                <input value={aVendor} onChange={(e) => setAVendor(e.target.value)} placeholder="Vendor / Supplier" className="rounded-lg border border-slate-300 px-3 py-2" />
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Purchase Date</label>
                  <input type="date" value={aPurchaseDate} onChange={(e) => setAPurchaseDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Warranty Expiry Date</label>
                  <input type="date" value={aWarranty} onChange={(e) => setAWarranty(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Purchase Cost (₹)</label>
                  <input type="number" step="0.01" value={aCost} onChange={(e) => setACost(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Condition</label>
                  <select value={aCond} onChange={(e) => setACond(e.target.value as AssetCondition)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                    {CONDITIONS.map((c) => <option key={c} value={c}>{formatStatusLabel(c)}</option>)}
                  </select>
                </div>
                {editingAsset && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
                    <select
                      value={aStatus}
                      disabled={editingAsset.status === 'ALLOCATED' || editingAsset.status === 'RESERVED'}
                      onChange={(e) => setAStatus(e.target.value as AssetStatus)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      {(['AVAILABLE', 'UNDER_MAINTENANCE', 'DAMAGED', 'RETIRED'] as AssetStatus[]).map((s) => (
                        <option key={s} value={s}>{formatStatusLabel(s)}</option>
                      ))}
                      {(editingAsset.status === 'ALLOCATED' || editingAsset.status === 'RESERVED') && (
                        <option value={editingAsset.status}>{formatStatusLabel(editingAsset.status)}</option>
                      )}
                    </select>
                  </div>
                )}
              </div>
              <textarea rows={2} value={aDesc} onChange={(e) => setADesc(e.target.value)} placeholder="Description / specs" className="w-full rounded-lg border border-slate-300 p-2.5" />
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invoice / Purchase Document (optional: PDF, JPG, PNG)</label>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setAInvoice(e.target.files?.[0] || null)} className="text-xs" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAssetModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold">Save Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {returningAlloc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Return Asset ({returningAlloc.assetCode})</h3>
            <form onSubmit={(e) => void handleReturn(e)} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Condition at Return</label>
                <select value={retCond} onChange={(e) => setRetCond(e.target.value as AssetCondition)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  {CONDITIONS.map((c) => <option key={c} value={c}>{formatStatusLabel(c)}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={retRequiresMaintenance}
                  onChange={(e) => setRetRequiresMaintenance(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Requires Maintenance / Inspection (mark as Under Maintenance instead of Available)</span>
              </label>
              <textarea rows={2} value={retNotes} onChange={(e) => setRetNotes(e.target.value)} placeholder="Return notes..." className="w-full rounded-lg border border-slate-300 p-2.5" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReturningAlloc(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Confirm Return</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Modal */}
      {transferAlloc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Transfer Asset ({transferAlloc.assetCode})</h3>
            <form onSubmit={(e) => void handleTransfer(e)} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Employee *</label>
                <select required value={xferTargetEmpId} onChange={(e) => setXferTargetEmpId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="">Select Employee...</option>
                  {employees
                    .filter((e) => e.membershipId !== transferAlloc.membershipId && (e.employmentStatus || '').toUpperCase() !== 'EXITED' && (!e.membershipStatus || e.membershipStatus.toUpperCase() === 'ACTIVE'))
                    .map((e) => (
                      <option key={e.membershipId} value={e.membershipId}>{e.fullName}</option>
                    ))}
                </select>
              </div>
              <textarea rows={2} value={xferNotes} onChange={(e) => setXferNotes(e.target.value)} placeholder="Transfer notes..." className="w-full rounded-lg border border-slate-300 p-2.5" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTransferAlloc(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">Confirm Transfer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Availability Breakdown Detail Modal */}
      {selectedCategorySummary && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl border border-slate-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {formatStatusLabel(selectedCategorySummary.category)} — Category Breakdown
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Complete inventory, allocation, and maintenance details for this category
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCategorySummary(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              {/* Category KPI Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Total Assets', value: selectedCategorySummary.total, cls: 'text-slate-900 bg-slate-50 border-slate-200' },
                  { label: 'Available', value: selectedCategorySummary.available, cls: 'text-emerald-700 bg-emerald-50/70 border-emerald-200' },
                  { label: 'Allocated', value: selectedCategorySummary.allocated, cls: 'text-indigo-700 bg-indigo-50/70 border-indigo-200' },
                  { label: 'Maintenance', value: selectedCategorySummary.maintenance, cls: 'text-amber-700 bg-amber-50/70 border-amber-200' },
                  { label: 'Damaged / Retired', value: selectedCategorySummary.damaged + selectedCategorySummary.retired, cls: 'text-rose-700 bg-rose-50/70 border-rose-200' },
                ].map((k) => (
                  <div key={k.label} className={`rounded-xl border p-3 ${k.cls}`}>
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{k.label}</div>
                    <div className="text-xl font-bold mt-0.5">{k.value}</div>
                  </div>
                ))}
              </div>

              {/* Search, Filter & Sort Controls */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="Search by Asset ID, name, brand, model, serial, or employee..."
                    className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2"
                  />
                </div>
                <select
                  value={catStatusFilter}
                  onChange={(e) => setCatStatusFilter(e.target.value as AssetStatus | '')}
                  className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="">All Statuses</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{formatStatusLabel(s)}</option>
                  ))}
                </select>
                <select
                  value={catSortBy}
                  onChange={(e) => setCatSortBy(e.target.value as 'code' | 'name' | 'status' | 'purchaseDate')}
                  className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="code">Sort: Asset ID</option>
                  <option value="name">Sort: Asset Name</option>
                  <option value="status">Sort: Status</option>
                  <option value="purchaseDate">Sort: Purchase Date</option>
                </select>
              </div>

              {/* Individual Assets Table */}
              {categoryModalLoading ? (
                <div className="py-10 text-center text-slate-500">Loading category assets...</div>
              ) : (() => {
                const filtered = categoryAssets
                  .filter((a) => !catStatusFilter || a.status === catStatusFilter)
                  .filter((a) => {
                    if (!catSearch.trim()) return true;
                    const q = catSearch.trim().toLowerCase();
                    const hay = `${a.assetCode} ${a.name} ${a.brand || ''} ${a.model || ''} ${a.serialNumber || ''} ${a.allocatedToName || ''}`.toLowerCase();
                    return hay.includes(q);
                  })
                  .sort((a, b) => {
                    if (catSortBy === 'name') return a.name.localeCompare(b.name);
                    if (catSortBy === 'status') return a.status.localeCompare(b.status);
                    if (catSortBy === 'purchaseDate') return (b.purchaseDate || '').localeCompare(a.purchaseDate || '');
                    return a.assetCode.localeCompare(b.assetCode);
                  });

                if (filtered.length === 0) {
                  return <div className="py-10 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">No assets found in this category matching your filters.</div>;
                }

                return (
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="px-3 py-2.5">Asset ID &amp; Name</th>
                          <th className="px-3 py-2.5">Brand / Model / Serial</th>
                          <th className="px-3 py-2.5">Status &amp; Availability</th>
                          <th className="px-3 py-2.5">Assigned Employee</th>
                          <th className="px-3 py-2.5">Purchase / Alloc Date</th>
                          <th className="px-3 py-2.5">Maintenance Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filtered.map((a) => {
                          const activeMaint = maintenance.find((m) => m.assetId === a.id && (m.status === 'OPEN' || m.status === 'IN_PROGRESS'));
                          return (
                            <tr key={a.id} className="hover:bg-slate-50/60">
                              <td className="px-3 py-2.5">
                                <div className="font-mono font-semibold text-slate-800">{a.assetCode}</div>
                                <div className="font-medium text-slate-900">{a.name}</div>
                                <div className="text-[10px] text-slate-400">{formatStatusLabel(a.category)}</div>
                              </td>
                              <td className="px-3 py-2.5 text-slate-600">
                                <div>{[a.brand, a.model].filter(Boolean).join(' ') || '—'}</div>
                                <div className="font-mono text-[10px] text-slate-400">SN: {a.serialNumber || '—'}</div>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(a.status)}`}>
                                  {formatStatusLabel(a.status)}
                                </span>
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  {a.status === 'AVAILABLE' ? 'Ready for allocation' : `Cond: ${formatStatusLabel(a.condition)}`}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                {a.allocatedToName ? (
                                  <div>
                                    <div className="font-medium text-slate-800">{a.allocatedToName}</div>
                                    {a.allocatedToEmployeeId && <div className="font-mono text-[10px] text-slate-400">{a.allocatedToEmployeeId}</div>}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                                <div>Pur: {a.purchaseDate || '—'}</div>
                                {a.allocationDate && <div className="text-[10px] text-indigo-600">Alloc: {a.allocationDate}</div>}
                              </td>
                              <td className="px-3 py-2.5">
                                {activeMaint ? (
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(activeMaint.status)}`}>
                                    {formatStatusLabel(activeMaint.status)} ({activeMaint.maintenanceType})
                                  </span>
                                ) : a.status === 'UNDER_MAINTENANCE' ? (
                                  <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                                    Under Maintenance
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCategorySummary(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Category Modal */}
      {editingCat && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setEditingCat(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleUpdateCategory(e)}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Edit Asset Category</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
              <input
                required
                maxLength={100}
                value={editCatName}
                onChange={(e) => setEditCatName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingCat(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700">
                Save Category
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Category Modal (with reassignment if assets exist) */}
      {deletingCat && deletingCat.assetCount > 0 ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setDeletingCat(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-slate-900">Reassign &amp; Delete Category</h3>
            <p className="text-xs text-slate-600">
              Category <strong>{deletingCat.name}</strong> currently has <strong>{deletingCat.assetCount}</strong> asset(s).
              Select a target category to reassign those assets before deleting:
            </p>
            <select
              value={reassignCatCode}
              onChange={(e) => setReassignCatCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {categories
                .filter((c) => c.id !== deletingCat.id)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingCat(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button
                type="button"
                disabled={busyDeleteCat || !reassignCatCode}
                onClick={() => void handleConfirmDeleteCategory()}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
              >
                {busyDeleteCat ? 'Deleting...' : 'Reassign & Delete'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <ConfirmDeleteModal
          open={Boolean(deletingCat)}
          title="Delete Asset Category"
          message={`Are you sure you want to delete the "${deletingCat?.name}" asset category?`}
          confirmLabel="Confirm Delete"
          busy={busyDeleteCat}
          onCancel={() => setDeletingCat(null)}
          onConfirm={() => void handleConfirmDeleteCategory()}
        />
      )}

      {/* Assess Damage & Liability Modal */}
      {assessTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setAssessTarget(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await assetsApi.assessDamage(assessTarget.id, {
                  status: assessStatus,
                  employeeLiable: assessLiable,
                  estimatedRecoveryAmount: Number(assessEstAmt) || 0,
                  approvedRecoveryAmount: Number(assessAppAmt) || 0,
                  liabilityNotes: assessNotes.trim() || undefined,
                });
                onNotify('success', 'Damage assessment saved');
                setAssessTarget(null);
                await loadAll();
              } catch {
                onNotify('error', 'Failed to save damage assessment');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-3 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-slate-900">Assess Damage: {assessTarget.damageCode}</h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Damage Status</label>
              <select value={assessStatus} onChange={(e) => setAssessStatus(e.target.value as DamageStatus)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="REPORTED">Reported</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="APPROVED">Approved</option>
                <option value="WRITTEN_OFF">Written Off</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <input type="checkbox" checked={assessLiable} onChange={(e) => setAssessLiable(e.target.checked)} />
              Chargeable to Employee (Asset Recovery)
            </label>
            {assessLiable && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Est. Recovery (₹)</label>
                  <input type="number" min={0} step="0.01" value={assessEstAmt} onChange={(e) => setAssessEstAmt(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Approved Recovery (₹)</label>
                  <input type="number" min={0} step="0.01" value={assessAppAmt} onChange={(e) => setAssessAppAmt(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
            )}
            <textarea rows={2} value={assessNotes} onChange={(e) => setAssessNotes(e.target.value)} placeholder="Assessment / liability notes..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssessTarget(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">Save Assessment</button>
            </div>
          </form>
        </div>
      )}

      {/* Pay Damage Recovery Modal */}
      {payDmgTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setPayDmgTarget(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await assetsApi.payDamageRecovery(payDmgTarget.id, {
                  paymentMethod: payDmgMethod,
                  paymentReference: payDmgRef.trim(),
                  notes: payDmgNotes.trim() || undefined,
                });
                onNotify('success', 'Recovery payment recorded');
                setPayDmgTarget(null);
                await loadAll();
              } catch {
                onNotify('error', 'Failed to record recovery payment');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-3 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-slate-900">Record Recovery Payment ({payDmgTarget.damageCode})</h3>
            <p className="text-slate-600">Approved Recovery Amount: <strong>₹{payDmgTarget.approvedRecoveryAmount.toLocaleString()}</strong></p>
            <select value={payDmgMethod} onChange={(e) => setPayDmgMethod(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="DIRECT_PAYMENT">Direct Payment</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CASH">Cash</option>
            </select>
            <input required value={payDmgRef} onChange={(e) => setPayDmgRef(e.target.value)} placeholder="Payment Reference *" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <input value={payDmgNotes} onChange={(e) => setPayDmgNotes(e.target.value)} placeholder="Notes (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayDmgTarget(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700">Confirm Payment</button>
            </div>
          </form>
        </div>
      )}

      {/* Send for Repair Modal */}
      {repairTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setRepairTarget(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await assetsApi.sendDamageForRepair(repairTarget.id, {
                  vendor: repVendor.trim(),
                  vendorContact: repContact.trim() || undefined,
                  repairDescription: repDesc.trim(),
                  estimatedCost: Number(repCost) || 0,
                  expectedCompletionDate: repExpectedDate || undefined,
                });
                onNotify('success', 'Asset sent for repair');
                setRepairTarget(null);
                await loadAll();
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                onNotify('error', msg || 'Failed to send asset for repair');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-3 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-slate-900">Send Asset for Repair ({repairTarget.assetCode})</h3>
            <input required value={repVendor} onChange={(e) => setRepVendor(e.target.value)} placeholder="Vendor Name *" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <input value={repContact} onChange={(e) => setRepContact(e.target.value)} placeholder="Vendor Contact (Phone / Email)" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <textarea required rows={2} value={repDesc} onChange={(e) => setRepDesc(e.target.value)} placeholder="Repair description *" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Est. Repair Cost (₹)</label>
                <input type="number" min={0} step="0.01" value={repCost} onChange={(e) => setRepCost(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expected Completion</label>
                <input type="date" value={repExpectedDate} onChange={(e) => setRepExpectedDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRepairTarget(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700">Dispatch for Repair</button>
            </div>
          </form>
        </div>
      )}

      {/* Upload Maintenance Document Modal */}
      {maintDocTargetId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setMaintDocTargetId(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!maintDocFile) return;
              try {
                await assetsApi.uploadMaintenanceDocument(maintDocTargetId, maintDocFile, maintDocType, maintDocTitle.trim() || undefined);
                onNotify('success', 'Repair document uploaded');
                setMaintDocTargetId(null);
                await loadAll();
              } catch {
                onNotify('error', 'Failed to upload repair document');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-3 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-slate-900">Upload Vendor / Repair Document</h3>
            <select value={maintDocType} onChange={(e) => setMaintDocType(e.target.value as MaintenanceDocumentType)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="QUOTATION">Vendor Quotation</option>
              <option value="INVOICE">Vendor Invoice</option>
              <option value="REPAIR_REPORT">Repair Report</option>
              <option value="OTHER">Other Document</option>
            </select>
            <input value={maintDocTitle} onChange={(e) => setMaintDocTitle(e.target.value)} placeholder="Document Title (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <input required type="file" onChange={(e) => setMaintDocFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setMaintDocTargetId(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">Upload</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
