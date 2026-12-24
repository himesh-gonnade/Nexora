import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, Clock, Calendar, Wallet, Plus, Trash2, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { workforceApi } from '../../api/workforceApi';
import type {
  ActivityType,
  WfAttendanceRecord,
  WfEmployeeSelfDashboard,
  WfPayrollRecord,
  WfProject,
  WfProjectTask,
  WfWorkReport,
  WfWorkReportEntry,
} from '../../types/workforce';
import { formatDurationHM, formatDurationLong, formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import { PayslipModal } from './PayslipModal';
import { TaskProgressBar } from './TaskProgressBar';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

interface EntryDraft {
  projectId: string;
  taskId: string;
  activityType: ActivityType;
  description: string;
  hours: string;
  minutes: string;
  progressPercent: string;
  pendingWork: string;
  challenges: string;
  attachmentUrl: string;
  remarks: string;
}

export const WorkforceSelfServicePanel: React.FC<Props> = ({ onNotify }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'overview' | 'projects' | 'reports' | 'attendance' | 'salary'>('overview');
  const [dash, setDash] = useState<WfEmployeeSelfDashboard | null>(null);
  const [projects, setProjects] = useState<WfProject[]>([]);
  const [myTasks, setMyTasks] = useState<WfProjectTask[]>([]);
  const [reports, setReports] = useState<WfWorkReport[]>([]);
  const [attendance, setAttendance] = useState<WfAttendanceRecord[]>([]);
  const [payroll, setPayroll] = useState<WfPayrollRecord[]>([]);
  const [payslipRecord, setPayslipRecord] = useState<WfPayrollRecord | null>(null);
  const [historyTask, setHistoryTask] = useState<WfProjectTask | null>(null);
  const [taskHistory, setTaskHistory] = useState<WfWorkReportEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [workDate, setWorkDate] = useState(new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<EntryDraft[]>([
    {
      projectId: '',
      taskId: '',
      activityType: 'PROJECT',
      description: '',
      hours: '4',
      minutes: '0',
      progressPercent: '',
      pendingWork: '',
      challenges: '',
      attachmentUrl: '',
      remarks: '',
    },
  ]);

  const load = useCallback(async () => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const to = now.toISOString().slice(0, 10);
    try {
      const [d, p, t, r, a, pay] = await Promise.all([
        workforceApi.myDashboard(),
        workforceApi.myProjects(),
        workforceApi.myTasks().catch(() => [] as WfProjectTask[]),
        workforceApi.myReports(),
        workforceApi.myAttendance(from, to),
        workforceApi.myPayroll(),
      ]);
      setDash(d); setProjects(p); setMyTasks(t); setReports(r); setAttendance(a); setPayroll(pay);
    } catch {
      onNotify('error', 'Failed to load your workforce portal');
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveReport = async (submit: boolean) => {
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      const h = Number(e.hours || 0);
      const m = Number(e.minutes || 0);
      if (!Number.isInteger(h) || h < 0) {
        onNotify('error', `Entry #${i + 1}: Hours must be a non-negative integer`);
        return;
      }
      if (!Number.isInteger(m) || m < 0 || m > 59) {
        onNotify('error', `Entry #${i + 1}: Minutes must be between 0 and 59`);
        return;
      }
      if (!e.description.trim()) {
        onNotify('error', `Entry #${i + 1}: Work description is required`);
        return;
      }
      if (h * 60 + m <= 0) {
        onNotify('error', `Entry #${i + 1}: Time spent must be greater than 0`);
        return;
      }
    }
    const totalDayMins = entries.reduce((acc, e) => acc + Number(e.hours || 0) * 60 + Number(e.minutes || 0), 0);
    if (totalDayMins > 24 * 60) {
      onNotify('error', 'Total daily working time cannot exceed 24 hours');
      return;
    }
    try {
      await workforceApi.saveMyReport({
        workDate,
        submit,
        entries: entries.map((e) => {
          const h = Number(e.hours || 0);
          const m = Number(e.minutes || 0);
          return {
            projectId: e.projectId || undefined,
            taskId: e.taskId || undefined,
            activityType: e.projectId ? 'PROJECT' : e.activityType,
            description: e.description.trim(),
            hours: h,
            minutes: m,
            durationMinutes: h * 60 + m,
            progressPercent: e.progressPercent ? Number(e.progressPercent) : undefined,
            pendingWork: e.pendingWork.trim() || undefined,
            challenges: e.challenges.trim() || undefined,
            attachmentUrl: e.attachmentUrl.trim() || undefined,
            remarks: e.remarks || undefined,
          };
        }),
      });
      onNotify('success', submit ? 'Daily work report submitted for manager review' : 'Draft saved');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to save work report');
    }
  };

  const loadReportIntoForm = (rep: WfWorkReport) => {
    setWorkDate(rep.workDate);
    setEntries(
      rep.entries.map((e) => ({
        projectId: e.projectId || '',
        taskId: e.taskId || '',
        activityType: e.activityType,
        description: e.description,
        hours: String(Math.floor(e.durationMinutes / 60)),
        minutes: String(e.durationMinutes % 60),
        progressPercent: e.progressPercent != null ? String(e.progressPercent) : '',
        pendingWork: e.pendingWork || '',
        challenges: e.challenges || '',
        attachmentUrl: e.attachmentUrl || '',
        remarks: e.remarks || '',
      }))
    );
  };

  const openTaskHistory = async (task: WfProjectTask) => {
    setHistoryTask(task);
    setLoadingHistory(true);
    try {
      setTaskHistory(await workforceApi.listTaskReports(task.id));
    } catch {
      setTaskHistory([]);
      onNotify('error', 'Failed to load task reporting history');
    } finally {
      setLoadingHistory(false);
    }
  };

  const startTaskWork = async (task: WfProjectTask) => {
    try {
      await workforceApi.updateTask(task.id, { status: 'IN_PROGRESS' });
      onNotify('success', `Started work on "${task.title}"`);
      await load();
    } catch {
      onNotify('error', 'Failed to update task status');
    }
  };

  const prefillReportForTask = (projectId: string, taskId: string) => {
    setEntries([
      {
        projectId,
        taskId,
        activityType: 'PROJECT',
        description: '',
        hours: '2',
        minutes: '0',
        progressPercent: '',
        pendingWork: '',
        challenges: '',
        attachmentUrl: '',
        remarks: '',
      },
    ]);
    setTab('reports');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">My Workforce Portal</h2>
          <p className="text-xs text-slate-500 mt-0.5">Track assigned projects, submit daily work reports, monitor attendance, and download payslips.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr/workforce/leaves')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-brand-700 shadow-sm"
          >
            <Calendar className="h-3.5 w-3.5" /> Apply for Leave
          </button>
          <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {([
              ['overview', 'Overview'],
              ['projects', 'My Projects'],
              ['reports', 'Daily Work'],
              ['attendance', 'Attendance'],
              ['salary', 'My Salary'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-md font-medium transition ${tab === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'overview' && dash && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500 flex items-center justify-between">Assigned Projects <Briefcase className="h-4 w-4 text-indigo-600" /></div>
            <div className="text-2xl font-semibold text-slate-900 mt-2">{dash.assignedProjectCount}</div>
            <div className="text-xs text-slate-500 mt-1">{dash.activeTaskCount} active tasks</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500 flex items-center justify-between">Today&apos;s Report <Clock className="h-4 w-4 text-indigo-600" /></div>
            <div className="text-lg font-semibold text-slate-900 mt-2">{formatStatusLabel(dash.todayReportStatus)}</div>
            <div className="text-xs text-slate-500 mt-1">{formatDurationHM(dash.todaySubmittedMinutes)} logged</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500 flex items-center justify-between">Monthly Attendance <Calendar className="h-4 w-4 text-indigo-600" /></div>
            <div className="text-2xl font-semibold text-emerald-700 mt-2">{dash.monthlyAttendance.totalPayableDays}d</div>
            <div className="text-xs text-slate-500 mt-1">{dash.monthlyAttendance.totalApprovedHours}h approved</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500 flex items-center justify-between">Estimated Earnings <Wallet className="h-4 w-4 text-indigo-600" /></div>
            <div className="text-2xl font-semibold text-slate-900 mt-2">₹{dash.estimatedCurrentEarnings.toLocaleString()}</div>
            <div className="text-xs text-slate-500 mt-1">{dash.latestPayroll ? formatStatusLabel(dash.latestPayroll.status) : 'Estimate'}</div>
          </div>
        </div>
      )}

      {tab === 'projects' && (
        <div className="space-y-5">
          {myTasks.filter((t) => !t.projectId).length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <div className="font-semibold text-sm text-slate-900">Assigned Independent Tasks</div>
              <div className="divide-y divide-slate-100">
                {myTasks.filter((t) => !t.projectId).map((t) => (
                  <div key={t.id} className="py-2.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-medium text-slate-900">
                        {t.title}
                        {t.overdue && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">Overdue</span>
                        )}
                      </div>
                      <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusBadgeClass(t.status)}`}>
                        {formatStatusLabel(t.status)} ({t.progressPercent}%)
                      </span>
                    </div>
                    {t.dueDate && <div className="text-[11px] text-slate-500">Due: {t.dueDate}</div>}
                    <TaskProgressBar progressPercent={t.progressPercent} reportedProgressPercent={t.reportedProgressPercent} lastProgressAt={t.lastProgressAt} />
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {(t.status === 'PENDING' || t.status === 'ASSIGNED' || t.status === 'REVISION_REQUIRED') && (
                        <button type="button" onClick={() => void startTaskWork(t)} className="px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-medium hover:bg-indigo-100">Start Work</button>
                      )}
                      {t.status !== 'COMPLETED' && (
                        <button type="button" onClick={() => prefillReportForTask('', t.id)} className="px-2 py-1 rounded bg-brand-600 text-white text-[11px] font-medium hover:bg-brand-700">Submit Work Report</button>
                      )}
                      <button type="button" onClick={() => void openTaskHistory(t)} className="px-2 py-1 rounded border border-slate-200 text-slate-600 text-[11px] font-medium hover:bg-slate-50">Reports ({t.reportCount ?? 0})</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.length === 0 ? (
            <div className="col-span-full bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-400">No projects assigned yet.</div>
          ) : (
            projects.map((p) => (
              <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">{p.name}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(p.status)}`}>{formatStatusLabel(p.status)}</span>
                </div>
                <div className="text-slate-500">Manager: {p.managerName || '—'} {p.deadline ? `· Due ${p.deadline}` : ''}</div>
                <div className="pt-2 space-y-2">
                  {p.tasks.map((t) => (
                    <div key={t.id} className="py-2 border-t border-slate-100 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-medium text-slate-900">
                          {t.title}
                          {t.overdue && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                              Overdue
                            </span>
                          )}
                        </div>
                        <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusBadgeClass(t.status)}`}>
                          {formatStatusLabel(t.status)} ({t.progressPercent}%)
                        </span>
                      </div>
                      {t.dueDate && <div className="text-[11px] text-slate-500">Due: {t.dueDate}</div>}
                      <TaskProgressBar
                        progressPercent={t.progressPercent}
                        reportedProgressPercent={t.reportedProgressPercent}
                        lastProgressAt={t.lastProgressAt}
                      />
                      {t.feedback && (
                        <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                          Manager Feedback: {t.feedback}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {(t.status === 'PENDING' || t.status === 'ASSIGNED' || t.status === 'REVISION_REQUIRED') && (
                          <button
                            type="button"
                            onClick={() => void startTaskWork(t)}
                            className="px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 text-[11px] font-medium hover:bg-indigo-100"
                          >
                            Start Work
                          </button>
                        )}
                        {t.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => prefillReportForTask(p.id, t.id)}
                            className="px-2 py-1 rounded bg-brand-600 text-white text-[11px] font-medium hover:bg-brand-700"
                          >
                            Submit Work Report
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void openTaskHistory(t)}
                          className="px-2 py-1 rounded border border-slate-200 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
                        >
                          Reports ({t.reportCount ?? 0})
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-sm text-slate-900">Daily Work Report</div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter the actual time spent working on each assigned task. For example, if you worked for 4 hours and 30 minutes, enter 4 hours and 30 minutes. Submit your completed work for manager approval.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-slate-600 font-medium">Work Date:</label>
                <input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5" />
              </div>
            </div>

            {entries.map((entry, idx) => {
              const selectedProj = projects.find((p) => p.id === entry.projectId);
              const entryTotalMins = (Number(entry.hours) || 0) * 60 + (Number(entry.minutes) || 0);
              return (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 items-end">
                  <div className="md:col-span-3 space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">Assigned Project</label>
                    <select
                      value={entry.projectId}
                      onChange={(e) => {
                        const n = [...entries];
                        n[idx].projectId = e.target.value;
                        n[idx].taskId = '';
                        setEntries(n);
                      }}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                    >
                      <option value="">Internal / General Work</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>

                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">Work Category / Task</label>
                    {entry.projectId && selectedProj && selectedProj.tasks.length > 0 ? (
                      <select
                        value={entry.taskId}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].taskId = e.target.value;
                          setEntries(n);
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                      >
                        <option value="">General Project Task</option>
                        {selectedProj.tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                      </select>
                    ) : !entry.projectId ? (
                      <select
                        value={entry.activityType}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].activityType = e.target.value as ActivityType;
                          setEntries(n);
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                      >
                        <option value="TEAM_MEETING">Team Meeting</option>
                        <option value="TRAINING">Training</option>
                        <option value="DOCUMENTATION">Documentation</option>
                        <option value="ADMIN">Admin Work</option>
                        <option value="OTHER_INTERNAL">Other</option>
                      </select>
                    ) : (
                      <div className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-500">Project Work</div>
                    )}
                  </div>

                  <div className="md:col-span-4 space-y-1">
                    <label className="block text-[11px] font-medium text-slate-600">Work Description *</label>
                    <input
                      value={entry.description}
                      onChange={(e) => {
                        const n = [...entries];
                        n[idx].description = e.target.value;
                        setEntries(n);
                      }}
                      placeholder="Describe work completed..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    />
                  </div>

                  <div className="md:col-span-2 grid grid-cols-2 gap-1.5">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-600">Hours</label>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        step={1}
                        value={entry.hours}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].hours = e.target.value;
                          setEntries(n);
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-600">Minutes (0-59)</label>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        step={1}
                        value={entry.minutes}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].minutes = e.target.value;
                          setEntries(n);
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-12 grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-200/70">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Progress % (0-100)</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={entry.progressPercent}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].progressPercent = e.target.value;
                          setEntries(n);
                        }}
                        placeholder="e.g. 75"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Pending Work</label>
                      <input
                        value={entry.pendingWork}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].pendingWork = e.target.value;
                          setEntries(n);
                        }}
                        placeholder="Remaining items..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Challenges / Blockers</label>
                      <input
                        value={entry.challenges}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].challenges = e.target.value;
                          setEntries(n);
                        }}
                        placeholder="Any blockers..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">Attachment / Link</label>
                      <input
                        value={entry.attachmentUrl}
                        onChange={(e) => {
                          const n = [...entries];
                          n[idx].attachmentUrl = e.target.value;
                          setEntries(n);
                        }}
                        placeholder="https://... (optional)"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-1 flex items-center justify-between md:justify-end gap-2 pb-1">
                    <span className="text-[11px] font-semibold text-indigo-700">{formatDurationHM(entryTotalMins)}</span>
                    {entries.length > 1 && (
                      <button type="button" onClick={() => setEntries(entries.filter((_, i) => i !== idx))} className="text-rose-500 hover:text-rose-700">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setEntries([
                      ...entries,
                      {
                        projectId: '',
                        taskId: '',
                        activityType: 'PROJECT',
                        description: '',
                        hours: '2',
                        minutes: '0',
                        progressPercent: '',
                        pendingWork: '',
                        challenges: '',
                        attachmentUrl: '',
                        remarks: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Another Entry
                </button>
                <span className="text-xs font-medium text-slate-600">
                  Daily Total:{' '}
                  <strong className="text-indigo-700">
                    {formatDurationLong(entries.reduce((acc, e) => acc + (Number(e.hours) || 0) * 60 + (Number(e.minutes) || 0), 0))}
                  </strong>
                </span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void handleSaveReport(false)} className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white font-medium hover:bg-slate-50">
                  Save Draft
                </button>
                <button type="button" onClick={() => void handleSaveReport(true)} className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">
                  Submit Report
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {reports.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No work reports submitted yet.</div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {r.workDate} · Total: {formatDurationHM(r.totalMinutes)} · Approved: {formatDurationHM(r.approvedMinutes)}
                    </div>
                    {r.managerFeedback && <div className="text-rose-600 italic mt-0.5">Feedback: {r.managerFeedback}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>
                      {formatStatusLabel(r.status)}
                    </span>
                    {(r.status === 'DRAFT' || r.status === 'REJECTED' || r.status === 'CORRECTION_REQUESTED') && (
                      <button
                        type="button"
                        onClick={() => loadReportIntoForm(r)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Approved Hours</th>
                <th className="px-4 py-2.5">Payable Day</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attendance.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">No attendance records this month yet.</td></tr>
              ) : (
                attendance.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono">{a.attendanceDate}</td>
                    <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(a.status)}`}>{formatStatusLabel(a.status)}</span></td>
                    <td className="px-4 py-2.5">{formatDurationHM(a.approvedMinutes)}</td>
                    <td className="px-4 py-2.5">{a.payableDayFraction}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'salary' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Period</th>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Days / Hours</th>
                <th className="px-4 py-2.5">Net Salary</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payroll.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No payroll records generated yet.</td></tr>
              ) : (
                payroll.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{r.periodName}</td>
                    <td className="px-4 py-2.5">{formatStatusLabel(r.compensationModel)}</td>
                    <td className="px-4 py-2.5">{r.payableDays}d · {r.approvedHours}h</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">₹{r.netSalary.toLocaleString()}</td>
                    <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>{formatStatusLabel(r.status)}</span></td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => setPayslipRecord(r)} className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium">
                        <Download className="h-3.5 w-3.5" /> View / Download
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      {payslipRecord && <PayslipModal record={payslipRecord} onClose={() => setPayslipRecord(null)} />}
      {historyTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setHistoryTask(null)}>
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Task Reporting History</h3>
                <p className="text-xs text-slate-500">{historyTask.title} · {formatStatusLabel(historyTask.status)} ({historyTask.progressPercent}%)</p>
              </div>
              <button type="button" onClick={() => setHistoryTask(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-800">Close</button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3 text-xs">
              {loadingHistory ? (
                <div className="py-8 text-center text-slate-400">Loading reports...</div>
              ) : taskHistory.length === 0 ? (
                <div className="py-8 text-center text-slate-400">No daily work reports submitted for this task yet.</div>
              ) : (
                taskHistory.map((h) => (
                  <div key={h.id} className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{h.workDate || 'Report'} · {formatDurationHM(h.durationMinutes)}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(h.status)}`}>{formatStatusLabel(h.status)}</span>
                    </div>
                    <p className="text-slate-700">{h.description}</p>
                    {h.progressPercent != null && <div className="text-indigo-700">Progress Reported: {h.progressPercent}%</div>}
                    {h.pendingWork && <div className="text-slate-600">Pending Work: {h.pendingWork}</div>}
                    {h.challenges && <div className="text-amber-700">Challenges: {h.challenges}</div>}
                    {h.feedback && <div className="text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1">Feedback: {h.feedback}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
