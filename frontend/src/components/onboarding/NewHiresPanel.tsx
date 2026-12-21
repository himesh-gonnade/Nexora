import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Search, Trash2, Users } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CompanyUser,
  Department,
  OnboardingRecord,
  OnboardingTemplate,
} from '../../types/platform';
import { formatStatusLabel, getInitials, getStatusBadgeClass } from './onboardingUtils';
import { ScrollableTableWrapper } from '../common/ScrollableTableWrapper';
import { ConfirmDeleteModal } from '../ConfirmDeleteModal';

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
  const navigate = useNavigate();
  const [directoryTab, setDirectoryTab] = useState<'onboarding' | 'awaiting'>('onboarding');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [pendingOffers, setPendingOffers] = useState<Array<{
    offerId: string;
    candidateName: string;
    candidateEmail: string;
    positionTitle: string;
    salaryOffered: string;
    startDate: string;
  }>>([]);
  const [templates, setTemplates] = useState<OnboardingTemplate[]>([]);

  // Quick Edit Details Modal (for lightweight metadata update without leaving directory)
  const [editingRec, setEditingRec] = useState<OnboardingRecord | null>(null);
  const [editStartDate, setEditStartDate] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editMgrId, setEditMgrId] = useState('');
  const [editTemplateId, setEditTemplateId] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAux = useCallback(async () => {
    try {
      const [tpls, offers] = await Promise.all([
        platformApi.listOnboardingTemplates().catch(() => []),
        hasPerm('onboarding.hires.create')
          ? platformApi.listAcceptedOffersPendingOnboarding().catch(() => [])
          : Promise.resolve([]),
      ]);
      setTemplates(tpls);
      setPendingOffers(offers);
    } catch {
      // Optional auxiliary lookups
    }
  }, [hasPerm]);

  useEffect(() => {
    void loadAux();
  }, [loadAux]);

  const openProfile = (onboardingId: string) => {
    navigate(`/dashboard/hr/onboarding/employees/${onboardingId}`);
  };

  const openEditModal = (rec: OnboardingRecord) => {
    setEditingRec(rec);
    setEditStartDate(rec.startDate);
    setEditDeptId(rec.departmentId || '');
    setEditMgrId(rec.reportingManagerId || '');
    setEditTemplateId(rec.templateId || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRec) return;
    setBusy(true);
    try {
      await platformApi.updateOnboardingHire(editingRec.id, {
        startDate: editStartDate || undefined,
        departmentId: editDeptId || undefined,
        reportingManagerId: editMgrId || undefined,
        templateId: editTemplateId || undefined,
      });
      setEditingRec(null);
      onNotify('success', 'Employee onboarding details updated');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to update onboarding details');
    } finally {
      setBusy(false);
    }
  };

  const handleImportOffer = async (offerId: string) => {
    try {
      const created = await platformApi.importOnboardingFromOffer({ offerId });
      onNotify('success', 'Onboarding profile initialized');
      await Promise.all([onRefresh(), loadAux()]);
      if (created?.id) {
        openProfile(created.id);
      }
    } catch {
      onNotify('error', 'Failed to initialize onboarding');
    }
  };

  const [deletingRecord, setDeletingRecord] = useState<OnboardingRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const handleDelete = async (rec: OnboardingRecord) => {
    setDeletingBusy(true);
    try {
      await platformApi.deleteOnboarding(rec.id);
      onNotify('success', 'Onboarding record removed');
      setDeletingRecord(null);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete onboarding record');
    } finally {
      setDeletingBusy(false);
    }
  };

  const filtered = onboards.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      r.candidateName.toLowerCase().includes(q) ||
      (r.officialEmail || r.candidateEmail).toLowerCase().includes(q) ||
      (r.employeeId || '').toLowerCase().includes(q) ||
      r.positionTitle.toLowerCase().includes(q);
    const matchStatus = !statusFilter || r.status === statusFilter;
    const matchDept = !deptFilter || r.departmentId === deptFilter;
    return matchText && matchStatus && matchDept;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">
            Employees / New Hires
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage employee conversion and track onboarding progress.
          </p>
        </div>

        {/* Underline Tabs */}
        <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setDirectoryTab('onboarding')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${
              directoryTab === 'onboarding'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Onboarding Employees ({onboards.length})
          </button>
          <button
            type="button"
            onClick={() => setDirectoryTab('awaiting')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition ${
              directoryTab === 'awaiting'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Awaiting Conversion ({pendingOffers.length})
          </button>
        </div>
      </div>

      {directoryTab === 'awaiting' ? (
        <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Accepted Offers Awaiting Conversion</h2>
              <p className="text-xs text-slate-500">Initialize onboarding or convert accepted candidates into official employee accounts.</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Candidate</th>
                  <th className="px-5 py-3">Offered Role</th>
                  <th className="px-5 py-3">Offered CTC</th>
                  <th className="px-5 py-3">Joining Date</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingOffers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center">
                      <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                      <div className="text-sm font-medium text-slate-700">No candidates awaiting conversion</div>
                      <div className="text-xs text-slate-500 mt-0.5">Accepted offers from Hiring will appear here automatically.</div>
                    </td>
                  </tr>
                ) : (
                  pendingOffers.map((po) => (
                    <tr key={po.offerId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-xs font-semibold shrink-0">
                            {getInitials(po.candidateName)}
                          </div>
                          <div>
                            <div className="font-medium text-slate-900">{po.candidateName}</div>
                            <div className="text-xs text-slate-500">{po.candidateEmail}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-800">{po.positionTitle}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">{po.salaryOffered || '—'}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">{po.startDate}</td>
                      <td className="px-5 py-3.5 text-right">
                        {hasPerm('onboarding.hires.create') && (
                          <button
                            type="button"
                            onClick={() => void handleImportOffer(po.offerId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition"
                          >
                            <Plus className="h-3.5 w-3.5" /> Initialize Onboarding
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search & Filters Bar */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, ID, email, or role..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-indigo-500"
              >
                <option value="">All Statuses</option>
                <option value="NOT_STARTED">Not Started</option>
                <option value="PENDING_EMPLOYEE">Pending Employee</option>
                <option value="PENDING_HR">Pending HR</option>
                <option value="PENDING_MANAGER">Pending Manager</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="ON_HOLD">On Hold</option>
              </select>
            </div>
          </div>

          {/* Employee Directory Table */}
          <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
            <ScrollableTableWrapper>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-3 py-3 whitespace-nowrap">Employee ID</th>
                    <th className="px-3 py-3">Role / Dept</th>
                    <th className="px-3 py-3 hidden xl:table-cell">Manager</th>
                    <th className="px-3 py-3 whitespace-nowrap">Joining</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Progress</th>
                    <th className="px-4 py-3 text-right sticky right-0 bg-slate-50 z-10 min-w-[130px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-12 text-center">
                        <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                        <div className="text-sm font-medium text-slate-700">No onboarding employees match your filters</div>
                        <div className="text-xs text-slate-500 mt-0.5">Try clearing your search or status filter.</div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((rec) => (
                      <tr
                        key={rec.id}
                        onClick={() => openProfile(rec.id)}
                        className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5 min-w-[160px]">
                            <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-xs font-semibold shrink-0">
                              {getInitials(rec.candidateName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                                {rec.candidateName}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {rec.officialEmail || rec.candidateEmail}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-mono text-slate-700 whitespace-nowrap">
                          {rec.employeeId || <span className="text-slate-400 font-sans">Pending</span>}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-medium text-slate-800">{rec.positionTitle}</div>
                          <div className="text-[11px] text-slate-500">{rec.departmentName || 'Unassigned'}</div>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-600 hidden xl:table-cell">{rec.reportingManagerName || 'Unassigned'}</td>
                        <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">{rec.startDate}</td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-medium leading-none ${getStatusBadgeClass(rec.status)}`}>
                            {formatStatusLabel(rec.status)}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2 min-w-[95px]">
                            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-indigo-600 rounded-full transition-all"
                                style={{ width: `${rec.progressPercent}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-slate-700 tabular-nums">{rec.progressPercent}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap sticky right-0 bg-white group-hover:bg-slate-50 shadow-[-6px_0_10px_-6px_rgba(0,0,0,0.08)]" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex flex-nowrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openProfile(rec.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-medium transition"
                            >
                              View Profile <ArrowRight className="h-3 w-3" />
                            </button>
                            {hasPerm('onboarding.hires.edit') && (
                              <button
                                type="button"
                                onClick={() => openEditModal(rec)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium transition"
                              >
                                Edit
                              </button>
                            )}
                            {hasPerm('onboarding.hires.delete') && (
                              <button
                                type="button"
                                onClick={() => setDeletingRecord(rec)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete onboarding record"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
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
        </div>
      )}

      {/* Lightweight Edit Details Modal */}
      {editingRec && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSaveEdit(e)} className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Edit Onboarding Details</h3>
              <p className="text-xs text-slate-500 mt-0.5">{editingRec.candidateName} · {editingRec.positionTitle}</p>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Joining Date</span>
                <input
                  type="date"
                  value={editStartDate}
                  onChange={(e) => setEditStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Department</span>
                <select
                  value={editDeptId}
                  onChange={(e) => setEditDeptId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- Unassigned --</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Reporting Manager</span>
                <select
                  value={editMgrId}
                  onChange={(e) => setEditMgrId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="">-- Unassigned --</option>
                  {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Onboarding Template</span>
                <select
                  value={editTemplateId}
                  onChange={(e) => setEditTemplateId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Company Default</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRec(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deletingRecord)}
        title="Delete Onboarding Record"
        message={`Are you sure you want to delete the onboarding record for "${deletingRecord?.candidateName}"? Candidate and Core HR records will be preserved.`}
        confirmLabel="Delete Record"
        busy={deletingBusy}
        onCancel={() => setDeletingRecord(null)}
        onConfirm={() => {
          if (deletingRecord) void handleDelete(deletingRecord);
        }}
      />
    </div>
  );
};
