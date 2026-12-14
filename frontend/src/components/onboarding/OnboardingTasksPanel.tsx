import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutList, Columns3, Plus, CheckCircle2, Trash2, AlertTriangle, ArrowUpRight, ArrowLeft, FileText, ChevronRight } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CompanyUser,
  OnboardingDepartment,
  OnboardingRecord,
  OnboardingTask,
  OnboardingTaskStatus,
  TaskPriority,
} from '../../types/platform';
import { getStatusBadgeClass } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  companyUsers: CompanyUser[];
  initialHireId?: string;
  hasPerm: (code: string) => boolean;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onNavigateToHireDocs?: (hireId: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function resolveTaskActionTarget(title: string): { tab: string; label: string } | null {
  const t = title.toLowerCase();
  if (t.includes('identity') || t.includes('document') || t.includes('tax verification')) {
    return { tab: 'onboarding.documents', label: 'Verify Docs' };
  }
  if (t.includes('nda') || t.includes('handbook') || t.includes('agreement')) {
    return { tab: 'onboarding.agreements', label: 'Agreements' };
  }
  if (t.includes('corporate email') || t.includes('sso') || t.includes('workstation') || t.includes('hardware') || t.includes('laptop') || t.includes('asset')) {
    return { tab: 'onboarding.it', label: 'IT & Assets' };
  }
  if (t.includes('bank') || t.includes('salary') || t.includes('payroll')) {
    return { tab: 'onboarding.payroll', label: 'Payroll Setup' };
  }
  if (t.includes('orientation') || t.includes('training')) {
    return { tab: 'onboarding.orientation', label: 'Orientation' };
  }
  return null;
}

export const OnboardingTasksPanel: React.FC<Props> = ({
  onboards,
  companyUsers,
  initialHireId,
  hasPerm,
  onRefresh,
  onNavigateTab,
  onNavigateToHireDocs,
  onNotify,
}) => {
  const [tasks, setTasks] = useState<OnboardingTask[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [showAllMode, setShowAllMode] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<OnboardingDepartment | ''>('');
  const [statusFilter, setStatusFilter] = useState<OnboardingTaskStatus | ''>('');
  const [hireFilter, setHireFilter] = useState(initialHireId || '');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority'>('dueDate');

  // Create task modal
  const [showCreate, setShowCreate] = useState(false);
  const [newHireId, setNewHireId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDept, setNewDept] = useState<OnboardingDepartment>('HR');
  const [newAssigneeId, setNewAssigneeId] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('MEDIUM');
  const [newDueDate, setNewDueDate] = useState('');
  const [newApprovalReq, setNewApprovalReq] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await platformApi.listOnboardingTasks({
        onboardingId: hireFilter || undefined,
        department: deptFilter || undefined,
        status: statusFilter || undefined,
      });
      setTasks(res);
    } catch {
      onNotify('error', 'Failed to load onboarding tasks');
    }
  }, [hireFilter, deptFilter, statusFilter, onNotify]);

  useEffect(() => {
    if (initialHireId) {
      setHireFilter(initialHireId);
      setShowAllMode(false);
    }
  }, [initialHireId]);

  useEffect(() => {
    void load();
    if (onboards.length > 0 && !newHireId) setNewHireId(onboards[0].id);
  }, [load, onboards, newHireId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHireId) return;
    try {
      await platformApi.addOnboardingTask(newHireId, {
        title: newTitle,
        description: newDesc || undefined,
        assignedDepartment: newDept,
        assignedToUserId: newAssigneeId || undefined,
        priority: newPriority,
        dueDate: newDueDate || undefined,
        approvalRequired: newApprovalReq,
      });
      setNewTitle('');
      setNewDesc('');
      setShowCreate(false);
      onNotify('success', 'Onboarding task created');
      await Promise.all([load(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to create onboarding task');
    }
  };

  const handleStatusChange = async (taskId: string, status: OnboardingTaskStatus) => {
    try {
      await platformApi.updateOnboardingTaskStatus(taskId, status);
      await Promise.all([load(), onRefresh()]);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update task status');
    }
  };

  const handleReassign = async (taskId: string, userId: string) => {
    try {
      await platformApi.updateOnboardingTask(taskId, { assignedToUserId: userId || undefined });
      onNotify('success', 'Task reassigned');
      await load();
    } catch {
      onNotify('error', 'Failed to reassign task');
    }
  };

  const handleApprove = async (taskId: string) => {
    try {
      await platformApi.approveOnboardingTask(taskId);
      onNotify('success', 'Task approved and completed');
      await Promise.all([load(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to approve task');
    }
  };

  const filtered = useMemo(() => {
    const priorityRank: Record<TaskPriority, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    return tasks
      .filter((t) =>
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        (t.candidateName || '').toLowerCase().includes(search.toLowerCase())
      )
      .sort((a, b) => {
        if (sortBy === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
  }, [tasks, search, sortBy]);

  const canEdit = hasPerm('onboarding.tasks.edit') || hasPerm('onboarding.tasks.manage');
  const canCreate = hasPerm('onboarding.tasks.create') || hasPerm('onboarding.tasks.manage');
  const canDelete = hasPerm('onboarding.tasks.delete') || hasPerm('onboarding.tasks.manage');
  const selectedHire = onboards.find((o) => o.id === hireFilter) || null;

  const taskStatsByHire = useMemo(() => {
    const map = new Map<string, { total: number; completed: number; overdue: number }>();
    for (const t of tasks) {
      const cur = map.get(t.onboardingId) || { total: 0, completed: 0, overdue: 0 };
      cur.total += 1;
      if (t.status === 'COMPLETED') cur.completed += 1;
      if (t.overdue) cur.overdue += 1;
      map.set(t.onboardingId, cur);
    }
    return map;
  }, [tasks]);

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    return onboards.filter(
      (o) =>
        !q ||
        o.candidateName.toLowerCase().includes(q) ||
        (o.officialEmail || o.candidateEmail).toLowerCase().includes(q) ||
        o.positionTitle.toLowerCase().includes(q)
    );
  }, [onboards, candidateSearch]);

  if (!hireFilter && !showAllMode) {
    return (
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Onboarding Tasks — Select Candidate</h3>
            <p className="text-xs text-slate-500">Click a candidate to manage their stage tasks, or jump directly to their documents.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={candidateSearch}
              onChange={(e) => setCandidateSearch(e.target.value)}
              placeholder="Search candidate, email, role..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-56"
            />
            <button
              type="button"
              onClick={() => setShowAllMode(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              View All Tasks ({tasks.length})
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Candidate / New Hire</th>
                <th className="px-4 py-3">Position & Stage</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Tasks Completed</th>
                <th className="px-4 py-3">Overdue</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No onboarding candidates found.</td>
                </tr>
              ) : (
                filteredCandidates.map((hire) => {
                  const st = taskStatsByHire.get(hire.id) || { total: hire.totalTaskCount || 0, completed: hire.completedTaskCount || 0, overdue: 0 };
                  return (
                    <tr
                      key={hire.id}
                      onClick={() => { setHireFilter(hire.id); setNewHireId(hire.id); }}
                      className="hover:bg-brand-50/40 cursor-pointer transition"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 text-sm">{hire.candidateName}</div>
                        <div className="text-slate-500">{hire.officialEmail || hire.candidateEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{hire.positionTitle}</div>
                        <div className="text-slate-500">{hire.currentStageName || hire.lifecycleStage}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{hire.startDate}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {st.completed}/{st.total}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${st.overdue > 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-500'}`}>
                          {st.overdue}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                        {onNavigateToHireDocs && (
                          <button
                            type="button"
                            onClick={() => onNavigateToHireDocs(hire.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                          >
                            <FileText className="h-3.5 w-3.5" /> Documents
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => { setHireFilter(hire.id); setNewHireId(hire.id); }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                        >
                          Tasks <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <button
            type="button"
            onClick={() => { setHireFilter(''); setShowAllMode(false); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Candidates
          </button>
          {selectedHire && onNavigateToHireDocs && (
            <button
              type="button"
              onClick={() => onNavigateToHireDocs(selectedHire.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-xs font-semibold text-brand-700"
            >
              <FileText className="h-3.5 w-3.5" /> View {selectedHire.candidateName}&apos;s Documents
            </button>
          )}
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks or hires..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-48" />
          <select value={hireFilter} onChange={(e) => setHireFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
            <option value="">All New Hires</option>
            {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName}</option>)}
          </select>
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value as OnboardingDepartment | '')} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
            <option value="">All Departments</option>
            <option value="HR">HR</option>
            <option value="IT">IT</option>
            <option value="FINANCE">Finance</option>
            <option value="REPORTING_MANAGER">Reporting Manager</option>
            <option value="EMPLOYEE">Employee</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as OnboardingTaskStatus | '')} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="BLOCKED">Blocked</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority')} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
            <option value="dueDate">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden">
            <button onClick={() => setViewMode('list')} className={`px-2.5 py-1.5 text-xs flex items-center gap-1 ${viewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}>
              <LayoutList className="h-3.5 w-3.5" /> List
            </button>
            <button onClick={() => setViewMode('board')} className={`px-2.5 py-1.5 text-xs flex items-center gap-1 ${viewMode === 'board' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}`}>
              <Columns3 className="h-3.5 w-3.5" /> Board
            </button>
          </div>
          {canCreate && onboards.length > 0 && (
            <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              <Plus className="h-3.5 w-3.5" /> New Task
            </button>
          )}
        </div>
      </div>

      {viewMode === 'list' ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">New Hire</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No onboarding tasks match your filters.</td></tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{t.title}</div>
                      {t.comments && <div className="text-[11px] text-emerald-700 mt-0.5">{t.comments}</div>}
                      {t.dependsOnTaskTitle && <div className="text-[11px] text-slate-500">Depends on: {t.dependsOnTaskTitle}</div>}
                      {t.approvalRequired && !t.approvedAt && <span className="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-700">Approval Required</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{t.candidateName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{t.assignedDepartment}</td>
                    <td className="px-4 py-3">
                      {hasPerm('onboarding.tasks.assign') || canEdit ? (
                        <select
                          value={t.assignedToUserId || ''}
                          onChange={(e) => void handleReassign(t.id, e.target.value)}
                          className="rounded border border-slate-300 px-2 py-1 text-xs bg-white max-w-[140px]"
                        >
                          <option value="">Unassigned</option>
                          {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                        </select>
                      ) : (
                        <span className="text-xs text-slate-600">{t.assignedToName || 'Unassigned'}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{t.priority}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className={t.overdue ? 'text-rose-600 font-semibold inline-flex items-center gap-1' : 'text-slate-600'}>
                        {t.overdue && <AlertTriangle className="h-3 w-3" />}
                        {t.dueDate || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <select
                          value={t.status}
                          onChange={(e) => void handleStatusChange(t.id, e.target.value as OnboardingTaskStatus)}
                          className={`rounded px-2 py-1 text-xs font-medium ${getStatusBadgeClass(t.status)}`}
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="BLOCKED">BLOCKED</option>
                        </select>
                      ) : (
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(t.status)}`}>{t.status}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {(() => {
                        const action = resolveTaskActionTarget(t.title);
                        return action ? (
                          <button
                            onClick={() => onNavigateTab(action.tab)}
                            className="inline-flex items-center gap-0.5 px-2 py-1 rounded border border-brand-200 bg-brand-50 text-brand-700 text-xs font-medium hover:bg-brand-100"
                          >
                            {action.label} <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : null;
                      })()}
                      {t.approvalRequired && !t.approvedAt && hasPerm('onboarding.tasks.approve') && (
                        <button onClick={() => void handleApprove(t.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-xs">
                          <CheckCircle2 className="h-3 w-3" /> Approve
                        </button>
                      )}
                      {canDelete && (
                        <button onClick={() => void platformApi.deleteOnboardingTask(t.id).then(load)} className="p-1 text-rose-600 hover:bg-rose-50 rounded">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED'] as OnboardingTaskStatus[]).map((col) => {
            const colTasks = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="bg-slate-100/80 rounded-xl p-3 space-y-2.5 border border-slate-200">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-700">{col.replace('_', ' ')}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white text-slate-600 font-medium">{colTasks.length}</span>
                </div>
                <div className="space-y-2">
                  {colTasks.map((t) => (
                    <div key={t.id} className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm space-y-1.5">
                      <div className="text-xs font-semibold text-slate-900">{t.title}</div>
                      <div className="text-[11px] text-slate-500">{t.candidateName} · {t.assignedDepartment}</div>
                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span className={t.overdue ? 'text-rose-600 font-semibold' : 'text-slate-500'}>{t.dueDate || 'No due date'}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">{t.priority}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleCreate(e)} className="bg-white rounded-xl max-w-md w-full p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Create Onboarding Task</h3>
            <select required value={newHireId} onChange={(e) => setNewHireId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName} — {o.positionTitle}</option>)}
            </select>
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Task title" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={2} placeholder="Description" className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={newDept} onChange={(e) => setNewDept(e.target.value as OnboardingDepartment)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="HR">HR</option>
                <option value="IT">IT</option>
                <option value="FINANCE">Finance</option>
                <option value="REPORTING_MANAGER">Reporting Manager</option>
                <option value="EMPLOYEE">Employee</option>
              </select>
              <select value={newPriority} onChange={(e) => setNewPriority(e.target.value as TaskPriority)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={newAssigneeId} onChange={(e) => setNewAssigneeId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="">Assign owner...</option>
                {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
              </select>
              <input type="date" value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={newApprovalReq} onChange={(e) => setNewApprovalReq(e.target.checked)} />
              Requires HR/Manager approval before completion
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Cancel</button>
              <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">Create Task</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
