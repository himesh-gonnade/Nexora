import React, { useCallback, useEffect, useState } from 'react';
import { Laptop, Plus, Save } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { AssetAllocation, AssetAllocationStatus, ITProvisioning, OnboardingRecord } from '../../types/platform';
import { getStatusBadgeClass } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const ItAssetAllocationPanel: React.FC<Props> = ({ onboards, hasPerm, onNotify }) => {
  const [itList, setItList] = useState<ITProvisioning[]>([]);
  const [assets, setAssets] = useState<AssetAllocation[]>([]);
  const [editingIt, setEditingIt] = useState<ITProvisioning | null>(null);

  // Asset allocation form
  const [assetHireId, setAssetHireId] = useState('');
  const [assetType, setAssetType] = useState('LAPTOP');
  const [assetName, setAssetName] = useState('');
  const [assetTag, setAssetTag] = useState('');
  const [serialNumber, setSerialNumber] = useState('');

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
    if (!assetHireId || !assetName.trim()) return;
    try {
      await platformApi.createAssetAllocation(assetHireId, {
        assetType,
        assetName,
        assetTag: assetTag || undefined,
        serialNumber: serialNumber || undefined,
      });
      setAssetName('');
      setAssetTag('');
      setSerialNumber('');
      onNotify('success', 'Asset allocated to new hire');
      await load();
    } catch {
      onNotify('error', 'Failed to allocate asset');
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

      {hasPerm('onboarding.it.assign') && onboards.length > 0 && (
        <form onSubmit={(e) => void handleAllocateAsset(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Laptop className="h-4 w-4 text-brand-600" /> Allocate Hardware / Asset (Asset Management Boundary)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <select value={assetHireId} onChange={(e) => setAssetHireId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName}</option>)}
            </select>
            <select value={assetType} onChange={(e) => setAssetType(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              <option value="LAPTOP">Laptop</option>
              <option value="DESKTOP">Desktop</option>
              <option value="MONITOR">Monitor</option>
              <option value="ACCESSORIES">Accessories</option>
              <option value="ID_CARD">ID Card</option>
            </select>
            <input required value={assetName} onChange={(e) => setAssetName(e.target.value)} placeholder="Model / Asset Name" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <input value={assetTag} onChange={(e) => setAssetTag(e.target.value)} placeholder="Asset Tag" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              <Plus className="h-3.5 w-3.5" /> Allocate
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
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Acknowledged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {assets.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No assets allocated yet.</td></tr>
            ) : (
              assets.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{a.candidateName}</td>
                  <td className="px-4 py-2.5 text-xs">{a.assetType} — {a.assetName}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{a.assetTag || '—'} / {a.serialNumber || '—'}</td>
                  <td className="px-4 py-2.5">
                    {hasPerm('onboarding.it.edit') ? (
                      <select
                        value={a.status}
                        onChange={(e) => void platformApi.updateAssetStatus(a.id, { status: e.target.value as AssetAllocationStatus }).then(load)}
                        className={`rounded px-2 py-1 text-xs font-medium ${getStatusBadgeClass(a.status)}`}
                      >
                        <option value="REQUESTED">REQUESTED</option>
                        <option value="ALLOCATED">ALLOCATED</option>
                        <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
                        <option value="RETURNED">RETURNED</option>
                      </select>
                    ) : (
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(a.status)}`}>{a.status}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{a.acknowledgedAt ? new Date(a.acknowledgedAt).toLocaleDateString() : 'Pending'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
