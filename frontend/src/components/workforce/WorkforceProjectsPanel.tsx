import React, { useCallback, useEffect, useState } from 'react';
import { FolderKanban, Plus, Users, CheckCircle2, Milestone } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type {
  MilestoneStatus,
  ProjectStatus,
  ProjectTaskStatus,
  WfEmployeeOption,
  WfProject,
  WorkPriority,
} from '../../types/workforce';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforceProjectsPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [projects, setProjects] = useState<WfProject[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  // Create Project form
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pStart, setPStart] = useState('');
  const [pDeadline, setPDeadline] = useState('');
  const [pPriority, setPPriority] = useState<WorkPriority>('MEDIUM');
  const [pManager, setPManager] = useState('');
  const [pBudget, setPBudget] = useState('0');

  // Assign member / Task / Milestone forms
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignRole, setAssignRole] = useState('MEMBER');
  const [tTitle, setTTitle] = useState('');
  const [tAssignee, setTAssignee] = useState('');
  const [tDue, setTDue] = useState('');
  const [tEstHours, setTEstHours] = useState('4');
  const [mTitle, setMTitle] = useState('');
  const [mEmp, setMEmp] = useState('');
  const [mAmount, setMAmount] = useState('');
  const [mDue, setMDue] = useState('');

  const canManage = hasPerm('workforce.projects.manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [projs, emps] = await Promise.all([
        workforceApi.listProjects(false),
        workforceApi.listEmployees().catch(() => []),
      ]);
      setProjects(projs);
      setEmployees(emps);
      if (projs.length > 0 && !selectedId) setSelectedId(projs[0].id);
    } catch {
      onNotify('error', 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [onNotify, selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = projects.find((p) => p.id === selectedId) || projects[0] || null;

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await workforceApi.createProject({
        name: pName,
        description: pDesc || undefined,
        startDate: pStart || undefined,
        deadline: pDeadline || undefined,
        priority: pPriority,
        managerUserId: pManager || undefined,
        budgetAmount: Number(pBudget) || 0,
      });
      setPName(''); setPDesc(''); setPStart(''); setPDeadline(''); setPBudget('0'); setShowNew(false);
      setSelectedId(created.id);
      onNotify('success', 'Project created');
      await load();
    } catch {
      onNotify('error', 'Failed to create project');
    }
  };

  const handleAssignMember = async () => {
    if (!selected || !assignEmpId) return;
    try {
      await workforceApi.assignMember(selected.id, assignEmpId, assignRole);
      setAssignEmpId('');
      onNotify('success', 'Employee assigned to project');
      await load();
    } catch {
      onNotify('error', 'Failed to assign employee');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !tTitle.trim()) return;
    try {
      await workforceApi.createTask(selected.id, {
        title: tTitle.trim(),
        assigneeMembershipId: tAssignee || undefined,
        dueDate: tDue || undefined,
        estimatedHours: Number(tEstHours) || 0,
      });
      setTTitle(''); setTAssignee(''); setTDue('');
      onNotify('success', 'Task added');
      await load();
    } catch {
      onNotify('error', 'Failed to add task');
    }
  };

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !mTitle.trim() || !mAmount) return;
    try {
      await workforceApi.createMilestone(selected.id, {
        title: mTitle.trim(),
        membershipId: mEmp || undefined,
        amount: Number(mAmount),
        dueDate: mDue || undefined,
      });
      setMTitle(''); setMAmount(''); setMEmp(''); setMDue('');
      onNotify('success', 'Milestone added');
      await load();
    } catch {
      onNotify('error', 'Failed to add milestone');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-indigo-600" /> Project &amp; Work Assignment
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Manage projects, assign employees, track tasks, and approve payable milestones.</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> New Project
          </button>
        )}
      </div>

      {showNew && (
        <form onSubmit={(e) => void handleCreateProject(e)} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Project name *" className="rounded-lg border border-slate-200 px-3 py-2" />
          <select value={pPriority} onChange={(e) => setPPriority(e.target.value as WorkPriority)} className="rounded-lg border border-slate-200 px-3 py-2 bg-white">
            <option value="LOW">Low Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="HIGH">High Priority</option>
            <option value="CRITICAL">Critical Priority</option>
          </select>
          <select value={pManager} onChange={(e) => setPManager(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 bg-white">
            <option value="">-- Project Manager --</option>
            {employees.map((emp) => <option key={emp.userId} value={emp.userId}>{emp.fullName}</option>)}
          </select>
          <input type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2" />
          <input type="date" value={pDeadline} onChange={(e) => setPDeadline(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2" />
          <input type="number" step="0.01" value={pBudget} onChange={(e) => setPBudget(e.target.value)} placeholder="Budget amount" className="rounded-lg border border-slate-200 px-3 py-2" />
          <input value={pDesc} onChange={(e) => setPDesc(e.target.value)} placeholder="Description / objectives" className="md:col-span-2 rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Create Project</button>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">No projects created yet. Click &ldquo;New Project&rdquo; to get started.</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-3">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left rounded-xl border p-4 space-y-2 transition ${
                  selected?.id === p.id ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-200' : 'border-slate-200 bg-white hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 truncate">{p.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${getStatusBadgeClass(p.status)}`}>
                    {formatStatusLabel(p.status)}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {p.memberCount} members · {p.completedTaskCount}/{p.taskCount} tasks · {p.progressPercent}%
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${p.progressPercent}%` }} />
                </div>
              </button>
            ))}
          </div>

          {selected && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{selected.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Manager: <strong className="text-slate-700">{selected.managerName || 'Unassigned'}</strong>
                      {selected.deadline ? ` · Due ${selected.deadline}` : ''}
                    </p>
                  </div>
                  {canManage && (
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        void workforceApi
                          .updateProject(selected.id, { name: selected.name, status: e.target.value as ProjectStatus })
                          .then(() => { onNotify('success', 'Project status updated'); return load(); })
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white"
                    >
                      <option value="NOT_STARTED">Not Started</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  )}
                </div>
                {selected.description && <p className="text-xs text-slate-600">{selected.description}</p>}
              </div>

              {/* Members */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><Users className="h-4 w-4 text-indigo-600" /> Assigned Employees ({selected.members.length})</h4>
                  {canManage && (
                    <div className="flex items-center gap-2 text-xs">
                      <select value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                        <option value="">Select employee...</option>
                        {employees.map((emp) => <option key={emp.membershipId} value={emp.membershipId}>{emp.fullName}</option>)}
                      </select>
                      <input value={assignRole} onChange={(e) => setAssignRole(e.target.value)} placeholder="Role" className="w-24 rounded-lg border border-slate-200 px-2 py-1.5" />
                      <button type="button" onClick={() => void handleAssignMember()} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium">Assign</button>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selected.members.length === 0 ? (
                    <span className="text-xs text-slate-400">No employees assigned yet.</span>
                  ) : (
                    selected.members.map((m) => (
                      <span key={m.id} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs text-slate-800 border border-slate-200">
                        <strong>{m.fullName}</strong> · {m.roleOnProject}
                        {canManage && (
                          <button type="button" onClick={() => void workforceApi.removeMember(selected.id, m.membershipId).then(load)} className="text-rose-600 hover:underline ml-1">×</button>
                        )}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {/* Tasks */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-indigo-600" /> Tasks ({selected.tasks.length})</h4>
                {canManage && (
                  <form onSubmit={(e) => void handleCreateTask(e)} className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                    <input required value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="Task title *" className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5" />
                    <select value={tAssignee} onChange={(e) => setTAssignee(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 bg-white">
                      <option value="">Unassigned</option>
                      {selected.members.map((m) => <option key={m.membershipId} value={m.membershipId}>{m.fullName}</option>)}
                    </select>
                    <input type="date" value={tDue} onChange={(e) => setTDue(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5" />
                    <input type="number" min={0} step="0.5" value={tEstHours} onChange={(e) => setTEstHours(e.target.value)} placeholder="Est hrs" className="rounded-lg border border-slate-200 px-2 py-1.5" />
                    <button type="submit" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium">Add Task</button>
                  </form>
                )}
                <div className="divide-y divide-slate-100">
                  {selected.tasks.length === 0 ? (
                    <div className="text-xs text-slate-400 py-3">No tasks yet.</div>
                  ) : (
                    selected.tasks.map((t) => (
                      <div key={t.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-medium text-slate-900">{t.title}</div>
                          <div className="text-slate-500">Assignee: {t.assigneeName || 'Unassigned'} {t.dueDate ? `· Due ${t.dueDate}` : ''} · {t.estimatedHours}h est</div>
                        </div>
                        {canManage ? (
                          <select
                            value={t.status}
                            onChange={(e) => void workforceApi.updateTask(t.id, { status: e.target.value as ProjectTaskStatus }).then(load)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                          >
                            <option value="PENDING">Pending</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="SUBMITTED_FOR_REVIEW">Submitted</option>
                            <option value="APPROVED">Approved</option>
                            <option value="REJECTED">Rejected</option>
                            <option value="COMPLETED">Completed</option>
                          </select>
                        ) : (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(t.status)}`}>{formatStatusLabel(t.status)}</span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Payable Milestones */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><Milestone className="h-4 w-4 text-indigo-600" /> Payable Milestones ({selected.milestones.length})</h4>
                {canManage && (
                  <form onSubmit={(e) => void handleCreateMilestone(e)} className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                    <input required value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Milestone / deliverable *" className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5" />
                    <select value={mEmp} onChange={(e) => setMEmp(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5 bg-white">
                      <option value="">Employee...</option>
                      {selected.members.map((m) => <option key={m.membershipId} value={m.membershipId}>{m.fullName}</option>)}
                    </select>
                    <input required type="number" step="0.01" value={mAmount} onChange={(e) => setMAmount(e.target.value)} placeholder="Amount ₹" className="rounded-lg border border-slate-200 px-2 py-1.5" />
                    <button type="submit" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium">Add</button>
                  </form>
                )}
                <div className="divide-y divide-slate-100">
                  {selected.milestones.length === 0 ? (
                    <div className="text-xs text-slate-400 py-3">No milestones defined yet.</div>
                  ) : (
                    selected.milestones.map((ms) => (
                      <div key={ms.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-medium text-slate-900">{ms.title} — ₹{ms.amount.toLocaleString()}</div>
                          <div className="text-slate-500">{ms.employeeName || 'Unassigned'}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(ms.status)}`}>{formatStatusLabel(ms.status)}</span>
                          {canManage && ms.status !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => void workforceApi.updateMilestoneStatus(ms.id, 'APPROVED' as MilestoneStatus).then(() => { onNotify('success', 'Milestone approved for payroll'); return load(); })}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium"
                            >
                              Approve
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
