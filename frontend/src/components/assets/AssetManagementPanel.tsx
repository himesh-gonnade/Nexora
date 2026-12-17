import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Download,
  History,
  Laptop,
  PackageCheck,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { assetsApi } from '../../api/assetsApi';
import { workforceApi } from '../../api/workforceApi';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import { ASSET_CATEGORIES, CategoryAssetSelector } from './CategoryAssetSelector';
import type {
  AssetAllocationItem,
  AssetCategory,
  AssetCondition,
  AssetDashboard,
  AssetHistoryItem,
  AssetItem,
  AssetMaintenanceItem,
  AssetStatus,
  MaintenanceType,
} from '../../types/assets';
import type { WfEmployeeOption } from '../../types/workforce';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CATEGORIES: AssetCategory[] = ASSET_CATEGORIES;

const CONDITIONS: AssetCondition[] = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];
const STATUSES: AssetStatus[] = ['AVAILABLE', 'RESERVED', 'ALLOCATED', 'UNDER_MAINTENANCE', 'DAMAGED', 'RETIRED'];

export const AssetManagementPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const canManage = hasPerm('assets.manage');
  const canAllocate = hasPerm('assets.allocate') || canManage;
  const canMaint = hasPerm('assets.maintenance') || canManage;

  const [tab, setTab] = useState<'overview' | 'all' | 'allocation' | 'employee' | 'maintenance' | 'history'>('overview');
  const [dashboard, setDashboard] = useState<AssetDashboard | null>(null);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [allocations, setAllocations] = useState<AssetAllocationItem[]>([]);
  const [maintenance, setMaintenance] = useState<AssetMaintenanceItem[]>([]);
  const [history, setHistory] = useState<AssetHistoryItem[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);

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

  // Maintenance Form
  const [mAssetId, setMAssetId] = useState('');
  const [mType, setMType] = useState<MaintenanceType>('REPAIR');
  const [mIssue, setMIssue] = useState('');
  const [mVendor, setMVendor] = useState('');
  const [mCost, setMCost] = useState('0');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, list, allocs, maint, hist, emps] = await Promise.all([
        assetsApi.getDashboard(),
        assetsApi.listAssets({
          search: search || undefined,
          category: (fCat as AssetCategory) || undefined,
          condition: (fCond as AssetCondition) || undefined,
          status: (fStatus as AssetStatus) || undefined,
        }),
        assetsApi.listAllocations(),
        assetsApi.listMaintenance(),
        assetsApi.listHistory(histAssetId || undefined),
        workforceApi.listEmployees().catch(() => []),
      ]);
      setDashboard(dash);
      setAssets(list);
      setAllocations(allocs);
      setMaintenance(maint);
      setHistory(hist);
      setEmployees(emps);
    } catch {
      onNotify('error', 'Failed to load asset management data');
    } finally {
      setLoading(false);
    }
  }, [search, fCat, fCond, fStatus, histAssetId, onNotify]);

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

  const handleCreateMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mAssetId || !mIssue.trim()) return;
    try {
      await assetsApi.createMaintenance({
        assetId: mAssetId,
        maintenanceType: mType,
        issueDescription: mIssue.trim(),
        vendor: mVendor.trim() || undefined,
        cost: Number(mCost) || 0,
      });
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

  const employeeAllocations = empFilterId
    ? allocations.filter((al) => al.membershipId === empFilterId)
    : allocations.filter((al) => al.status === 'ACTIVE');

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
              { id: 'maintenance', label: '5. Maintenance & Repairs', icon: Wrench },
              { id: 'history', label: '6. Asset History', icon: History },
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
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Assets', value: dashboard.totalAssets, cls: 'text-slate-900' },
              { label: 'Allocated Assets', value: dashboard.allocatedAssets, cls: 'text-indigo-700' },
              { label: 'Available Assets', value: dashboard.availableAssets, cls: 'text-emerald-700' },
              { label: 'Under Maintenance', value: dashboard.underMaintenanceAssets, cls: 'text-amber-700' },
              { label: 'Damaged Assets', value: dashboard.damagedAssets, cls: 'text-rose-700' },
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
                    <div key={c.category} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{formatStatusLabel(c.category)}</span>
                        <span className="text-slate-600">
                          Total: <strong>{c.total}</strong> · Available: <strong className="text-emerald-700">{c.available}</strong> · Allocated:{' '}
                          <strong className="text-indigo-700">{c.allocated}</strong> · Maint: <strong>{c.maintenance}</strong>
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${availPct}%` }} title={`Available: ${c.available}`} />
                        <div className="bg-indigo-500 h-full" style={{ width: `${allocPct}%` }} title={`Allocated: ${c.allocated}`} />
                      </div>
                    </div>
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
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{formatStatusLabel(c)}</option>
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

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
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
          </div>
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
                    {employees.map((emp) => (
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

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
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
                      {canAllocate && (al.status === 'ACTIVE' || al.status === 'RESERVED') && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReturningAlloc(al);
                              setRetCond(al.conditionAtAllocation || 'GOOD');
                              setRetRequiresMaintenance(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                          >
                            <RotateCcw className="h-3 w-3" /> Return
                          </button>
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
          </div>
        </div>
      )}

      {/* 4. EMPLOYEE ASSETS */}
      {tab === 'employee' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-700">Filter by Employee:</span>
            <select value={empFilterId} onChange={(e) => setEmpFilterId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white min-w-[240px]">
              <option value="">All Employees (Currently Active Allocations)</option>
              {employees.map((e) => (
                <option key={e.membershipId} value={e.membershipId}>{e.fullName}</option>
              ))}
            </select>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {employeeAllocations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No asset allocations found for this selection.</div>
            ) : (
              employeeAllocations.map((al) => (
                <div key={al.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono">{al.assetCode}</span> — {al.assetName} ({formatStatusLabel(al.assetCategory)})
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      Employee: <strong>{al.employeeName}</strong>
                      {al.employeeId ? ` (${al.employeeId})` : ''}
                      {al.departmentName ? ` · Dept: ${al.departmentName}` : ''}
                      {` · Allocated: ${al.allocationDate}`}
                      {al.actualReturnDate ? ` · Returned: ${al.actualReturnDate}` : ''}
                    </div>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${getStatusBadgeClass(al.status)}`}>
                    {formatStatusLabel(al.status)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. MAINTENANCE & REPAIRS */}
      {tab === 'maintenance' && (
        <div className="space-y-5">
          {canMaint && (
            <form onSubmit={(e) => void handleCreateMaintenance(e)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900">Log Asset Maintenance / Damage</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select required value={mAssetId} onChange={(e) => setMAssetId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="">Select Asset *</option>
                  {assets.filter((a) => a.status !== 'ALLOCATED' && a.status !== 'RETIRED').map((a) => (
                    <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>
                  ))}
                </select>
                <select value={mType} onChange={(e) => setMType(e.target.value as MaintenanceType)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="REPAIR">Repair</option>
                  <option value="DAMAGE">Damage Report</option>
                  <option value="PREVENTIVE">Preventive Maintenance</option>
                  <option value="UPGRADE">Upgrade</option>
                </select>
                <input value={mVendor} onChange={(e) => setMVendor(e.target.value)} placeholder="Service Vendor" className="rounded-lg border border-slate-300 px-3 py-2" />
                <input type="number" step="0.01" value={mCost} onChange={(e) => setMCost(e.target.value)} placeholder="Estimated Cost (₹)" className="rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex gap-3">
                <input required value={mIssue} onChange={(e) => setMIssue(e.target.value)} placeholder="Issue description *" className="flex-1 rounded-lg border border-slate-300 px-3 py-2" />
                <button type="submit" className="px-4 py-2 rounded-lg bg-amber-600 text-white font-semibold">Log Maintenance</button>
              </div>
            </form>
          )}
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {maintenance.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No maintenance records found.</div>
            ) : (
              maintenance.map((m) => (
                <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono">{m.assetCode}</span> · {m.assetName} ({m.maintenanceType})
                    </div>
                    <div className="text-slate-600 mt-0.5">{m.issueDescription}</div>
                    <div className="text-slate-400 mt-0.5">
                      Reported: {m.reportedDate} · Cost: ₹{(m.cost || 0).toLocaleString()} {m.vendor ? `· Vendor: ${m.vendor}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full font-semibold ${getStatusBadgeClass(m.status)}`}>
                      {formatStatusLabel(m.status)}
                    </span>
                    {canMaint && (m.status === 'OPEN' || m.status === 'IN_PROGRESS') && (
                      <button
                        type="button"
                        onClick={() =>
                          void assetsApi
                            .resolveMaintenance(m.id, {
                              status: 'COMPLETED',
                              resultingCondition: 'GOOD',
                              resolutionNotes: 'Completed repair and returned to stock',
                            })
                            .then(() => {
                              onNotify('success', 'Maintenance completed; asset is now Available');
                              void loadAll();
                            })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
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

      {/* Add/Edit Asset Modal */}
      {assetModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">{editingAsset ? `Edit Asset (${editingAsset.assetCode})` : 'Add New Asset'}</h3>
            <form onSubmit={(e) => void handleSaveAsset(e)} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={aName} onChange={(e) => setAName(e.target.value)} placeholder="Asset Name * (e.g. MacBook Pro 14)" className="rounded-lg border border-slate-300 px-3 py-2" />
                <select value={aCat} onChange={(e) => setACat(e.target.value as AssetCategory)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{formatStatusLabel(c)}</option>)}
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
                  {employees.filter((e) => e.membershipId !== transferAlloc.membershipId).map((e) => (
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
    </div>
  );
};
