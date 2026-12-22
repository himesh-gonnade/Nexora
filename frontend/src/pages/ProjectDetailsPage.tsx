import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  FolderKanban,
  Milestone as MilestoneIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { workforceApi } from '../api/workforceApi';
import { HrWorkspaceShell } from '../components/HrWorkspaceShell';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { formatStatusLabel, getStatusBadgeClass } from '../components/onboarding/onboardingUtils';
import { TaskProgressBar } from '../components/workforce/TaskProgressBar';
import { EmployeeMultiSelect } from '../components/workforce/EmployeeMultiSelect';
import { useAuth } from '../context/AuthContext';
import type {
  MilestoneStatus,
  ProjectStatus,
  ProjectTaskStatus,
  WfEmployeeOption,
  WfProject,
  WfProjectActivity,
  WfProjectDocument,
  WfProjectTask,
  WorkPriority,
} from '../types/workforce';

const formatBytes = (bytes?: number) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const ProjectDetailsPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const perms = user?.permissions || [];
  const canManage = perms.includes('workforce.projects.manage');

  const [project, setProject] = useState<WfProject | null>(null);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [documents, setDocuments] = useState<WfProjectDocument[]>([]);
  const [activities, setActivities] = useState<WfProjectActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeSection, setActiveSection] = useState<'overview' | 'team' | 'tasks' | 'milestones' | 'activity' | 'documents'>('overview');

  // Team assignment
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignRole, setAssignRole] = useState('MEMBER');
  const [assignResp, setAssignResp] = useState('');

  // Task form & edit
  const [tTitle, setTTitle] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tAssignees, setTAssignees] = useState<string[]>([]);
  const [tPriority, setTPriority] = useState<WorkPriority>('MEDIUM');
  const [tStartDate, setTStartDate] = useState('');
  const [tDueDate, setTDueDate] = useState('');
  const [tEstHours, setTEstHours] = useState('4');
  const [editingTask, setEditingTask] = useState<WfProjectTask | null>(null);

  // Milestone form & edit
  const [mTitle, setMTitle] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mEmps, setMEmps] = useState<string[]>([]);
  const [mAmount, setMAmount] = useState('0');
  const [mDue, setMDue] = useState('');
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);

  // Project edit
  const [editOpen, setEditOpen] = useState(false);
  const [eName, setEName] = useState('');
  const [eDesc, setEDesc] = useState('');
  const [eObj, setEObj] = useState('');
  const [eStart, setEStart] = useState('');
  const [eDeadline, setEDeadline] = useState('');
  const [eStatus, setEStatus] = useState<ProjectStatus>('NOT_STARTED');

  const [uploadingDoc, setUploadingDoc] = useState(false);

  const loadAll = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [proj, emps, docs, acts] = await Promise.all([
        workforceApi.getProject(projectId),
        workforceApi.listEmployees().catch(() => []),
        workforceApi.listProjectDocuments(projectId).catch(() => []),
        workforceApi.listProjectActivities(projectId).catch(() => []),
      ]);
      setProject(proj);
      setEmployees(emps);
      setDocuments(docs);
      setActivities(acts);
    } catch {
      setToast({ type: 'error', text: 'Failed to load project details' });
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openEditProject = () => {
    if (!project) return;
    setEName(project.name);
    setEDesc(project.description || '');
    setEObj(project.objectives || '');
    setEStart(project.startDate || '');
    setEDeadline(project.deadline || '');
    setEStatus(project.status);
    setEditOpen(true);
  };

  const handleSaveProjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    if (eStart && eDeadline && eDeadline < eStart) {
      setToast({ type: 'error', text: 'End Date (Deadline) cannot be earlier than Start Date.' });
      return;
    }
    try {
      await workforceApi.updateProject(project.id, {
        name: eName.trim(),
        description: eDesc.trim() || undefined,
        objectives: eObj.trim() || undefined,
        startDate: eStart || undefined,
        deadline: eDeadline || undefined,
        status: eStatus,
      });
      setEditOpen(false);
      setToast({ type: 'success', text: 'Project updated' });
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to update project' });
    }
  };

  const handleAssignMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !assignEmpId) return;
    try {
      await workforceApi.assignMember(project.id, assignEmpId, assignRole, assignResp || undefined);
      setAssignEmpId('');
      setAssignResp('');
      setToast({ type: 'success', text: 'Team member assigned' });
      await loadAll();
    } catch {
      setToast({ type: 'error', text: 'Failed to assign team member' });
    }
  };

  const handleRemoveMember = async (membershipId: string) => {
    if (!project) return;
    try {
      await workforceApi.removeMember(project.id, membershipId);
      setToast({ type: 'success', text: 'Team member removed' });
      await loadAll();
    } catch {
      setToast({ type: 'error', text: 'Failed to remove member' });
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !tTitle.trim()) return;
    if (tStartDate && tDueDate && tDueDate < tStartDate) {
      setToast({ type: 'error', text: 'Task due date cannot be earlier than start date.' });
      return;
    }
    try {
      if (editingTask) {
        await workforceApi.updateTask(editingTask.id, {
          title: tTitle.trim(),
          description: tDesc.trim() || undefined,
          assigneeMembershipIds: tAssignees,
          priority: tPriority,
          startDate: tStartDate || undefined,
          dueDate: tDueDate || undefined,
        });
        setToast({ type: 'success', text: 'Task updated' });
      } else {
        await workforceApi.createTask(project.id, {
          title: tTitle.trim(),
          description: tDesc.trim() || undefined,
          assigneeMembershipIds: tAssignees,
          priority: tPriority,
          startDate: tStartDate || undefined,
          dueDate: tDueDate || undefined,
          estimatedHours: Number(tEstHours) || 0,
        });
        setToast({ type: 'success', text: 'Task created' });
      }
      setEditingTask(null);
      setTTitle('');
      setTDesc('');
      setTAssignees([]);
      setTPriority('MEDIUM');
      setTStartDate('');
      setTDueDate('');
      await loadAll();
    } catch {
      setToast({ type: 'error', text: 'Failed to save task' });
    }
  };

  const [deletingTask, setDeletingTask] = useState<{ id: string; title: string } | null>(null);
  const [deletingTaskBusy, setDeletingTaskBusy] = useState(false);

  const handleDeleteTask = async (taskId: string) => {
    setDeletingTaskBusy(true);
    try {
      await workforceApi.deleteTask(taskId);
      setToast({ type: 'success', text: 'Task deleted' });
      setDeletingTask(null);
      await loadAll();
    } catch {
      setToast({ type: 'error', text: 'Failed to delete task' });
    } finally {
      setDeletingTaskBusy(false);
    }
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !mTitle.trim()) return;
    try {
      if (editingMilestoneId) {
        await workforceApi.updateMilestone(editingMilestoneId, {
          title: mTitle.trim(),
          description: mDesc.trim() || undefined,
          membershipIds: mEmps,
          amount: Number(mAmount) || 0,
          dueDate: mDue || undefined,
        });
        setToast({ type: 'success', text: 'Milestone updated' });
      } else {
        await workforceApi.createMilestone(project.id, {
          title: mTitle.trim(),
          description: mDesc.trim() || undefined,
          membershipIds: mEmps,
          amount: Number(mAmount) || 0,
          dueDate: mDue || undefined,
        });
        setToast({ type: 'success', text: 'Milestone created' });
      }
      setEditingMilestoneId(null);
      setMTitle('');
      setMDesc('');
      setMEmps([]);
      setMAmount('0');
      setMDue('');
      await loadAll();
    } catch {
      setToast({ type: 'error', text: 'Failed to save milestone' });
    }
  };

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !project) return;
    setUploadingDoc(true);
    try {
      await workforceApi.uploadProjectDocument(project.id, file);
      setToast({ type: 'success', text: `Uploaded "${file.name}"` });
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to upload document' });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadDoc = async (doc: WfProjectDocument) => {
    try {
      const blob = await workforceApi.downloadProjectDocument(doc.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download document' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading project workspace...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex flex-col items-center justify-center gap-3">
        <p className="text-sm text-red-600">Project not found.</p>
        <button
          onClick={() => navigate('/dashboard/hr?tab=workforce.projects')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects
        </button>
      </div>
    );
  }

  const completedMilestones = project.milestones.filter((m) => m.status === 'APPROVED' || m.status === 'PAID').length;
  const pendingMilestones = project.milestones.length - completedMilestones;

  return (
    <HrWorkspaceShell
      title={project.name}
      subtitle="Workforce Management · Project Details"
      activeTab="workforce.projects"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => navigate('/dashboard/hr?tab=workforce.projects')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-brand-600"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Projects & Work Assignment
          </button>
          {canManage && (
            <button
              onClick={openEditProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              <Pencil className="h-3.5 w-3.5" /> Edit Project
            </button>
          )}
        </div>

        {/* Header Summary */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <FolderKanban className="h-5 w-5 text-brand-600" />
                <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(project.status)}`}>
                  {formatStatusLabel(project.status)}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-400">Project ID: {project.id}</p>
              {project.description && <p className="text-sm text-slate-600 max-w-3xl pt-1">{project.description}</p>}
            </div>

            {canManage && (
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500">Status:</label>
                <select
                  value={project.status}
                  onChange={(e) =>
                    void workforceApi
                      .updateProject(project.id, { name: project.name, status: e.target.value })
                      .then(() => {
                        setToast({ type: 'success', text: 'Project status updated' });
                        void loadAll();
                      })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                >
                  {(['NOT_STARTED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'] as ProjectStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {formatStatusLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Project Manager</div>
              <div className="text-sm font-semibold text-slate-900 truncate">{project.managerName || 'Unassigned'}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Start Date</div>
              <div className="text-sm font-semibold text-slate-900">{project.startDate || '—'}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">End Date (Deadline)</div>
              <div className="text-sm font-semibold text-slate-900">{project.deadline || '—'}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Assigned Employees</div>
              <div className="text-sm font-semibold text-slate-900">{project.memberCount}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Tasks Completed</div>
              <div className="text-sm font-semibold text-slate-900">
                {project.completedTaskCount} / {project.taskCount}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Overall Progress</div>
              <div className="text-sm font-bold text-brand-700">{project.progressPercent}%</div>
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-brand-600 transition-all" style={{ width: `${project.progressPercent}%` }} />
          </div>
        </section>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {(
            [
              { id: 'overview', label: '1. Project Overview' },
              { id: 'team', label: `2. Team Management (${project.members.length})` },
              { id: 'tasks', label: `3. Task Management (${project.tasks.length})` },
              { id: 'milestones', label: `4. Milestones (${project.milestones.length})` },
              { id: 'activity', label: `5. Project Activity (${activities.length})` },
              { id: 'documents', label: `6. Project Documents (${documents.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                activeSection === tab.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 1. Overview */}
        {activeSection === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">Project Objectives</h2>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">
                {project.objectives || 'No project objectives documented yet.'}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">Key Metrics</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Priority</div>
                  <div className="font-semibold text-slate-900">{project.priority}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-xs text-slate-500">Milestones</div>
                  <div className="font-semibold text-slate-900">
                    {completedMilestones} completed · {pendingMilestones} pending
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. Team Management */}
        {activeSection === 'team' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-600" /> Team Management
            </h2>
            {canManage && (
              <form onSubmit={(e) => void handleAssignMember(e)} className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <select
                  required
                  value={assignEmpId}
                  onChange={(e) => setAssignEmpId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="">Select Employee...</option>
                  {employees.map((e) => (
                    <option key={e.membershipId} value={e.membershipId}>
                      {e.fullName} {e.designation ? `(${e.designation})` : ''}
                    </option>
                  ))}
                </select>
                <input
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value)}
                  placeholder="Assigned Role (e.g. Tech Lead, Developer)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                />
                <input
                  value={assignResp}
                  onChange={(e) => setAssignResp(e.target.value)}
                  placeholder="Individual Responsibilities"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                />
                <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 text-white px-4 py-2 text-xs font-semibold">
                  <Plus className="h-3.5 w-3.5" /> Assign Employee
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left p-3">Employee</th>
                    <th className="text-left p-3">Designation</th>
                    <th className="text-left p-3">Assigned Role</th>
                    <th className="text-left p-3">Responsibilities</th>
                    {canManage && <th className="text-right p-3">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {project.members.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        No employees assigned to this project yet.
                      </td>
                    </tr>
                  ) : (
                    project.members.map((m) => (
                      <tr key={m.id}>
                        <td className="p-3 font-semibold text-slate-900">{m.fullName}</td>
                        <td className="p-3 text-slate-600">{m.designation || '—'}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 font-semibold">
                            {m.roleOnProject}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600">{m.responsibilities || '—'}</td>
                        {canManage && (
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => void handleRemoveMember(m.membershipId)}
                              className="text-rose-600 hover:underline font-semibold"
                            >
                              Remove
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. Task Management */}
        {activeSection === 'tasks' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-600" /> Project Task Management
            </h2>
            {canManage && (
              <form onSubmit={(e) => void handleSaveTask(e)} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  {editingTask ? `Editing Task: ${editingTask.title}` : 'Create New Task'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    required
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder="Task Title *"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  />
                  <EmployeeMultiSelect
                    options={employees.length > 0 ? employees : project.members}
                    selectedIds={tAssignees}
                    onChange={setTAssignees}
                    placeholder="Assign employees (multi-select)..."
                  />
                  <select
                    value={tPriority}
                    onChange={(e) => setTPriority(e.target.value as WorkPriority)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  >
                    <option value="LOW">Priority: Low</option>
                    <option value="MEDIUM">Priority: Medium</option>
                    <option value="HIGH">Priority: High</option>
                    <option value="CRITICAL">Priority: Critical</option>
                  </select>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={tStartDate}
                      onChange={(e) => setTStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={tDueDate}
                      onChange={(e) => setTDueDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Est. Hours</label>
                    <input
                      type="number"
                      step="0.5"
                      value={tEstHours}
                      onChange={(e) => setTEstHours(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={tDesc}
                  onChange={(e) => setTDesc(e.target.value)}
                  placeholder="Task description..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                />
                <div className="flex justify-end gap-2">
                  {editingTask && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(null);
                        setTTitle('');
                        setTDesc('');
                        setTAssignees([]);
                        setTStartDate('');
                        setTDueDate('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold">
                    {editingTask ? 'Save Task' : 'Add Task'}
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {project.tasks.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">No tasks created in this project yet.</p>
              ) : (
                project.tasks.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">{t.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {t.priority}
                        </span>
                      </div>
                      {t.description && <p className="text-xs text-slate-600">{t.description}</p>}
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        <span>Assignees:</span>
                        {t.assignees && t.assignees.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {t.assignees.map((a) => (
                              <span
                                key={a.membershipId}
                                className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-medium"
                              >
                                {a.fullName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span>{t.assigneeName || 'Unassigned'}</span>
                        )}
                        <span>· Start: {t.startDate || '—'}</span>
                        <span>· Due: {t.dueDate || '—'}</span>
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
                      <select
                        value={t.status}
                        onChange={(e) =>
                          void workforceApi
                            .updateTask(t.id, { status: e.target.value as ProjectTaskStatus })
                            .then(() => void loadAll())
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
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(t);
                              setTTitle(t.title);
                              setTDesc(t.description || '');
                              setTAssignees(
                                t.assigneeMembershipIds && t.assigneeMembershipIds.length > 0
                                  ? t.assigneeMembershipIds
                                  : t.assigneeMembershipId
                                    ? [t.assigneeMembershipId]
                                    : []
                              );
                              setTPriority(t.priority);
                              setTStartDate(t.startDate || '');
                              setTDueDate(t.dueDate || '');
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Edit task"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTask({ id: t.id, title: t.title })}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Delete task"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 4. Milestone Management */}
        {activeSection === 'milestones' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MilestoneIcon className="h-4 w-4 text-brand-600" /> Milestone Management
              </h2>
              <div className="text-xs text-slate-600">
                Completed: <strong>{completedMilestones}</strong> · Pending: <strong>{pendingMilestones}</strong>
              </div>
            </div>
            {canManage && (
              <form onSubmit={(e) => void handleSaveMilestone(e)} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="text-xs font-semibold text-slate-700">
                  {editingMilestoneId ? 'Edit Milestone' : 'Create New Milestone'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <input
                    required
                    value={mTitle}
                    onChange={(e) => setMTitle(e.target.value)}
                    placeholder="Milestone Name *"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  />
                  <input
                    value={mDesc}
                    onChange={(e) => setMDesc(e.target.value)}
                    placeholder="Description"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  />
                  <EmployeeMultiSelect
                    options={employees.length > 0 ? employees : project.members}
                    selectedIds={mEmps}
                    onChange={setMEmps}
                    placeholder="Assign employees (multi-select)..."
                  />
                  <input
                    type="date"
                    value={mDue}
                    onChange={(e) => setMDue(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  {editingMilestoneId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMilestoneId(null);
                        setMTitle('');
                        setMDesc('');
                        setMEmps([]);
                        setMAmount('0');
                        setMDue('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                  <button type="submit" className="rounded-lg bg-brand-600 text-white px-4 py-1.5 text-xs font-semibold">
                    {editingMilestoneId ? 'Save Milestone' : 'Create Milestone'}
                  </button>
                </div>
              </form>
            )}
            <div className="space-y-2.5">
              {project.milestones.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">No milestones defined yet.</p>
              ) : (
                project.milestones.map((ms) => (
                  <div key={ms.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{ms.title}</div>
                      {ms.description && <p className="text-xs text-slate-600 mt-0.5">{ms.description}</p>}
                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                        <span>Responsible:</span>
                        {ms.assignees && ms.assignees.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {ms.assignees.map((a) => (
                              <span
                                key={a.membershipId}
                                className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-medium"
                              >
                                {a.fullName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span>{ms.employeeName || 'Unassigned'}</span>
                        )}
                        <span>· Target Date: {ms.dueDate || '—'}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(ms.status)}`}>
                        {formatStatusLabel(ms.status)}
                      </span>
                      {canManage && (
                        <>
                          <select
                            value={ms.status}
                            onChange={(e) =>
                              void workforceApi
                                .updateMilestoneStatus(ms.id, e.target.value as MilestoneStatus)
                                .then(() => void loadAll())
                            }
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                          >
                            <option value="PENDING">Pending</option>
                            <option value="SUBMITTED">Submitted</option>
                            <option value="APPROVED">Completed / Approved</option>
                            <option value="REJECTED">Rejected</option>
                            <option value="PAID">Paid</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMilestoneId(ms.id);
                              setMTitle(ms.title);
                              setMDesc(ms.description || '');
                              setMEmps(
                                ms.membershipIds && ms.membershipIds.length > 0
                                  ? ms.membershipIds
                                  : ms.membershipId
                                    ? [ms.membershipId]
                                    : []
                              );
                              setMAmount(String(ms.amount ?? 0));
                              setMDue(ms.dueDate || '');
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            title="Edit milestone"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 5. Project Activity */}
        {activeSection === 'activity' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand-600" /> Project Activity Timeline
            </h2>
            {activities.length === 0 ? (
              <p className="text-sm text-slate-400">No project activities recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {activities.map((a) => (
                  <div key={a.id} className="border-l-2 border-brand-200 pl-3 py-1">
                    <div className="text-xs font-semibold text-slate-900">{a.action}</div>
                    <div className="text-xs text-slate-600">{a.details}</div>
                    <div className="text-[11px] text-slate-400">
                      {a.actorName || 'System'} · {new Date(a.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. Project Documents */}
        {activeSection === 'documents' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-600" /> Project Documents
              </h2>
              {canManage && (
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold cursor-pointer hover:bg-brand-700">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingDoc ? 'Uploading...' : 'Upload Document'}
                  <input type="file" disabled={uploadingDoc} onChange={(e) => void handleUploadDoc(e)} className="hidden" />
                </label>
              )}
            </div>
            {documents.length === 0 ? (
              <p className="text-sm text-slate-400">No documents uploaded for this project yet.</p>
            ) : (
              <div className="space-y-2.5">
                {documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{d.fileName}</div>
                      <div className="text-xs text-slate-500">
                        {formatBytes(d.fileSizeBytes)} · Uploaded by {d.uploadedByName || 'HR'} on{' '}
                        {new Date(d.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDownloadDoc(d)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> Download
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() =>
                            void workforceApi.deleteProjectDocument(d.id).then(() => {
                              setToast({ type: 'success', text: 'Document deleted' });
                              void loadAll();
                            })
                          }
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Project Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Edit Project Details</h3>
            <form onSubmit={(e) => void handleSaveProjectEdit(e)} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
                <input
                  required
                  value={eName}
                  onChange={(e) => setEName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={eDesc}
                  onChange={(e) => setEDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Objectives</label>
                <textarea
                  rows={2}
                  value={eObj}
                  onChange={(e) => setEObj(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" /> Start Date
                  </label>
                  <input
                    type="date"
                    value={eStart}
                    onChange={(e) => setEStart(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" /> End Date (Deadline)
                  </label>
                  <input
                    type="date"
                    value={eDeadline}
                    min={eStart || undefined}
                    onChange={(e) => setEDeadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold">
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deletingTask)}
        title="Delete Project Task"
        message={`Are you sure you want to delete the task "${deletingTask?.title}"? Associated task report references will be unlinked.`}
        confirmLabel="Confirm Delete"
        busy={deletingTaskBusy}
        onCancel={() => setDeletingTask(null)}
        onConfirm={() => {
          if (deletingTask) void handleDeleteTask(deletingTask.id);
        }}
      />
    </HrWorkspaceShell>
  );
};
