import React, { useCallback, useEffect, useState } from 'react';
import { Briefcase, Clock, Calendar, Wallet, Plus, Trash2, Download } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type {
  ActivityType,
  WfAttendanceRecord,
  WfEmployeeSelfDashboard,
  WfPayrollRecord,
  WfProject,
  WfWorkReport,
} from '../../types/workforce';
import { formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from '../onboarding/onboardingUtils';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

interface EntryDraft {
  projectId: string;
  taskId: string;
  activityType: ActivityType;
  description: string;
  durationMinutes: string;
  remarks: string;
}

export const WorkforceSelfServicePanel: React.FC<Props> = ({ onNotify }) => {
  const [tab, setTab] = useState<'overview' | 'projects' | 'reports' | 'attendance' | 'salary'>('overview');
  const [dash, setDash] = useState<WfEmployeeSelfDashboard | null>(null);
  const [projects, setProjects] = useState<WfProject[]>([]);
  const [reports, setReports] = useState<WfWorkReport[]>([]);
  const [attendance, setAttendance] = useState<WfAttendanceRecord[]>([]);
  const [payroll, setPayroll] = useState<WfPayrollRecord[]>([]);

  const [workDate, setWorkDate] = useState(new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<EntryDraft[]>([
    { projectId: '', taskId: '', activityType: 'PROJECT', description: '', durationMinutes: '240', remarks: '' },
  ]);

  const load = useCallback(async () => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const to = now.toISOString().slice(0, 10);
    try {
      const [d, p, r, a, pay] = await Promise.all([
        workforceApi.myDashboard(),
        workforceApi.myProjects(),
        workforceApi.myReports(),
        workforceApi.myAttendance(from, to),
        workforceApi.myPayroll(),
      ]);
      setDash(d); setProjects(p); setReports(r); setAttendance(a); setPayroll(pay);
    } catch {
      onNotify('error', 'Failed to load your workforce portal');
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveReport = async (submit: boolean) => {
    const valid = entries.filter((e) => e.description.trim() && Number(e.durationMinutes) > 0);
    if (valid.length === 0) {
      onNotify('error', 'Add at least one work entry with description and duration');
      return;
    }
    try {
      await workforceApi.saveMyReport({
        workDate,
        submit,
        entries: valid.map((e) => ({
          projectId: e.projectId || undefined,
          taskId: e.taskId || undefined,
          activityType: e.projectId ? 'PROJECT' : e.activityType,
          description: e.description.trim(),
          durationMinutes: Number(e.durationMinutes),
          remarks: e.remarks || undefined,
        })),
      });
      onNotify('success', submit ? 'Daily work report submitted for manager review' : 'Draft saved');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to save work report');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">My Workforce Portal</h2>
          <p className="text-xs text-slate-500 mt-0.5">Track assigned projects, submit daily work reports, monitor attendance, and download payslips.</p>
        </div>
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
            <div className="text-xs text-slate-500 mt-1">{(dash.todaySubmittedMinutes / 60).toFixed(2)}h logged</div>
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
                <div className="pt-2 space-y-1">
                  {p.tasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between py-1 border-t border-slate-100">
                      <span>{t.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getStatusBadgeClass(t.status)}`}>{formatStatusLabel(t.status)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-sm text-slate-900">Submit Daily Work Report</div>
              <input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5" />
            </div>
            {entries.map((entry, idx) => (
              <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <select value={entry.projectId} onChange={(e) => { const n = [...entries]; n[idx].projectId = e.target.value; setEntries(n); }} className="md:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                  <option value="">Internal Activity</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                {!entry.projectId ? (
                  <select value={entry.activityType} onChange={(e) => { const n = [...entries]; n[idx].activityType = e.target.value as ActivityType; setEntries(n); }} className="md:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                    <option value="TEAM_MEETING">Team Meeting</option>
                    <option value="TRAINING">Training</option>
                    <option value="DOCUMENTATION">Documentation</option>
                    <option value="ADMIN">Admin Work</option>
                    <option value="OTHER_INTERNAL">Other</option>
                  </select>
                ) : (
                  <div className="md:col-span-2 flex items-center text-slate-500 px-2">Project Work</div>
                )}
                <input value={entry.description} onChange={(e) => { const n = [...entries]; n[idx].description = e.target.value; setEntries(n); }} placeholder="What did you work on? *" className="md:col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5" />
                <input type="number" min={1} value={entry.durationMinutes} onChange={(e) => { const n = [...entries]; n[idx].durationMinutes = e.target.value; setEntries(n); }} placeholder="Minutes" className="md:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5" />
                <button type="button" onClick={() => setEntries(entries.filter((_, i) => i !== idx))} className="md:col-span-1 flex items-center justify-center text-rose-500 hover:text-rose-700">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" onClick={() => setEntries([...entries, { projectId: '', taskId: '', activityType: 'PROJECT', description: '', durationMinutes: '120', remarks: '' }])} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium">
                <Plus className="h-3.5 w-3.5" /> Add Entry
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => void handleSaveReport(false)} className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white font-medium">Save Draft</button>
                <button type="button" onClick={() => void handleSaveReport(true)} className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Submit Report</button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {reports.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{r.workDate} · {(r.totalMinutes / 60).toFixed(2)}h total · {(r.approvedMinutes / 60).toFixed(2)}h approved</div>
                  {r.managerFeedback && <div className="text-slate-500 italic">Feedback: {r.managerFeedback}</div>}
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>{formatStatusLabel(r.status)}</span>
              </div>
            ))}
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
                    <td className="px-4 py-2.5">{(a.approvedMinutes / 60).toFixed(2)}h</td>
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
                      <button type="button" onClick={() => void workforceApi.downloadPayslip(r.id).then((b) => triggerBlobDownload(b, `payslip_${r.periodName}.txt`))} className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium">
                        <Download className="h-3.5 w-3.5" /> Download
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
