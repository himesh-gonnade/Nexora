import React, { useCallback, useEffect, useState } from 'react';
import { UserCheck, Plus, CheckCircle2, PauseCircle, XCircle, History, Eye, Trash2 } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CompanyUser,
  Department,
  OnboardingActivityLog,
  OnboardingRecord,
  OnboardingStatus,
  OnboardingTemplate,
} from '../../types/platform';
import { getStatusBadgeClass } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  departments: Department[];
  companyUsers: CompanyUser[];
  hasPerm: (code: string) => boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const NewHiresPanel: React.FC<Props> = ({
  onboards,
  departments,
  companyUsers,
  hasPerm,
  onRefresh,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [templates, setTemplates] = useState<OnboardingTemplate[]>([]);
  const [pendingOffers, setPendingOffers] = useState<Array<{
    offerId: string;
    candidateName: string;
    candidateEmail: string;
    positionTitle: string;
    salaryOffered: string;
    startDate: string;
  }>>([]);
  const [selected, setSelected] = useState<OnboardingRecord | null>(null);
  const [history, setHistory] = useState<OnboardingActivityLog[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);

  // Edit state inside detail drawer
  const [editStartDate, setEditStartDate] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editCoordId, setEditCoordId] = useState('');
  const [editMgrId, setEditMgrId] = useState('');
  const [editTemplateId, setEditTemplateId] = useState('');
  const [holdReason, setHoldReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAux = useCallback(async () => {
    try {
      const [tpls, offers] = await Promise.all([
        platformApi.listOnboardingTemplates(),
        hasPerm('onboarding.hires.create') ? platformApi.listAcceptedOffersPendingOnboarding() : Promise.resolve([]),
      ]);
      setTemplates(tpls);
      setPendingOffers(offers);
    } catch {
      // ignore if user lacks auxiliary view perm
    }
  }, [hasPerm]);

  useEffect(() => {
    void loadAux();
  }, [loadAux]);

  const openDetail = async (rec: OnboardingRecord) => {
    setSelected(rec);
    setEditStartDate(rec.startDate);
    setEditDeptId(rec.departmentId || '');
    setEditCoordId(rec.coordinatorUserId || '');
    setEditMgrId(rec.reportingManagerId || '');
    setEditTemplateId(rec.templateId || '');
    setHoldReason(rec.holdReason || rec.cancellationReason || '');
    try {
      setHistory(await platformApi.getOnboardingHistory(rec.id));
    } catch {
      setHistory([]);
    }
  };

  const handleSaveDetails = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const updated = await platformApi.updateOnboardingHire(selected.id, {
        startDate: editStartDate || undefined,
        departmentId: editDeptId || undefined,
        coordinatorUserId: editCoordId || undefined,
        reportingManagerId: editMgrId || undefined,
        templateId: editTemplateId || undefined,
      });
      setSelected(updated);
      onNotify('success', 'New hire onboarding updated');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to update onboarding details');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusAction = async (status: OnboardingStatus, joiningConfirmed?: boolean) => {
    if (!selected) return;
    if ((status === 'ON_HOLD' || status === 'CANCELLED') && !holdReason.trim()) {
      onNotify('error', 'Please provide a reason before putting on hold or cancelling');
      return;
    }
    setBusy(true);
    try {
      const updated = await platformApi.updateOnboardingHire(selected.id, {
        status,
        reason: holdReason || undefined,
        joiningConfirmed,
      });
      setSelected(updated);
      onNotify('success', `Onboarding updated to ${status}`);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to update onboarding status');
    } finally {
      setBusy(false);
    }
  };

  const handleActivate = async (rec: OnboardingRecord) => {
    setBusy(true);
    try {
      const updated = await platformApi.activateEmployee(rec.id);
      if (selected?.id === rec.id) setSelected(updated);
      onNotify('success', `${rec.candidateName} activated in Core HR`);
      await onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to activate employee');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (rec: OnboardingRecord) => {
    if (!window.confirm(`Delete onboarding record for ${rec.candidateName}? Recruitment and Core HR records will be preserved.`)) return;
    try {
      await platformApi.deleteOnboarding(rec.id);
      if (selected?.id === rec.id) setSelected(null);
      onNotify('success', 'Onboarding record deleted');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete onboarding record');
    }
  };

  const handleImportOffer = async (offerId: string) => {
    try {
      await platformApi.importOnboardingFromOffer({ offerId });
      onNotify('success', 'Candidate imported from accepted offer');
      setShowImportModal(false);
      await Promise.all([onRefresh(), loadAux()]);
    } catch {
      onNotify('error', 'Failed to import accepted offer');
    }
  };

  const filtered = onboards.filter((r) => {
    const matchText =
      r.candidateName.toLowerCase().includes(search.toLowerCase()) ||
      r.candidateEmail.toLowerCase().includes(search.toLowerCase()) ||
      r.positionTitle.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !statusFilter || r.status === statusFilter;
    return matchText && matchStatus;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search new hires..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="NOT_STARTED">Not Started</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        {hasPerm('onboarding.hires.create') && (
          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Import Accepted Offer ({pendingOffers.length})
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Employee / New Hire</th>
              <th className="px-4 py-3">Designation & Dept</th>
              <th className="px-4 py-3">Reporting Manager</th>
              <th className="px-4 py-3">Joining Date</th>
              <th className="px-4 py-3">Onboarding Progress</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Activation</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No new hires in onboarding yet. Accepted offers from Recruitment appear here automatically.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => {
                const pendingCount = Math.max(0, rec.totalTaskCount - rec.completedTaskCount);
                return (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5">
                      <span>{rec.candidateName}</span>
                      {rec.employeeId && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                          {rec.employeeId}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{rec.officialEmail || rec.candidateEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-900">{rec.positionTitle}</div>
                    <div className="text-xs text-slate-500">{rec.departmentName || 'Unassigned'} · {rec.offeredCtc || 'N/A'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{rec.reportingManagerName || 'Unassigned'}</td>
                  <td className="px-4 py-3 text-slate-700">{rec.startDate}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-brand-600" style={{ width: `${rec.progressPercent}%` }} />
                      </div>
                      <span className="text-xs font-semibold text-slate-700">{rec.progressPercent}%</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {rec.completedTaskCount} done · {pendingCount} pending
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(rec.status)}`}>
                      {rec.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(rec.activationStatus)}`}>
                      {rec.activationStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => void openDetail(rec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> Manage
                    </button>
                    {hasPerm('onboarding.hires.delete') && (
                      <button
                        onClick={() => void handleDelete(rec)}
                        className="inline-flex items-center p-1 rounded text-rose-600 hover:bg-rose-50"
                        title="Delete onboarding record"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Import Accepted Offer Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold text-slate-900">Import Accepted Offers</h3>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-600 text-sm">Close</button>
            </div>
            {pendingOffers.length === 0 ? (
              <p className="text-sm text-slate-500">All accepted offers already have onboarding records.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {pendingOffers.map((o) => (
                  <div key={o.offerId} className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
                    <div>
                      <div className="font-medium text-sm text-slate-900">{o.candidateName}</div>
                      <div className="text-xs text-slate-500">{o.positionTitle} · {o.salaryOffered} · Start {o.startDate}</div>
                    </div>
                    <button
                      onClick={() => void handleImportOffer(o.offerId)}
                      className="px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700"
                    >
                      Start Onboarding
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detail & Lifecycle Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-2xl h-full overflow-y-auto p-6 space-y-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selected.candidateName}</h3>
                <p className="text-xs text-slate-500">
                  {selected.positionTitle} · {selected.candidateEmail} · {selected.candidatePhone || 'No phone'}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(selected.status)}`}>{selected.status}</span>
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">Stage: {selected.lifecycleStage}</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(selected.activationStatus)}`}>{selected.activationStatus}</span>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="text-sm text-slate-500 hover:text-slate-800">Close</button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Joining Date</label>
                <input type="date" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
                <select value={editDeptId} onChange={(e) => setEditDeptId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white">
                  <option value="">Unassigned</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Onboarding Coordinator</label>
                <select value={editCoordId} onChange={(e) => setEditCoordId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white">
                  <option value="">Unassigned</option>
                  {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Reporting Manager</label>
                <select value={editMgrId} onChange={(e) => setEditMgrId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white">
                  <option value="">Unassigned</option>
                  {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Onboarding Template</label>
                <select value={editTemplateId} onChange={(e) => setEditTemplateId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white">
                  <option value="">Select Template</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>

            {(hasPerm('onboarding.hires.edit') || hasPerm('onboarding.hires.assign')) && (
              <div className="flex flex-wrap gap-2">
                <button disabled={busy} onClick={() => void handleSaveDetails()} className="px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
                  Save Changes
                </button>
                {!selected.joiningConfirmed && (
                  <button disabled={busy} onClick={() => void handleStatusAction('IN_PROGRESS', true)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Joining
                  </button>
                )}
                {hasPerm('onboarding.hires.approve') && selected.activationStatus !== 'ACTIVATED' && (
                  <button disabled={busy} onClick={() => void handleActivate(selected)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700">
                    <UserCheck className="h-3.5 w-3.5" /> Activate Employee in Core HR
                  </button>
                )}
              </div>
            )}

            {hasPerm('onboarding.hires.edit') && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="block text-xs font-medium text-slate-700">Hold / Cancellation Reason</label>
                <input
                  value={holdReason}
                  onChange={(e) => setHoldReason(e.target.value)}
                  placeholder="Required if putting on hold or cancelling..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                />
                <div className="flex gap-2">
                  <button disabled={busy} onClick={() => void handleStatusAction('ON_HOLD')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-medium">
                    <PauseCircle className="h-3.5 w-3.5" /> Put On Hold
                  </button>
                  <button disabled={busy} onClick={() => void handleStatusAction('CANCELLED')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 text-xs font-medium">
                    <XCircle className="h-3.5 w-3.5" /> Cancel Onboarding
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <History className="h-4 w-4 text-slate-500" /> Onboarding History
              </h4>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No history logs yet.</p>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => (
                    <div key={h.id} className="text-xs border-l-2 border-slate-200 pl-3 py-1">
                      <div className="font-medium text-slate-800">{h.action}</div>
                      <div className="text-slate-600">{h.details}</div>
                      <div className="text-[11px] text-slate-400">{h.actorEmail} · {new Date(h.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
