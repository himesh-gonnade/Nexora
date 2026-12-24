import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Send,
  Settings,
  XCircle,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import { workforceApi } from '../api/workforceApi';
import { HrWorkspaceShell } from '../components/HrWorkspaceShell';
import { ScrollableTableWrapper } from '../components/common/ScrollableTableWrapper';
import { formatStatusLabel, getStatusBadgeClass } from '../components/onboarding/onboardingUtils';
import { useAuth } from '../context/AuthContext';
import type { Department } from '../types/platform';
import type { WfAttendancePolicy, WfEmployeeOption, WfLeave, WfLeaveBalance } from '../types/workforce';

export const LeaveManagementPage: React.FC = () => {
  const { user } = useAuth();
  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const canManage = perms.has('workforce.attendance.manage');
  const canViewAll = canManage || perms.has('workforce.attendance.view');

  const [viewMode, setViewMode] = useState<'my' | 'team'>(canViewAll ? 'team' : 'my');
  const [myLeaves, setMyLeaves] = useState<WfLeave[]>([]);
  const [balances, setBalances] = useState<WfLeaveBalance[]>([]);
  const [allLeaves, setAllLeaves] = useState<WfLeave[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Apply leave form
  const [leaveType, setLeaveType] = useState('PAID');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // HR/Manager filters
  const [deptFilter, setDeptFilter] = useState('');
  const [empFilter, setEmpFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Reject modal
  const [rejectModal, setRejectModal] = useState<WfLeave | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reviewing, setReviewing] = useState(false);

  // Configure Leave Quotas modal
  const [configOpen, setConfigOpen] = useState(false);
  const [policy, setPolicy] = useState<WfAttendancePolicy | null>(null);
  const [paidQuota, setPaidQuota] = useState('12');
  const [sickQuota, setSickQuota] = useState('8');
  const [casualQuota, setCasualQuota] = useState('6');
  const [savingConfig, setSavingConfig] = useState(false);

  const openConfigureModal = async () => {
    try {
      const p = await workforceApi.getPolicy();
      setPolicy(p);
      setPaidQuota(String(p.annualPaidLeaves ?? 12));
      setSickQuota(String(p.annualSickLeaves ?? 8));
      setCasualQuota(String(p.annualCasualLeaves ?? 6));
      setConfigOpen(true);
    } catch {
      setToast({ type: 'error', text: 'Failed to load leave policy settings' });
    }
  };

  const handleSaveQuotas = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await workforceApi.updatePolicy({
        ...(policy || {}),
        annualPaidLeaves: Math.max(0, Number(paidQuota) || 0),
        annualSickLeaves: Math.max(0, Number(sickQuota) || 0),
        annualCasualLeaves: Math.max(0, Number(casualQuota) || 0),
      });
      setToast({ type: 'success', text: 'Annual leave quotas updated successfully' });
      setConfigOpen(false);
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to update leave quotas' });
    } finally {
      setSavingConfig(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [mine, bals, depts, emps, team] = await Promise.all([
        workforceApi.listMyLeaves().catch(() => [] as WfLeave[]),
        workforceApi.getMyLeaveBalances().catch(() => [] as WfLeaveBalance[]),
        platformApi.listDepartments().catch(() => [] as Department[]),
        canViewAll ? workforceApi.listEmployees().catch(() => [] as WfEmployeeOption[]) : Promise.resolve([]),
        canViewAll ? workforceApi.listLeaves().catch(() => [] as WfLeave[]) : Promise.resolve([]),
      ]);
      setMyLeaves(mine);
      setBalances(bals);
      setDepartments(depts);
      setEmployees(emps);
      setAllLeaves(team);
    } catch {
      setToast({ type: 'error', text: 'Failed to load leave management data' });
    } finally {
      setLoading(false);
    }
  }, [canViewAll]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      setToast({ type: 'error', text: 'Please select start and end dates' });
      return;
    }
    if (endDate < startDate) {
      setToast({ type: 'error', text: 'End date cannot be earlier than start date' });
      return;
    }
    if (!reason.trim()) {
      setToast({ type: 'error', text: 'Please provide a reason for your leave' });
      return;
    }
    setSubmitting(true);
    try {
      await workforceApi.applyLeave({
        startDate,
        endDate,
        leaveType,
        reason: reason.trim(),
      });
      setToast({ type: 'success', text: 'Leave application submitted for approval' });
      setStartDate('');
      setEndDate('');
      setReason('');
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to apply for leave' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelLeave = async (leaveId: string) => {
    try {
      await workforceApi.cancelMyLeave(leaveId);
      setToast({ type: 'success', text: 'Leave request cancelled' });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to cancel leave request' });
    }
  };

  const handleApproveLeave = async (leaveId: string) => {
    try {
      await workforceApi.reviewLeave(leaveId, 'APPROVED');
      setToast({ type: 'success', text: 'Leave approved and attendance updated' });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to approve leave' });
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModal || !rejectionReason.trim()) return;
    setReviewing(true);
    try {
      await workforceApi.reviewLeave(rejectModal.id, 'REJECTED', rejectionReason.trim());
      setToast({ type: 'success', text: 'Leave request rejected' });
      setRejectModal(null);
      setRejectionReason('');
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to reject leave' });
    } finally {
      setReviewing(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const upcomingApprovedLeaves = useMemo(
    () => allLeaves.filter((l) => l.status === 'APPROVED' && l.endDate >= todayStr),
    [allLeaves, todayStr]
  );

  const filteredAllLeaves = useMemo(() => {
    return allLeaves.filter((l) => {
      if (deptFilter && l.departmentId !== deptFilter) return false;
      if (empFilter && l.membershipId !== empFilter) return false;
      if (typeFilter && l.leaveType !== typeFilter) return false;
      if (statusFilter && l.status !== statusFilter) return false;
      return true;
    });
  }, [allLeaves, deptFilter, empFilter, typeFilter, statusFilter]);

  return (
    <HrWorkspaceShell
      title="Leave Management"
      subtitle="Apply for leave, track balances, review requests, and monitor team availability"
      activeTab="workforce.leaves"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {canManage && (
              <button
                type="button"
                onClick={() => void openConfigureModal()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm"
              >
                <Settings className="h-3.5 w-3.5 text-brand-600" /> Configure Leave Quotas
              </button>
            )}
          </div>

          {canViewAll && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('team')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === 'team' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Team Leave Requests ({allLeaves.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('my')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === 'my' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My Leaves &amp; Apply ({myLeaves.length})
              </button>
            </div>
          )}
        </div>

        {/* MY LEAVES & APPLY VIEW */}
        {viewMode === 'my' && (
          <div className="space-y-6">
            {/* Leave Balances */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {balances.map((b) => (
                <div key={b.leaveType} className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-semibold text-slate-500 uppercase">{b.leaveType} Leave</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {b.leaveType === 'UNPAID' ? '∞' : `${b.remainingDays}d`}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Used: {b.usedDays}d · Pending: {b.pendingDays}d
                    {b.leaveType !== 'UNPAID' ? ` · Quota: ${b.annualAllowance}d` : ''}
                  </div>
                </div>
              ))}
            </div>

            {/* Apply for Leave Form */}
            <form onSubmit={(e) => void handleApplyLeave(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-brand-600" />
                <h2 className="text-sm font-bold text-slate-900">Apply for Leave</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Leave Type *</label>
                  <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                    <option value="PAID">Paid Leave</option>
                    <option value="SICK">Sick Leave</option>
                    <option value="CASUAL">Casual Leave</option>
                    <option value="UNPAID">Unpaid Leave</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date *</label>
                  <input required type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Date *</label>
                  <input required type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
              </div>
              <div className="text-xs">
                <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
                <textarea required rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Provide reason for leave..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50">
                  <Send className="h-3.5 w-3.5" /> {submitting ? 'Submitting...' : 'Submit Leave Request'}
                </button>
              </div>
            </form>

            {/* My Leave History Table */}
            <ScrollableTableWrapper className="bg-white rounded-2xl border border-slate-200">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">
                My Leave Applications
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Review / Feedback</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading...</td></tr>
                  ) : myLeaves.length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">No leave applications submitted yet.</td></tr>
                  ) : (
                    myLeaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono whitespace-nowrap">{l.startDate} → {l.endDate}</td>
                        <td className="px-4 py-3 font-semibold">{l.daysCount ?? 1}d</td>
                        <td className="px-4 py-3">{formatStatusLabel(l.leaveType)}</td>
                        <td className="px-4 py-3 max-w-xs truncate" title={l.reason}>{l.reason || '—'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(l.status)}`}>
                            {formatStatusLabel(l.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {l.rejectionReason ? <span className="text-rose-700">{l.rejectionReason}</span> : l.approvedByName ? `By ${l.approvedByName}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {l.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => void handleCancelLeave(l.id)}
                              className="px-2.5 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 font-medium hover:bg-rose-100"
                            >
                              Cancel Request
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </ScrollableTableWrapper>
          </div>
        )}

        {/* HR / MANAGER TEAM LEAVE MANAGEMENT VIEW */}
        {viewMode === 'team' && canViewAll && (
          <div className="space-y-6">
            {/* Upcoming Approved Leaves Summary */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Upcoming Approved Leaves ({upcomingApprovedLeaves.length})</h2>
                <span className="text-xs text-slate-500">Only approved leaves affect attendance calculations</span>
              </div>
              {upcomingApprovedLeaves.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming approved leaves scheduled.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {upcomingApprovedLeaves.slice(0, 6).map((l) => (
                    <div key={l.id} className="px-3 py-2 rounded-xl border border-indigo-100 bg-indigo-50/40 text-xs">
                      <span className="font-semibold text-slate-900">{l.employeeName}</span>
                      <span className="text-slate-600"> · {l.startDate} to {l.endDate} ({formatStatusLabel(l.leaveType)})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Filters */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="">All Departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="">All Employees</option>
                {employees.map((emp) => <option key={emp.membershipId} value={emp.membershipId}>{emp.fullName}</option>)}
              </select>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="">All Leave Types</option>
                <option value="PAID">Paid Leave</option>
                <option value="SICK">Sick Leave</option>
                <option value="CASUAL">Casual Leave</option>
                <option value="UNPAID">Unpaid Leave</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            {/* All Leave Applications Table */}
            <ScrollableTableWrapper className="bg-white rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Reason &amp; Conflicts</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={8} className="p-8 text-center text-slate-400">Loading leave applications...</td></tr>
                  ) : filteredAllLeaves.length === 0 ? (
                    <tr><td colSpan={8} className="p-8 text-center text-slate-400">No leave applications match the filters.</td></tr>
                  ) : (
                    filteredAllLeaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">{l.employeeName}</td>
                        <td className="px-4 py-3 text-slate-600">{l.departmentName || '—'}</td>
                        <td className="px-4 py-3 font-mono whitespace-nowrap">{l.startDate} → {l.endDate}</td>
                        <td className="px-4 py-3 font-semibold">{l.daysCount ?? 1}d</td>
                        <td className="px-4 py-3">{formatStatusLabel(l.leaveType)}</td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="text-slate-700 truncate" title={l.reason}>{l.reason || '—'}</div>
                          {(l.conflictCount ?? 0) > 0 && (
                            <div className="inline-flex items-center gap-1 text-[11px] text-amber-700 mt-0.5 font-medium">
                              <AlertTriangle className="h-3 w-3" /> {l.conflictCount} overlapping dept leave(s)
                            </div>
                          )}
                          {l.rejectionReason && (
                            <div className="text-[11px] text-rose-700 mt-0.5">Rejected: {l.rejectionReason}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(l.status)}`}>
                            {formatStatusLabel(l.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {canManage && l.status === 'PENDING' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleApproveLeave(l.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectModal(l);
                                  setRejectionReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">{l.approvedByName ? `By ${l.approvedByName}` : '—'}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </ScrollableTableWrapper>
          </div>
        )}
      </div>

      {/* Configure Leave Quotas Modal */}
      {configOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveQuotas(e)}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl text-xs"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Configure Annual Leave Quotas</h3>
              <p className="text-slate-500 mt-0.5">
                Set annual leave allowances for employees in your company. Unpaid leave has no annual cap.
              </p>
            </div>
            <div className="space-y-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Paid Leave (Days / Year) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={paidQuota}
                  onChange={(e) => setPaidQuota(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Sick Leave (Days / Year) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={sickQuota}
                  onChange={(e) => setSickQuota(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Casual Leave (Days / Year) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={casualQuota}
                  onChange={(e) => setCasualQuota(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700 disabled:opacity-60"
              >
                {savingConfig ? 'Saving...' : 'Save Quotas'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Leave Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setRejectModal(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleRejectSubmit(e)}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Reject Leave Request</h3>
            <p className="text-xs text-slate-600">
              Provide a mandatory reason for rejecting <strong>{rejectModal.employeeName}</strong>&apos;s leave ({rejectModal.startDate} to {rejectModal.endDate}).
            </p>
            <textarea
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={reviewing} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50">
                {reviewing ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </HrWorkspaceShell>
  );
};
