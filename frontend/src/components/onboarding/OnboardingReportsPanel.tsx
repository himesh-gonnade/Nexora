import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { Department, OnboardingReports } from '../../types/platform';
import { getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';
import { ScrollableTableWrapper } from '../common/ScrollableTableWrapper';

interface Props {
  departments: Department[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const OnboardingReportsPanel: React.FC<Props> = ({ departments, hasPerm, onNotify }) => {
  const [reports, setReports] = useState<OnboardingReports | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const load = useCallback(async () => {
    try {
      setReports(await platformApi.getOnboardingReports({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        departmentId: departmentId || undefined,
      }));
    } catch {
      onNotify('error', 'Failed to load onboarding reports');
    }
  }, [fromDate, toDate, departmentId, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = async () => {
    try {
      const blob = await platformApi.exportOnboardingReportCsv({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        departmentId: departmentId || undefined,
      });
      triggerBlobDownload(blob, 'onboarding_report.csv');
    } catch {
      onNotify('error', 'Failed to export report');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-end justify-between">
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">From Date</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">To Date</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Department</label>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              <option value="">All Departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>
        {hasPerm('onboarding.reports.export') && (
          <button onClick={() => void handleExport()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        )}
      </div>

      {reports && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500">Total Onboardings</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{reports.totalOnboardings}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500">Completed / Activated</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{reports.completedOnboardings} / {reports.activatedEmployees}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500">Avg. Completion Time</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{reports.averageCompletionDays} days</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500">IT Provisioned / Overdue Tasks</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{reports.itProvisionedCount} / <span className="text-rose-600">{reports.overdueTaskCount}</span></div>
            </div>
          </div>

          <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
            <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">Employee-Wise Onboarding Report</div>
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Designation & Dept</th>
                  <th className="px-4 py-2.5">Joining Date</th>
                  <th className="px-4 py-2.5">Progress</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Activation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.employeeReports.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{r.candidateName}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{r.positionTitle} · {r.departmentName || 'Unassigned'}</td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{r.startDate}</td>
                    <td className="px-4 py-2.5 text-xs">{r.progressPercent}% ({r.completedTaskCount}/{r.totalTaskCount})</td>
                    <td className="px-4 py-2.5 whitespace-nowrap"><span className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-medium leading-none ${getStatusBadgeClass(r.status)}`}>{r.status}</span></td>
                    <td className="px-4 py-2.5 whitespace-nowrap"><span className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-medium leading-none ${getStatusBadgeClass(r.activationStatus)}`}>{r.activationStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableWrapper>
        </>
      )}
    </div>
  );
};
