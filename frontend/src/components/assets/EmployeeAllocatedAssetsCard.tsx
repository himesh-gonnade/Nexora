import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, Laptop, RotateCcw } from 'lucide-react';
import { assetsApi } from '../../api/assetsApi';
import { workforceApi } from '../../api/workforceApi';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import type { AssetAllocationItem, AssetCondition, AssetItem } from '../../types/assets';
import type { WfEmployeeOption } from '../../types/workforce';

interface Props {
  membershipId?: string;
  employeeId?: string;
  employeeEmail?: string;
  canAllocate?: boolean;
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

const CONDITIONS: AssetCondition[] = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];

export const EmployeeAllocatedAssetsCard: React.FC<Props> = ({
  membershipId,
  employeeId,
  employeeEmail,
  canAllocate = true,
  onNotify,
}) => {
  const [allocations, setAllocations] = useState<AssetAllocationItem[]>([]);
  const [assetMap, setAssetMap] = useState<Map<string, AssetItem>>(new Map());
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [resolvedMembershipId, setResolvedMembershipId] = useState<string | undefined>(membershipId);
  const [loading, setLoading] = useState(true);

  const [returningAlloc, setReturningAlloc] = useState<AssetAllocationItem | null>(null);
  const [retCond, setRetCond] = useState<AssetCondition>('GOOD');
  const [retNotes, setRetNotes] = useState('');

  const [transferAlloc, setTransferAlloc] = useState<AssetAllocationItem | null>(null);
  const [xferTargetEmpId, setXferTargetEmpId] = useState('');
  const [xferNotes, setXferNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [emps, allAssets] = await Promise.all([
        workforceApi.listEmployees().catch(() => [] as WfEmployeeOption[]),
        assetsApi.listAssets().catch(() => [] as AssetItem[]),
      ]);
      setEmployees(emps);
      const map = new Map<string, AssetItem>();
      allAssets.forEach((a) => map.set(a.id, a));
      setAssetMap(map);

      let targetMemId = membershipId;
      if (!targetMemId && (employeeId || employeeEmail)) {
        const match = emps.find(
          (e) =>
            (employeeId && e.employeeId && e.employeeId.toLowerCase() === employeeId.toLowerCase()) ||
            (employeeEmail && e.email.toLowerCase() === employeeEmail.toLowerCase())
        );
        targetMemId = match?.membershipId;
      }
      setResolvedMembershipId(targetMemId);

      if (targetMemId) {
        const list = await assetsApi.listAllocations(targetMemId);
        setAllocations(list);
      } else if (employeeId) {
        const all = await assetsApi.listAllocations();
        setAllocations(all.filter((a) => a.employeeId && a.employeeId.toLowerCase() === employeeId.toLowerCase()));
      } else {
        setAllocations([]);
      }
    } catch {
      setAllocations([]);
    } finally {
      setLoading(false);
    }
  }, [membershipId, employeeId, employeeEmail]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeAllocations = allocations.filter((a) => a.status === 'ACTIVE');
  const historyAllocations = allocations.filter((a) => a.status !== 'ACTIVE');

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returningAlloc) return;
    try {
      await assetsApi.returnAsset(returningAlloc.id, {
        conditionAtReturn: retCond,
        returnNotes: retNotes.trim() || undefined,
      });
      setReturningAlloc(null);
      setRetNotes('');
      onNotify?.('success', 'Asset returned and inventory availability updated');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify?.('error', msg || 'Failed to return asset');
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
      onNotify?.('success', 'Asset transferred to selected employee');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify?.('error', msg || 'Failed to transfer asset');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Laptop className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-bold text-slate-900">Allocated Assets ({activeAllocations.length})</h2>
        </div>
        <span className="text-xs text-slate-500">
          {resolvedMembershipId ? 'Live Asset Management sync' : 'Synced by Employee ID'}
        </span>
      </div>

      {loading ? (
        <div className="text-xs text-slate-500 py-4">Loading allocated assets...</div>
      ) : activeAllocations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
          No active assets allocated to this employee.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Asset ID</th>
                <th className="px-3 py-2.5">Asset Name</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Brand / Model</th>
                <th className="px-3 py-2.5">Serial Number</th>
                <th className="px-3 py-2.5">Allocation Date</th>
                <th className="px-3 py-2.5">Expected Return</th>
                <th className="px-3 py-2.5">Condition</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Allocated By</th>
                {canAllocate && <th className="px-3 py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeAllocations.map((al) => {
                const asset = assetMap.get(al.assetId);
                return (
                  <tr key={al.id}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">{al.assetCode}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{al.assetName}</td>
                    <td className="px-3 py-2.5">{formatStatusLabel(al.assetCategory)}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {asset ? [asset.brand, asset.model].filter(Boolean).join(' · ') || '—' : '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">{asset?.serialNumber || '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{al.allocationDate}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{al.expectedReturnDate || '—'}</td>
                    <td className="px-3 py-2.5">{al.conditionAtAllocation ? formatStatusLabel(al.conditionAtAllocation) : '—'}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(al.status)}`}>
                        Allocated
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{al.allocatedByName || 'HR'}</td>
                    {canAllocate && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReturningAlloc(al);
                              setRetCond(al.conditionAtAllocation || 'GOOD');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold"
                          >
                            <RotateCcw className="h-3 w-3" /> Return
                          </button>
                          <button
                            type="button"
                            onClick={() => setTransferAlloc(al)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 font-semibold"
                          >
                            <ArrowLeftRight className="h-3 w-3" /> Transfer
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {historyAllocations.length > 0 && (
        <div className="pt-2 space-y-2">
          <div className="text-xs font-semibold text-slate-600 uppercase">Previous Allocation History</div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {historyAllocations.map((al) => (
              <div key={al.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-slate-900">{al.assetCode}</span> · {al.assetName} — Allocated{' '}
                  {al.allocationDate}
                  {al.actualReturnDate ? ` · Closed ${al.actualReturnDate}` : ''}
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(al.status)}`}>
                  {formatStatusLabel(al.status)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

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
              <textarea rows={2} value={retNotes} onChange={(e) => setRetNotes(e.target.value)} placeholder="Return notes..." className="w-full rounded-lg border border-slate-300 p-2.5" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReturningAlloc(null)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Confirm Return</button>
              </div>
            </form>
          </div>
        </div>
      )}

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
    </div>
  );
};
