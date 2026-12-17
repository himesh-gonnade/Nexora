import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Laptop, Plus, RotateCcw, Save } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import { CategoryAssetSelector } from '../assets/CategoryAssetSelector';
import type { AssetCategory, AssetCondition } from '../../types/assets';
import type { AssetAllocation, AssetAllocationStatus, ITProvisioning, OnboardingRecord } from '../../types/platform';
import { formatStatusLabel, getStatusBadgeClass } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const ItAssetAllocationPanel: React.FC<Props> = ({ onboards, hasPerm, onNotify }) => {
  const [itList, setItList] = useState<ITProvisioning[]>([]);
  const [assets, setAssets] = useState<AssetAllocation[]>([]);
  const [editingIt, setEditingIt] = useState<ITProvisioning | null>(null);

  // Asset allocation form (single source of truth: Asset Management)
  const [assetHireId, setAssetHireId] = useState('');
  const [assetCategory, setAssetCategory] = useState<AssetCategory | ''>('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [reservePending, setReservePending] = useState(false);
  const [allocNotes, setAllocNotes] = useState('');
  const [selectorResetKey, setSelectorResetKey] = useState(0);

  // Return modal
  const [returningAsset, setReturningAsset] = useState<AssetAllocation | null>(null);
  const [retCond, setRetCond] = useState<AssetCondition>('GOOD');
  const [retMaint, setRetMaint] = useState(false);
  const [retNotes, setRetNotes] = useState('');

  const load = useCallback(async () => {
    try {
      const [its, as] = await Promise.all([
        platformApi.listITProvisionings(),
        platformApi.listAssetAllocations(),
      ]);
      setItList(its);
      setAssets(as);
      if (onboards.length > 0 && !assetHireId) setAssetHireId(onboards[0].id);
    } catch {
      onNotify('error', 'Failed to load IT & Asset data');
    }
  }, [assetHireId, onboards, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveIt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIt) return;
    try {
      await platformApi.updateITProvisioning(editingIt.onboardingId, editingIt);
      setEditingIt(null);
      onNotify('success', 'IT provisioning updated');
      await load();
    } catch {
      onNotify('error', 'Failed to update IT provisioning');
    }
  };

  const handleAllocateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetHireId || !selectedAssetId) {
      onNotify('error', 'Please select a new hire, asset category, and available asset');
      return;
    }
    try {
      await platformApi.createAssetAllocation(assetHireId, {
        assetId: selectedAssetId,
        reserve: reservePending,
        notes: allocNotes.trim() || undefined,
      });
      setAssetCategory('');
      setSelectedAssetId('');
      setReservePending(false);
      setAllocNotes('');
      setSelectorResetKey((k) => k + 1);
      onNotify('success', reservePending ? 'Asset reserved in Asset Management' : 'Asset allocated and marked Assigned');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to allocate asset');
    }
  };

  const handleReturnAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningAsset) return;
    try {
      await platformApi.updateAssetStatus(returningAsset.id, {
        status: 'RETURNED',
        conditionAtReturn: retCond,
        requiresMaintenance: retMaint,
        notes: retNotes.trim() || undefined,
      });
      setReturningAsset(null);
      setRetMaint(false);
      setRetNotes('');
      setSelectorResetKey((k) => k + 1);
      onNotify('success', 'Asset returned and availability synchronized');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to return asset');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
          IT Provisioning (Corporate Email, SSO, Apps & ID Card)
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">New Hire</th>
              <th className="px-4 py-2.5">Corporate Email</th>
              <th className="px-4 py-2.5">SSO Account</th>
              <th className="px-4 py-2.5">ID Card</th>
              <th className="px-4 py-2.5">Apps & Licenses</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {itList.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No IT provisioning records yet.</td></tr>
            ) : (
              itList.map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{it.candidateName}</td>
                  <td className="px-4 py-2.5 text-xs">
                    <div>{it.corporateEmail || '—'}</div>
                    <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] ${getStatusBadgeClass(it.emailStatus)}`}>{it.emailStatus}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <div>{it.ssoAccountId || '—'}</div>
                    <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] ${getStatusBadgeClass(it.ssoStatus)}`}>{it.ssoStatus}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <div>{it.idCardNumber || '—'}</div>
                    <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] ${getStatusBadgeClass(it.idCardStatus)}`}>{it.idCardStatus}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{it.applicationAccess || it.softwareLicenses || '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {(hasPerm('onboarding.it.edit') || hasPerm('onboarding.it.create')) && (
                      <button onClick={() => setEditingIt({ ...it })} className="px-2.5 py-1 rounded border border-slate-300 text-xs hover:bg-slate-50">
                        Configure
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {(hasPerm('onboarding.it.assign') || hasPerm('onboarding.it.create')) && onboards.length > 0 && (
        <form onSubmit={(e) => void handleAllocateAsset(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Laptop className="h-4 w-4 text-brand-600" /> Allocate Hardware / Asset (Synced with Asset Management)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">New Hire *</label>
              <select value={assetHireId} onChange={(e) => setAssetHireId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white">
                {onboards.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.candidateName} {o.departmentName ? `(${o.departmentName})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Allocation Notes (Optional)</label>
              <input
                value={allocNotes}
                onChange={(e) => setAllocNotes(e.target.value)}
                placeholder="e.g. Standard onboarding workstation kit"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <CategoryAssetSelector
            key={selectorResetKey}
            selectedCategory={assetCategory}
            onCategoryChange={setAssetCategory}
            selectedAssetId={selectedAssetId}
            onAssetChange={(id) => setSelectedAssetId(id)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={reservePending}
                onChange={(e) => setReservePending(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Reserve as Pending Joining (marks asset Reserved until joining/confirmation)</span>
            </label>
            <button
              type="submit"
              disabled={!selectedAssetId}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> {reservePending ? 'Reserve Asset' : 'Allocate & Assign'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">Assigned Asset History</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">New Hire</th>
              <th className="px-4 py-2.5">Asset</th>
              <th className="px-4 py-2.5">Tag / Serial</th>
              <th className="px-4 py-2.5">Allocated On</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Acknowledged</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {assets.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No assets allocated yet.</td></tr>
            ) : (
              assets.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{a.candidateName}</div>
                    {a.departmentName && <div className="text-[11px] text-slate-500">{a.departmentName}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <div className="font-medium text-slate-900">{formatStatusLabel(a.assetType)} — {a.assetName}</div>
                    {(a.assetBrand || a.assetModel) && (
                      <div className="text-[11px] text-slate-500">{[a.assetBrand, a.assetModel].filter(Boolean).join(' ')}</div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 font-mono">{a.assetTag || '—'} / {a.serialNumber || '—'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{a.allocationDate || (a.allocatedAt ? new Date(a.allocatedAt).toLocaleDateString() : '—')}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(a.status)}`}>{formatStatusLabel(a.status)}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{a.acknowledgedAt ? new Date(a.acknowledgedAt).toLocaleDateString() : 'Pending'}</td>
                  <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                    {hasPerm('onboarding.it.edit') && (a.status === 'RESERVED' || a.status === 'REQUESTED') && (
                      <button
                        type="button"
                        onClick={() =>
                          void platformApi
                            .updateAssetStatus(a.id, { status: 'ALLOCATED' as AssetAllocationStatus })
                            .then(() => {
                              onNotify('success', 'Asset allocation confirmed');
                              void load();
                            })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-medium"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Confirm
                      </button>
                    )}
                    {hasPerm('onboarding.it.edit') && a.status !== 'RETURNED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturningAsset(a);
                          setRetCond('GOOD');
                          setRetMaint(false);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium"
                      >
                        <RotateCcw className="h-3 w-3" /> Return
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {returningAsset && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleReturnAsset(e)} className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Return Asset — {returningAsset.assetName}</h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Condition at Return</label>
              <select value={retCond} onChange={(e) => setRetCond(e.target.value as AssetCondition)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="NEW">New</option>
                <option value="GOOD">Good</option>
                <option value="FAIR">Fair</option>
                <option value="DAMAGED">Damaged</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={retMaint} onChange={(e) => setRetMaint(e.target.checked)} className="rounded border-slate-300" />
              <span>Requires Maintenance / Inspection</span>
            </label>
            <textarea rows={2} value={retNotes} onChange={(e) => setRetNotes(e.target.value)} placeholder="Return inspection notes..." className="w-full rounded-lg border border-slate-300 p-2.5" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReturningAsset(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-medium">Confirm Return</button>
            </div>
          </form>
        </div>
      )}

      {editingIt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSaveIt(e)} className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">IT Provisioning — {editingIt.candidateName}</h3>
            <div className="grid grid-cols-2 gap-3">
              <input value={editingIt.corporateEmail || ''} onChange={(e) => setEditingIt({ ...editingIt, corporateEmail: e.target.value })} placeholder="Corporate Email" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <select value={editingIt.emailStatus} onChange={(e) => setEditingIt({ ...editingIt, emailStatus: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="PENDING">Email: PENDING</option>
                <option value="PROVISIONED">Email: PROVISIONED</option>
              </select>
              <input value={editingIt.ssoAccountId || ''} onChange={(e) => setEditingIt({ ...editingIt, ssoAccountId: e.target.value })} placeholder="SSO Account ID" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <select value={editingIt.ssoStatus} onChange={(e) => setEditingIt({ ...editingIt, ssoStatus: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="PENDING">SSO: PENDING</option>
                <option value="PROVISIONED">SSO: PROVISIONED</option>
              </select>
              <input value={editingIt.idCardNumber || ''} onChange={(e) => setEditingIt({ ...editingIt, idCardNumber: e.target.value })} placeholder="ID Card Number" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <select value={editingIt.idCardStatus} onChange={(e) => setEditingIt({ ...editingIt, idCardStatus: e.target.value })} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="PENDING">ID Card: PENDING</option>
                <option value="PROVISIONED">ID Card: ISSUED</option>
              </select>
            </div>
            <input value={editingIt.applicationAccess || ''} onChange={(e) => setEditingIt({ ...editingIt, applicationAccess: e.target.value })} placeholder="Application Access (e.g. Jira, Slack, GitHub)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <input value={editingIt.softwareLicenses || ''} onChange={(e) => setEditingIt({ ...editingIt, softwareLicenses: e.target.value })} placeholder="Software Licenses (e.g. JetBrains, Office 365)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingIt(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Cancel</button>
              <button type="submit" className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">
                <Save className="h-3.5 w-3.5" /> Save Provisioning
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
