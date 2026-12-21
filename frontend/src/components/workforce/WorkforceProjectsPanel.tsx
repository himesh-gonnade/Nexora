import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FolderKanban,
  ListTodo,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { workforceApi } from '../../api/workforceApi';
import type {
  ProjectStatus,
  ProjectTaskStatus,
  WfEmployeeOption,
  WfProject,
  WfProjectTask,
  WfTaskOverview,
  WorkPriority,
} from '../../types/workforce';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import { TaskProgressBar } from './TaskProgressBar';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforceProjectsPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const navigate = useNavigate();
  const canManage = hasPerm('workforce.projects.manage');

  const [activeSubTab, setActiveSubTab] = useState<'projects' | 'independent'>('projects');
  const [projects, setProjects] = useState<WfProject[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [taskOverview, setTaskOverview] = useState<WfTaskOverview | null>(null);
  const [loading, setLoading] = useState(true);

  // Listing filters & sort
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [managerFilter, setManagerFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'startDate' | 'deadline' | 'name'>('name');

  // Create Project Modal/Panel
  const [showNew, setShowNew] = useState(false);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pObj, setPObj] = useState('');
  const [pStart, setPStart] = useState('');
  const [pDeadline, setPDeadline] = useState('');
  const [pPriority, setPPriority] = useState<WorkPriority>('MEDIUM');
  const [pManager, setPManager] = useState('');
  const [pBudget, setPBudget] = useState('0');
  const [dateError, setDateError] = useState('');

  // Independent Tasks state
  const [indTasks, setIndTasks] = useState<WfProjectTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [fEmp, setFEmp] = useState('');
  const [fPriority, setFPriority] = useState<string>('');
  const [fStatus, setFStatus] = useState<string>('');
  const [showOverdueOnly, setShowOverdueOnly] = useState(false);
  const [showNewInd, setShowNewInd] = useState(false);
  const [itTitle, setItTitle] = useState('');
  const [itDesc, setItDesc] = useState('');
  const [itAssignees, setItAssignees] = useState<string[]>([]);
  const [itPriority, setItPriority] = useState<WorkPriority>('MEDIUM');
  const [itStart, setItStart] = useState('');
  const [itDue, setItDue] = useState('');
  const [itAttachment, setItAttachment] = useState<File | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const [projs, emps, ov] = await Promise.all([
        workforceApi.listProjects(false),
        workforceApi.listEmployees().catch(() => []),
        workforceApi.getTaskOverview().catch(() => null),
      ]);
      setProjects(projs);
      setEmployees(emps);
      setTaskOverview(ov);
    } catch {
      onNotify('error', 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  const loadIndependentTasks = useCallback(async () => {
    setLoadingTasks(true);
    try {
      const list = await workforceApi.listIndependentTasks({
        assigneeMembershipId: fEmp || undefined,
        priority: (fPriority as WorkPriority) || undefined,
        status: (fStatus as ProjectTaskStatus) || undefined,
      });
      setIndTasks(list);
    } catch {
      onNotify('error', 'Failed to load independent tasks');
    } finally {
      setLoadingTasks(false);
    }
  }, [fEmp, fPriority, fStatus, onNotify]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (activeSubTab === 'independent') {
      void loadIndependentTasks();
    }
  }, [activeSubTab, loadIndependentTasks]);

  const managerOptions = useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach((p) => {
      if (p.managerUserId && p.managerName) map.set(p.managerUserId, p.managerName);
    });
    return Array.from(map.entries());
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (statusFilter && p.status !== statusFilter) return false;
        if (managerFilter && p.managerUserId !== managerFilter) return false;
        if (q) {
          const hay = `${p.name} ${p.description || ''} ${p.managerName || ''} ${p.id}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'startDate') return (a.startDate || '9999-12-31').localeCompare(b.startDate || '9999-12-31');
        return (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31');
      });
  }, [projects, search, statusFilter, managerFilter, sortBy]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const visibleIndTasks = useMemo(() => {
    if (!showOverdueOnly) return indTasks;
    return indTasks.filter(
      (t) => Boolean(t.dueDate && t.dueDate < todayIso && t.status !== 'COMPLETED' && t.status !== 'APPROVED')
    );
  }, [indTasks, showOverdueOnly, todayIso]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setDateError('');
    if (pStart && pDeadline && pDeadline < pStart) {
      setDateError('End Date (Deadline) cannot be earlier than Start Date.');
      return;
    }
    try {
      const created = await workforceApi.createProject({
        name: pName.trim(),
        description: pDesc.trim() || undefined,
        objectives: pObj.trim() || undefined,
        startDate: pStart || undefined,
        deadline: pDeadline || undefined,
        priority: pPriority,
        managerUserId: pManager || undefined,
        budgetAmount: Number(pBudget) || 0,
      });
      setPName('');
      setPDesc('');
      setPObj('');
      setPStart('');
      setPDeadline('');
      setPBudget('0');
      setShowNew(false);
      onNotify('success', 'Project created');
      navigate(`/dashboard/hr/workforce/projects/${created.id}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to create project');
    }
  };

  const handleCreateIndependentTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itTitle.trim()) return;
    if (itStart && itDue && itDue < itStart) {
      onNotify('error', 'Due Date cannot be earlier than Start Date');
      return;
    }
    try {
      await workforceApi.createIndependentTasks(
        {
          title: itTitle.trim(),
          description: itDesc.trim() || undefined,
          assigneeMembershipIds: itAssignees.length > 0 ? itAssignees : undefined,
          priority: itPriority,
          startDate: itStart || undefined,
          dueDate: itDue || undefined,
        },
        itAttachment
      );
      setItTitle('');
      setItDesc('');
      setItAssignees([]);
      setItStart('');
      setItDue('');
      setItAttachment(null);
      setShowNewInd(false);
      onNotify('success', 'Independent task assigned');
      await loadIndependentTasks();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to create independent task');
    }
  };

  const handleDownloadAttachment = async (task: WfProjectTask) => {
    try {
      const blob = await workforceApi.downloadTaskAttachment(task.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = task.attachmentName || 'attachment';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      onNotify('error', 'Failed to download attachment');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation: Projects vs Independent Tasks */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('projects')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeSubTab === 'projects' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" /> Projects ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('independent')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeSubTab === 'independent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListTodo className="h-3.5 w-3.5" /> Independent Tasks
          </button>
        </div>

        {activeSubTab === 'projects' && canManage && (
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" /> Add New Project
          </button>
        )}

        {activeSubTab === 'independent' && canManage && (
          <button
            type="button"
            onClick={() => setShowNewInd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" /> Create Independent Task
          </button>
        )}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: PROJECTS LISTING                                           */}
      {/* ================================================================= */}
      {activeSubTab === 'projects' && (
        <div className="space-y-5">
          {showNew && canManage && (
            <form onSubmit={(e) => void handleCreateProject(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Create New Project</h3>
                <button type="button" onClick={() => setShowNew(false)} className="text-xs text-slate-500 hover:underline">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
                  <input
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. HRMS Portal Revamp"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Project Manager</label>
                  <select
                    value={pManager}
                    onChange={(e) => setPManager(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="">Select Manager...</option>
                    {employees.map((e) => (
                      <option key={e.userId} value={e.userId}>
                        {e.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={pPriority}
                    onChange={(e) => setPPriority(e.target.value as WorkPriority)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-brand-600" /> Start Date
                  </label>
                  <input
                    type="date"
                    value={pStart}
                    onChange={(e) => {
                      setPStart(e.target.value);
                      setDateError('');
                    }}
                    placeholder="YYYY-MM-DD"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <p className="text-[11px] text-slate-400 mt-0.5">Scheduled project start date</p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-brand-600" /> End Date (Deadline)
                  </label>
                  <input
                    type="date"
                    value={pDeadline}
                    min={pStart || undefined}
                    onChange={(e) => {
                      setPDeadline(e.target.value);
                      setDateError('');
                    }}
                    placeholder="YYYY-MM-DD"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <p className="text-[11px] text-slate-400 mt-0.5">Target completion date</p>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Budget (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={pBudget}
                    onChange={(e) => setPBudget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              {dateError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium">
                  {dateError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    placeholder="Brief project overview..."
                    className="w-full rounded-lg border border-slate-300 p-2.5"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Objectives</label>
                  <textarea
                    rows={2}
                    value={pObj}
                    onChange={(e) => setPObj(e.target.value)}
                    placeholder="Key deliverables and goals..."
                    className="w-full rounded-lg border border-slate-300 p-2.5"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold">
                  Create Project
                </button>
              </div>
            </form>
          )}

          {/* Filters Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects by name, description, manager, or ID..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              {(['NOT_STARTED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'] as ProjectStatus[]).map((s) => (
                <option key={s} value={s}>
                  {formatStatusLabel(s)}
                </option>
              ))}
            </select>
            <select
              value={managerFilter}
              onChange={(e) => setManagerFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">All Managers</option>
              {managerOptions.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'startDate' | 'deadline' | 'name')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              <option value="name">Sort: Project Name</option>
              <option value="startDate">Sort: Start Date</option>
              <option value="deadline">Sort: End Date / Deadline</option>
            </select>
          </div>

          {/* Projects Grid */}
          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Loading projects...
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              No projects match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredProjects.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-brand-300 hover:shadow-sm transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 truncate">{p.name}</h3>
                        <p className="text-[11px] font-mono text-slate-400 truncate">ID: {p.id.slice(0, 8)}…</p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${getStatusBadgeClass(p.status)}`}>
                        {formatStatusLabel(p.status)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 min-h-[2rem]">
                      {p.description || 'No description provided.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase">Manager</div>
                        <div className="font-semibold text-slate-800 truncate">{p.managerName || 'Unassigned'}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase">Team Size</div>
                        <div className="font-semibold text-slate-800 flex items-center gap-1">
                          <Users className="h-3 w-3 text-slate-400" /> {p.memberCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase">Start Date</div>
                        <div className="font-medium text-slate-700">{p.startDate || '—'}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase">End Date</div>
                        <div className="font-medium text-slate-700">{p.deadline || '—'}</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500">Progress</span>
                        <span className="font-bold text-slate-800">{p.progressPercent}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-brand-600" style={{ width: `${p.progressPercent}%` }} />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/dashboard/hr/workforce/projects/${p.id}`)}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2 text-xs font-semibold transition"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: INDEPENDENT TASKS                                          */}
      {/* ================================================================= */}
      {activeSubTab === 'independent' && (
        <div className="space-y-5">
          {taskOverview && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Assigned', val: taskOverview.assignedCount, cls: 'text-slate-800' },
                { label: 'In Progress', val: taskOverview.inProgressCount, cls: 'text-indigo-700' },
                { label: 'Pending Review', val: taskOverview.pendingReviewCount, cls: 'text-amber-700' },
                { label: 'Revision Req.', val: taskOverview.revisionRequiredCount, cls: 'text-rose-700' },
                { label: 'Overdue', val: taskOverview.overdueCount, cls: 'text-rose-600' },
                { label: 'Completed', val: taskOverview.completedCount, cls: 'text-emerald-700' },
              ].map((card) => (
                <div key={card.label} className="bg-white rounded-xl border border-slate-200 p-3.5">
                  <div className="text-[11px] font-medium text-slate-500">{card.label}</div>
                  <div className={`text-xl font-bold mt-1 tabular-nums ${card.cls}`}>{card.val}</div>
                </div>
              ))}
            </div>
          )}
          {showNewInd && canManage && (
            <form onSubmit={(e) => void handleCreateIndependentTask(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Assign Independent Task (No Project Required)</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Task Title *</label>
                  <input
                    required
                    value={itTitle}
                    onChange={(e) => setItTitle(e.target.value)}
                    placeholder="e.g. Prepare Q4 Compliance Report / Attend Security Training"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={itPriority}
                    onChange={(e) => setItPriority(e.target.value as WorkPriority)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={itStart}
                    onChange={(e) => setItStart(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={itDue}
                    min={itStart || undefined}
                    onChange={(e) => setItDue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Attachment (optional)</label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    onChange={(e) => setItAttachment(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-semibold text-slate-700 mb-1">Assign to Employee(s)</label>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  {employees.map((e) => {
                    const checked = itAssignees.includes(e.membershipId);
                    return (
                      <label
                        key={e.membershipId}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                          checked ? 'bg-brand-50 border-brand-300 text-brand-800' : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(ev) =>
                            setItAssignees((prev) =>
                              ev.target.checked ? [...prev, e.membershipId] : prev.filter((id) => id !== e.membershipId)
                            )
                          }
                        />
                        <span>{e.fullName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <textarea
                rows={2}
                value={itDesc}
                onChange={(e) => setItDesc(e.target.value)}
                placeholder="Task description / instructions..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewInd(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold">
                  Assign Task
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 text-xs">
            <select
              value={fEmp}
              onChange={(e) => setFEmp(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e.membershipId} value={e.membershipId}>
                  {e.fullName}
                </option>
              ))}
            </select>
            <select
              value={fPriority}
              onChange={(e) => setFPriority(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
            <select
              value={fStatus}
              onChange={(e) => setFStatus(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 bg-white"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="SUBMITTED_FOR_REVIEW">In Review</option>
              <option value="COMPLETED">Completed</option>
            </select>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={showOverdueOnly}
                onChange={(e) => setShowOverdueOnly(e.target.checked)}
              />
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" /> Overdue Only
            </label>
          </div>

          {/* Tasks List */}
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {loadingTasks ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading independent tasks...</div>
            ) : visibleIndTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No independent tasks found.</div>
            ) : (
              visibleIndTasks.map((t) => {
                const isOverdue = Boolean(t.dueDate && t.dueDate < todayIso && t.status !== 'COMPLETED' && t.status !== 'APPROVED');
                return (
                  <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">{t.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {t.priority}
                        </span>
                        {isOverdue && (
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold">
                            Overdue
                          </span>
                        )}
                        {t.status === 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                            <CheckCircle2 className="h-3 w-3" /> Completed
                          </span>
                        )}
                      </div>
                      {t.description && <p className="text-xs text-slate-600">{t.description}</p>}
                      <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                        <span>Employee: {t.assigneeName || 'Unassigned'}</span>
                        <span>Start: {t.startDate || '—'}</span>
                        <span>Due: {t.dueDate || '—'}</span>
                        {t.createdByName && <span>Created by: {t.createdByName}</span>}
                      </div>
                      <div className="pt-1 max-w-md">
                        <TaskProgressBar
                          progressPercent={t.progressPercent}
                          reportedProgressPercent={t.reportedProgressPercent}
                          lastProgressAt={t.lastProgressAt}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {t.hasAttachment && (
                        <button
                          type="button"
                          onClick={() => void handleDownloadAttachment(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" /> {t.attachmentName || 'Attachment'}
                        </button>
                      )}
                      <select
                        value={t.status}
                        onChange={(e) =>
                          void workforceApi
                            .updateTask(t.id, { status: e.target.value as ProjectTaskStatus })
                            .then(() => void loadIndependentTasks())
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <option value="PENDING">To Do</option>
                        <option value="ASSIGNED">Assigned</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="REPORT_SUBMITTED">Report Submitted</option>
                        <option value="SUBMITTED_FOR_REVIEW">In Review</option>
                        <option value="REVISION_REQUIRED">Revision Required</option>
                        <option value="APPROVED">Approved</option>
                        <option value="COMPLETED">Completed</option>
                      </select>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() =>
                            void workforceApi.deleteTask(t.id).then(() => {
                              onNotify('success', 'Task deleted');
                              void loadIndependentTasks();
                            })
                          }
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
