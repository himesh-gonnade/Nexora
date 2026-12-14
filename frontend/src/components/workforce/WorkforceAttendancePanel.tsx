import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Download, Settings } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type { AttendanceStatus, WfAttendancePolicy, WfAttendanceRecord, WfAttendanceSummary } from '../../types/workforce';
import { formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforceAttendancePanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const defaultTo = now.toISOString().slice(0, 10);

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [records, setRecords] = useState<WfAttendanceRecord[]>([]);
  const [summary, setSummary] = useState<WfAttendanceSummary | null>(null);
  const [policy, setPolicy] = useState<WfAttendancePolicy | null>(null);
  const [showPolicy, setShowPolicy] = useState(false);

  const canManage = hasPerm('workforce.attendance.manage');

  const load = useCallback(async () => {
    try {
      const [recs, sum, pol] = await Promise.all([
        workforceApi.listAttendance(from, to),
        workforceApi.summarizeAttendance(from, to),
        workforceApi.getPolicy(),
      ]);
      setRecords(recs);
      setSummary(sum);
      setPolicy(pol);
    } catch {
      onNotify('error', 'Failed to load attendance data');
    }
  }, [from, to, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policy) return;
    try {
      await workforceApi.updatePolicy(policy);
      setShowPolicy(false);
      onNotify('success', 'Attendance policy updated');
      await load();
    } catch {
      onNotify('error', 'Failed to update policy');
    }
  };

  const handleCorrect = async (r: WfAttendanceRecord) => {
    const nextStatus = (window.prompt('New status (PRESENT, HALF_DAY, ABSENT, LEAVE, HOLIDAY):', r.status) || '').toUpperCase() as AttendanceStatus;
    if (!nextStatus) return;
    const mins = Number(window.prompt('Approved minutes:', String(r.approvedMinutes)) ?? r.approvedMinutes);
    const reason = window.prompt('Reason for manual correction:') || '';
    if (!reason.trim()) return;
    try {
      await workforceApi.correctAttendance(r.id, nextStatus, mins, reason.trim());
      onNotify('success', 'Attendance corrected with audit history');
      await load();
    } catch {
      onNotify('error', 'Failed to correct attendance');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-indigo-600" /> Attendance Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Automatically calculated from approved daily work reports — no check-in/out required.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
          <button
            type="button"
            onClick={() => void workforceApi.exportAttendanceCsv(from, to).then((b) => triggerBlobDownload(b, `attendance_${from}_${to}.csv`))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-medium hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          {canManage && (
            <button type="button" onClick={() => setShowPolicy((v) => !v)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium">
              <Settings className="h-3.5 w-3.5" /> Policy
            </button>
          )}
        </div>
      </div>

      {showPolicy && policy && (
        <form onSubmit={(e) => void handleSavePolicy(e)} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Full Day Hours</span>
            <input type="number" step="0.5" value={policy.fullDayHours} onChange={(e) => setPolicy({ ...policy, fullDayHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Half Day Hours</span>
            <input type="number" step="0.5" value={policy.halfDayHours} onChange={(e) => setPolicy({ ...policy, halfDayHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Weekly Off Days</span>
            <input value={policy.weeklyOffDays} onChange={(e) => setPolicy({ ...policy, weeklyOffDays: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
          </label>
          <div className="flex items-end">
            <button type="submit" className="w-full px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Save Policy</button>
          </div>
        </form>
      )}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { label: 'Present', value: summary.presentDays, cls: 'text-emerald-700' },
            { label: 'Half Days', value: summary.halfDays, cls: 'text-amber-700' },
            { label: 'Pending Verify', value: summary.pendingVerificationDays, cls: 'text-blue-700' },
            { label: 'Leave', value: summary.leaveDays, cls: 'text-indigo-700' },
            { label: 'Approved Hours', value: `${summary.totalApprovedHours}h`, cls: 'text-slate-900' },
            { label: 'Payable Days', value: summary.totalPayableDays, cls: 'text-indigo-700' },
          ].map((k) => (
            <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-medium text-slate-500 uppercase">{k.label}</div>
              <div className={`text-xl font-semibold mt-1 tabular-nums ${k.cls}`}>{k.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Employee</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Approved Hours</th>
              <th className="px-4 py-2.5">Payable Day</th>
              <th className="px-4 py-2.5">Source</th>
              {canManage && <th className="px-4 py-2.5 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No attendance records for this date range.</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-mono">{r.attendanceDate}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{r.employeeName}</td>
                  <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>{formatStatusLabel(r.status)}</span></td>
                  <td className="px-4 py-2.5">{(r.approvedMinutes / 60).toFixed(2)}h</td>
                  <td className="px-4 py-2.5">{r.payableDayFraction}</td>
                  <td className="px-4 py-2.5 text-slate-500">{formatStatusLabel(r.source)}</td>
                  {canManage && (
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => void handleCorrect(r)} className="text-indigo-600 hover:underline font-medium">Correct</button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
