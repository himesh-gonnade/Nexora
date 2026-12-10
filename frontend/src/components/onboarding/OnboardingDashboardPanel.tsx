import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Clock,
  CheckCircle2,
  PauseCircle,
  AlertTriangle,
  Calendar,
  FileWarning,
  ClipboardCheck,
  RefreshCw,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { Department, OnboardingDashboard, OnboardingStatus } from '../../types/platform';
import { getStatusBadgeClass } from './onboardingUtils';

interface Props {
  departments: Department[];
  onNavigateTab: (tab: string) => void;
}

export const OnboardingDashboardPanel: React.FC<Props> = ({ departments, onNavigateTab }) => {
  const [data, setData] = useState<OnboardingDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState('');
  const [status, setStatus] = useState<OnboardingStatus | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.getOnboardingDashboard({
        departmentId: departmentId || undefined,
        designation: designation || undefined,
        status: status || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [departmentId, designation, status, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const kpis = data
    ? [
        { label: 'Total in Onboarding', value: data.totalInOnboarding, icon: <Users className="h-4 w-4 text-brand-600" /> },
        { label: 'Not Started', value: data.notStarted, icon: <Clock className="h-4 w-4 text-slate-500" /> },
        { label: 'In Progress', value: data.inProgress, icon: <RefreshCw className="h-4 w-4 text-sky-600" /> },
        { label: 'Completed', value: data.completed, icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" /> },
        { label: 'On Hold', value: data.onHold, icon: <PauseCircle className="h-4 w-4 text-amber-600" /> },
        { label: 'Delayed Onboarding', value: data.delayedOnboarding, icon: <AlertTriangle className="h-4 w-4 text-rose-600" /> },
        { label: 'Upcoming Joinings (30d)', value: data.upcomingJoiningDates, icon: <Calendar className="h-4 w-4 text-indigo-600" /> },
        { label: 'Pending Approvals', value: data.pendingHrApprovals, icon: <ClipboardCheck className="h-4 w-4 text-amber-600" /> },
        { label: 'Pending Documents', value: data.pendingDocuments, icon: <FileWarning className="h-4 w-4 text-amber-600" /> },
        { label: 'Overdue Tasks', value: data.overdueTasks, icon: <AlertTriangle className="h-4 w-4 text-rose-600" /> },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Department</label>
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Designation</label>
          <input
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="Filter by role..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as OnboardingStatus | '')}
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
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Joining From</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Joining To</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
        </div>
        <button
          onClick={() => { setDepartmentId(''); setDesignation(''); setStatus(''); setFromDate(''); setToDate(''); }}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          Reset
        </button>
      </div>

      {loading && !data ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-sm text-slate-500">Loading onboarding dashboard...</div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {kpis.map((k) => (
              <div key={k.label} className="bg-white p-4 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{k.label}</span>
                  {k.icon}
                </div>
                <div className="mt-2 text-2xl font-bold text-slate-900">{k.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Upcoming Joining Schedule</h3>
                <button onClick={() => onNavigateTab('onboarding.hires')} className="text-xs text-brand-600 hover:underline">View all</button>
              </div>
              {data.upcomingJoinings.length === 0 ? (
                <p className="text-xs text-slate-500">No upcoming joinings in range.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.upcomingJoinings.map((j) => (
                    <div key={j.onboardingId} className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                      <div>
                        <div className="font-medium text-slate-900">{j.candidateName}</div>
                        <div className="text-slate-500">{j.positionTitle} · {j.departmentName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-slate-800">{j.startDate}</div>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-medium ${getStatusBadgeClass(j.status)}`}>
                          {j.joiningConfirmed ? 'Confirmed' : j.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Department-Wise Progress</h3>
                <span className="text-xs text-slate-500">
                  {data.completedTasks}/{data.totalTasks} tasks done
                </span>
              </div>
              {data.departmentProgress.length === 0 ? (
                <p className="text-xs text-slate-500">No department data available.</p>
              ) : (
                <div className="space-y-3">
                  {data.departmentProgress.map((dp) => (
                    <div key={dp.departmentName} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800">{dp.departmentName}</span>
                        <span className="text-slate-500">{dp.averageProgressPercent}% ({dp.totalHires} hires)</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-brand-600 rounded-full" style={{ width: `${dp.averageProgressPercent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Recent Onboarding Activities</h3>
              {data.recentActivities.length === 0 ? (
                <p className="text-xs text-slate-500">No activity recorded yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {data.recentActivities.map((act) => (
                    <div key={act.id} className="border-t border-slate-100 pt-2 text-xs">
                      <div className="font-medium text-slate-800">{act.action.replace(/_/g, ' ')}</div>
                      <div className="text-slate-600">{act.details}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {act.actorEmail || 'System'} · {new Date(act.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
