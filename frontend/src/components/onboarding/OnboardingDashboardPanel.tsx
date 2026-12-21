import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CentralizedOnboardingSummary,
  CompanyUser,
  Department,
  OnboardingStageConfig,
} from '../../types/platform';
import { formatStatusLabel, getInitials, getStatusBadgeClass } from './onboardingUtils';
import { ScrollableTableWrapper } from '../common/ScrollableTableWrapper';

interface Props {
  departments: Department[];
  companyUsers?: CompanyUser[];
  hasPerm?: (code: string) => boolean;
  onNavigateTab: (tab: string) => void;
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

export const OnboardingDashboardPanel: React.FC<Props> = ({
  departments,
  onNotify = () => {},
}) => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<CentralizedOnboardingSummary | null>(null);
  const [stages, setStages] = useState<OnboardingStageConfig[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [stageId, setStageId] = useState('');
  const [status, setStatus] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [sortBy, setSortBy] = useState('joiningDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, stageList] = await Promise.all([
        platformApi.getCentralizedOnboardingDashboard({
          search: search || undefined,
          departmentId: departmentId || undefined,
          stageId: stageId || undefined,
          status: status || undefined,
          pendingAction: pendingAction || undefined,
          sortBy,
          sortDir,
        }),
        platformApi.listOnboardingStages(true),
      ]);
      setSummary(dash);
      setStages(stageList);
    } catch {
      onNotify('error', 'Failed to load onboarding dashboard');
    } finally {
      setLoading(false);
    }
  }, [search, departmentId, stageId, status, pendingAction, sortBy, sortDir, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const kpis = summary
    ? [
        {
          label: 'Total New Hires',
          value: summary.totalOnboarding,
          icon: <Users className="h-4 w-4 text-indigo-600" />,
          onClick: () => { setStatus(''); setPendingAction(''); },
        },
        {
          label: 'In Progress',
          value: summary.inProgress,
          icon: <RefreshCw className="h-4 w-4 text-indigo-600" />,
          onClick: () => { setStatus('IN_PROGRESS'); setPendingAction(''); },
        },
        {
          label: 'Pending Employee',
          value: summary.pendingEmployeeAction,
          icon: <UserCheck className="h-4 w-4 text-amber-600" />,
          onClick: () => { setPendingAction('EMPLOYEE'); setStatus(''); },
        },
        {
          label: 'Pending HR',
          value: summary.pendingHrAction,
          icon: <ClipboardCheck className="h-4 w-4 text-amber-600" />,
          onClick: () => { setPendingAction('HR'); setStatus(''); },
        },
        {
          label: 'Completed',
          value: summary.completed,
          icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
          onClick: () => { setStatus('COMPLETED'); setPendingAction(''); },
        },
      ]
    : [];

  const attentionList = useMemo(
    () =>
      (summary?.records || [])
        .filter((r) => r.status !== 'COMPLETED' && r.pendingTasksCount > 0)
        .slice(0, 5),
    [summary]
  );

  const upcomingList = useMemo(
    () =>
      [...(summary?.records || [])]
        .filter((r) => r.status !== 'COMPLETED')
        .sort((a, b) => a.joiningDate.localeCompare(b.joiningDate))
        .slice(0, 5),
    [summary]
  );

  const openProfile = (onboardingId: string) => {
    navigate(`/dashboard/hr/onboarding/employees/${onboardingId}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">
            Onboarding Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor new hire progress, pending actions, and upcoming joining dates.
          </p>
        </div>
        {(status || pendingAction || departmentId || stageId || search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setDepartmentId('');
              setStageId('');
              setStatus('');
              setPendingAction('');
            }}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 self-start sm:self-auto"
          >
            Clear all filters
          </button>
        )}
      </div>

      {/* 5 Clean KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={kpi.onClick}
            className="bg-white p-4 rounded-xl border border-slate-200/90 hover:border-indigo-300 text-left transition flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
              <span className="p-1.5 rounded-lg bg-slate-50">{kpi.icon}</span>
            </div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums">{kpi.value}</div>
          </button>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee, ID, or email..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white">
            <option value="">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={stageId} onChange={(e) => setStageId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white">
            <option value="">All Stages</option>
            {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white">
            <option value="">All Statuses</option>
            <option value="NOT_STARTED">Not Started</option>
            <option value="PENDING_EMPLOYEE">Pending Employee</option>
            <option value="PENDING_HR">Pending HR</option>
            <option value="PENDING_MANAGER">Pending Manager</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="ON_HOLD">On Hold</option>
          </select>
          <select value={pendingAction} onChange={(e) => setPendingAction(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white">
            <option value="">All Owners</option>
            <option value="EMPLOYEE">Pending Employee</option>
            <option value="HR">Pending HR</option>
            <option value="MANAGER">Pending Manager</option>
          </select>
          <select value={`${sortBy}:${sortDir}`} onChange={(e) => { const [sb, sd] = e.target.value.split(':'); setSortBy(sb); setSortDir(sd as 'asc' | 'desc'); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white">
            <option value="joiningDate:asc">Joining Date (Asc)</option>
            <option value="joiningDate:desc">Joining Date (Desc)</option>
            <option value="completionPercentage:desc">Progress (High-Low)</option>
            <option value="fullName:asc">Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Main Employee Onboarding Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
        <ScrollableTableWrapper>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-4 py-3">Employee ID</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Current Stage</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Pending Action</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-xs text-slate-500">Loading onboarding records...</td>
                </tr>
              ) : !summary || summary.records.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-12 text-center">
                    <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-medium text-slate-700">No onboarding records match your filters</div>
                  </td>
                </tr>
              ) : (
                summary.records.map((row) => (
                  <tr
                    key={row.onboardingId}
                    onClick={() => openProfile(row.onboardingId)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center text-xs font-semibold shrink-0">
                          {getInitials(row.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                            {row.fullName}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{row.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-mono text-slate-700">
                      {row.employeeId || <span className="text-slate-400 font-sans">Pending</span>}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-800">{row.designation}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{row.departmentName || 'Unassigned'}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 whitespace-nowrap">{row.joiningDate}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{row.currentStageName}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2 min-w-[96px]">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${row.completionPercentage}%` }} />
                        </div>
                        <span className="text-xs font-medium text-slate-700 tabular-nums">{row.completionPercentage}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium leading-none">
                        {row.responsiblePerson}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-medium leading-none ${getStatusBadgeClass(row.status)}`}>
                        {formatStatusLabel(row.status)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 group-hover:text-indigo-700">
                        View Profile <ArrowRight className="h-3 w-3" />
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollableTableWrapper>
      </div>

      {/* Actionable Bottom Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-slate-900">Employees Requiring Attention</h2>
          </div>
          {attentionList.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">No pending actions right now.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {attentionList.map((r) => (
                <button
                  key={r.onboardingId}
                  type="button"
                  onClick={() => openProfile(r.onboardingId)}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-2 transition"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-900">{r.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      {r.pendingTasksCount} pending · Owner: {r.responsiblePerson}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-indigo-600">Open</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Joining Dates</h2>
          </div>
          {upcomingList.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">No upcoming joiners.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingList.map((r) => (
                <button
                  key={r.onboardingId}
                  type="button"
                  onClick={() => openProfile(r.onboardingId)}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 rounded-lg px-2 transition"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-900">{r.fullName}</div>
                    <div className="text-[11px] text-slate-500">{r.designation}</div>
                  </div>
                  <span className="text-xs font-medium text-slate-700">{r.joiningDate}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
