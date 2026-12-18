import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  Laptop,
  RotateCcw,
} from 'lucide-react';
import { assetsApi } from '../../api/assetsApi';
import { platformApi } from '../../api/platformApi';
import type { AssetAllocationItem, AssetCondition } from '../../types/assets';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CONDITIONS: AssetCondition[] = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'];

export const EmployeeAllocatedAssetsPanel: React.FC<Props> = ({ onNotify }) => {
  const [allocations, setAllocations] = useState<AssetAllocationItem[]>([]);
  const [isOffboarding, setIsOffboarding] = useState(false);
  const [loading, setLoading] = useState(true);

  const [detailAlloc, setDetailAlloc] = useState<AssetAllocationItem | null>(null);
  const [returnModalAlloc, setReturnModalAlloc] = useState<AssetAllocationItem | null>(null);
  const [retCond, setRetCond] = useState<AssetCondition>('GOOD');
  const [retNotes, setRetNotes] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [myAllocs, myOnboards] = await Promise.all([
        assetsApi.listMyAllocations(),
        platformApi.getMyOnboardings().catch(() => []),
      ]);
      setAllocations(myAllocs);
      const offboard = myOnboards.some((o) =>
        ['OFFBOARDING', 'OFFBOARDED', 'EXIT_INITIATED'].includes(String(o.record.status))
      );
      setIsOffboarding(offboard);
    } catch {
      onNotify('error', 'Failed to load your allocated assets');
      setAllocations([]);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeAllocations = allocations.filter(
    (a) => a.status === 'ACTIVE' || a.status === 'RESERVED' || a.status === 'RETURN_REQUESTED'
  );
  const historyAllocations = allocations.filter(
    (a) => a.status === 'RETURNED' || a.status === 'TRANSFERRED' || a.status === 'CANCELLED'
  );

  const handleRequestReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModalAlloc) return;
    setSubmittingReturn(true);
    try {
      await assetsApi.requestMyAssetReturn(returnModalAlloc.id, {
        conditionAtReturn: retCond,
        returnNotes: retNotes.trim() || undefined,
      });
      setReturnModalAlloc(null);
      setRetNotes('');
      onNotify('success', 'Asset return request submitted for HR / Asset Manager verification');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to initiate asset return');
    } finally {
      setSubmittingReturn(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading your allocated assets...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Laptop className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              My Allocated Assets ({activeAllocations.length})
            </h2>
            <p className="text-xs text-slate-500">
              View company equipment assigned to you, initiate asset returns, and track return history.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
            Active: <strong>{activeAllocations.filter((a) => a.status === 'ACTIVE').length}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-700 font-medium">
            Return Pending: <strong>{activeAllocations.filter((a) => a.status === 'RETURN_REQUESTED').length}</strong>
          </span>
        </div>
      </div>

      {isOffboarding && activeAllocations.some((a) => a.status === 'ACTIVE') && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            <strong>Offboarding Action Required:</strong> Please initiate the return of all active company assets below so HR / IT can verify and close your asset clearance.
          </span>
        </div>
      )}

      {/* Active & Pending Return Assets */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Currently Assigned Assets</h3>
        </div>
        {activeAllocations.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No company assets are currently allocated to you.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Asset Name</th>
                  <th className="px-4 py-3">Asset ID / Serial</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Allocation Date</th>
                  <th className="px-4 py-3">Condition</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeAllocations.map((al) => (
                  <tr key={al.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailAlloc(al)}
                        className="font-semibold text-indigo-700 hover:underline text-left"
                      >
                        {al.assetName}
                      </button>
                      {(al.assetBrand || al.assetModel) && (
                        <div className="text-[11px] text-slate-500">
                          {[al.assetBrand, al.assetModel].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      <div>{al.assetCode}</div>
                      {al.serialNumber && <div className="text-[11px] text-slate-500">S/N: {al.serialNumber}</div>}
                    </td>
                    <td className="px-4 py-3">{formatStatusLabel(al.assetCategory)}</td>
                    <td className="px-4 py-3">{al.allocationDate}</td>
                    <td className="px-4 py-3">
                      {formatStatusLabel(al.conditionAtAllocation || al.assetCondition || 'GOOD')}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(al.status)}`}>
                        {al.status === 'RETURN_REQUESTED' ? 'Return Requested' : formatStatusLabel(al.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate" title={al.returnRequestNotes || al.allocationNotes || ''}>
                      {al.returnRequestNotes || al.allocationNotes || '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {al.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReturnModalAlloc(al);
                            setRetCond(al.conditionAtAllocation || al.assetCondition || 'GOOD');
                            setRetNotes('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                        >
                          <RotateCcw className="h-3 w-3" /> Initiate Return
                        </button>
                      ) : al.status === 'RETURN_REQUESTED' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Awaiting HR Verification
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Allocation & Return History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center gap-2">
          <History className="h-4 w-4 text-slate-500" />
          <h3 className="text-sm font-bold text-slate-900">
            Allocation &amp; Return History ({historyAllocations.length})
          </h3>
        </div>
        {historyAllocations.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No returned or past asset allocations recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Asset</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Allocated</th>
                  <th className="px-4 py-2.5">Returned</th>
                  <th className="px-4 py-2.5">Condition at Return</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyAllocations.map((al) => (
                  <tr key={al.id}>
                    <td className="px-4 py-2.5">
                      <span className="font-mono font-semibold">{al.assetCode}</span> · {al.assetName}
                    </td>
                    <td className="px-4 py-2.5">{formatStatusLabel(al.assetCategory)}</td>
                    <td className="px-4 py-2.5">{al.allocationDate}</td>
                    <td className="px-4 py-2.5">{al.actualReturnDate || '—'}</td>
                    <td className="px-4 py-2.5">{al.conditionAtReturn ? formatStatusLabel(al.conditionAtReturn) : '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(al.status)}`}>
                        {formatStatusLabel(al.status)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{al.returnNotes || al.allocationNotes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Asset Detail Modal */}
      {detailAlloc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setDetailAlloc(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-2.5">
              <h4 className="text-sm font-bold text-slate-900">{detailAlloc.assetName}</h4>
              <button type="button" onClick={() => setDetailAlloc(null)} className="text-slate-500 hover:text-slate-800">Close</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><span className="text-slate-500 block">Asset ID</span><strong className="font-mono">{detailAlloc.assetCode}</strong></div>
              <div><span className="text-slate-500 block">Serial Number</span><strong className="font-mono">{detailAlloc.serialNumber || '—'}</strong></div>
              <div><span className="text-slate-500 block">Category</span><strong>{formatStatusLabel(detailAlloc.assetCategory)}</strong></div>
              <div><span className="text-slate-500 block">Brand / Model</span><strong>{[detailAlloc.assetBrand, detailAlloc.assetModel].filter(Boolean).join(' ') || '—'}</strong></div>
              <div><span className="text-slate-500 block">Allocation Date</span><strong>{detailAlloc.allocationDate}</strong></div>
              <div><span className="text-slate-500 block">Condition</span><strong>{formatStatusLabel(detailAlloc.conditionAtAllocation || detailAlloc.assetCondition || 'GOOD')}</strong></div>
              <div><span className="text-slate-500 block">Status</span><strong>{formatStatusLabel(detailAlloc.status)}</strong></div>
              <div><span className="text-slate-500 block">Allocated By</span><strong>{detailAlloc.allocatedByName || 'HR / IT'}</strong></div>
            </div>
            {(detailAlloc.allocationNotes || detailAlloc.returnRequestNotes) && (
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                {detailAlloc.allocationNotes && <div><strong>Allocation Notes:</strong> {detailAlloc.allocationNotes}</div>}
                {detailAlloc.returnRequestNotes && <div><strong>Return Request Notes:</strong> {detailAlloc.returnRequestNotes}</div>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Initiate Return Modal */}
      {returnModalAlloc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleRequestReturn(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Initiate Asset Return — {returnModalAlloc.assetCode} ({returnModalAlloc.assetName})
            </h3>
            <p className="text-slate-500">
              Submit a return request for this asset. HR or the Asset Manager will inspect and verify the return.
            </p>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current Asset Condition</label>
              <select
                value={retCond}
                onChange={(e) => setRetCond(e.target.value as AssetCondition)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>{formatStatusLabel(c)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Return Notes (Optional)</label>
              <textarea
                rows={3}
                value={retNotes}
                onChange={(e) => setRetNotes(e.target.value)}
                placeholder="Include handover details, accessories included (charger, bag), or any damage notes..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnModalAlloc(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReturn}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                {submittingReturn ? 'Submitting...' : 'Submit Return Request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
