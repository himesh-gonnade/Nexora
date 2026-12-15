import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, Download, Settings, CalendarPlus, History, Trash2 } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type {
  AttendanceStatus,
  WfAttendanceCorrection,
  WfAttendancePolicy,
  WfAttendanceRecord,
  WfAttendanceSummary,
  WfEmployeeOption,
  WfHoliday,
  WfLeave,
} from '../../types/workforce';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from '../onboarding/onboardingUtils';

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
  const [holidays, setHolidays] = useState<WfHoliday[]>([]);
  const [leaves, setLeaves] = useState<WfLeave[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);

  const [activeConfigTab, setActiveConfigTab] = useState<'none' | 'policy' | 'holidays' | 'leaves'>('none');
  const [hDate, setHDate] = useState('');
  const [hName, setHName] = useState('');
  const [lEmp, setLEmp] = useState('');
  const [lStart, setLStart] = useState('');
  const [lEnd, setLEnd] = useState('');
  const [lType, setLType] = useState('PAID');
  const [lReason, setLReason] = useState('');

  const [correctModal, setCorrectModal] = useState<WfAttendanceRecord | null>(null);
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('PRESENT');
  const [corrHours, setCorrHours] = useState('8');
  const [corrMinutes, setCorrMinutes] = useState('0');
  const [corrReason, setCorrReason] = useState('');
  const [corrHistory, setCorrHistory] = useState<WfAttendanceCorrection[]>([]);

  const canManage = hasPerm('workforce.attendance.manage');

  const load = useCallback(async () => {
    try {
      const [recs, sum, pol, hols, lvs, emps] = await Promise.all([
        workforceApi.listAttendance(from, to),
        workforceApi.summarizeAttendance(from, to),
        workforceApi.getPolicy(),
        workforceApi.listHolidays().catch(() => []),
        workforceApi.listLeaves().catch(() => []),
        workforceApi.listEmployees().catch(() => []),
      ]);
      setRecords(recs);
      setSummary(sum);
      setPolicy(pol);
      setHolidays(hols);
      setLeaves(lvs);
      setEmployees(emps);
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
      setActiveConfigTab('none');
      onNotify('success', 'Attendance policy updated');
      await load();
    } catch {
      onNotify('error', 'Failed to update policy');
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hDate || !hName.trim()) return;
    try {
      await workforceApi.saveHoliday({ holidayDate: hDate, name: hName.trim() });
      setHDate('');
      setHName('');
      onNotify('success', 'Holiday saved');
      await load();
    } catch {
      onNotify('error', 'Failed to save holiday');
    }
  };

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lEmp || !lStart || !lEnd) return;
    try {
      await workforceApi.saveLeave({ membershipId: lEmp, startDate: lStart, endDate: lEnd, leaveType: lType, reason: lReason });
      setLStart('');
      setLEnd('');
      setLReason('');
      onNotify('success', 'Leave recorded & attendance updated');
      await load();
    } catch {
      onNotify('error', 'Failed to save leave');
    }
  };

  const openCorrectModal = async (r: WfAttendanceRecord) => {
    setCorrectModal(r);
    setCorrStatus(r.status);
    setCorrHours(String(Math.floor(r.approvedMinutes / 60)));
    setCorrMinutes(String(r.approvedMinutes % 60));
    setCorrReason('');
    const hist = await workforceApi.listAttendanceCorrections(r.id).catch(() => []);
    setCorrHistory(hist);
  };

  const handleCorrectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctModal) return;
    const h = Number(corrHours || 0);
    const m = Number(corrMinutes || 0);
    if (!Number.isInteger(h) || h < 0 || !Number.isInteger(m) || m < 0 || m > 59) {
      onNotify('error', 'Enter valid hours (>= 0) and minutes (0-59)');
      return;
    }
    if (!corrReason.trim()) {
      onNotify('error', 'Mandatory correction reason is required');
      return;
    }
    try {
      await workforceApi.correctAttendance(correctModal.id, corrStatus, h * 60 + m, corrReason.trim());
      onNotify('success', 'Attendance corrected with audit history');
      setCorrectModal(null);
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
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically calculated from approved daily work reports according to your configurable attendance policy.
          </p>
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
            <>
              <button
                type="button"
                onClick={() => setActiveConfigTab((v) => (v === 'policy' ? 'none' : 'policy'))}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-medium ${activeConfigTab === 'policy' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-white'}`}
              >
                <Settings className="h-3.5 w-3.5" /> Policy
              </button>
              <button
                type="button"
                onClick={() => setActiveConfigTab((v) => (v === 'holidays' ? 'none' : 'holidays'))}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-medium ${activeConfigTab === 'holidays' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-700'}`}
              >
                <CalendarPlus className="h-3.5 w-3.5" /> Holidays ({holidays.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveConfigTab((v) => (v === 'leaves' ? 'none' : 'leaves'))}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-medium ${activeConfigTab === 'leaves' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-700'}`}
              >
                Leaves ({leaves.length})
              </button>
            </>
          )}
        </div>
      </div>

      {activeConfigTab === 'policy' && policy && (
        <form onSubmit={(e) => void handleSavePolicy(e)} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="font-semibold text-sm text-slate-900">Configurable Attendance Rules</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Expected Daily Hours</span>
              <input type="number" step="0.5" value={policy.dailyWorkingHours} onChange={(e) => setPolicy({ ...policy, dailyWorkingHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Min Hours for Present</span>
              <input type="number" step="0.5" value={policy.fullDayHours} onChange={(e) => setPolicy({ ...policy, fullDayHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Min Hours for Half Day</span>
              <input type="number" step="0.5" value={policy.halfDayHours} onChange={(e) => setPolicy({ ...policy, halfDayHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Max Daily Report Hours</span>
              <input type="number" step="0.5" value={policy.maxDailyReportHours ?? 16} onChange={(e) => setPolicy({ ...policy, maxDailyReportHours: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Weekly Off Days</span>
              <input value={policy.weeklyOffDays} onChange={(e) => setPolicy({ ...policy, weeklyOffDays: e.target.value })} placeholder="SATURDAY,SUNDAY" className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Below Half-Day Policy</span>
              <select value={policy.belowThresholdPolicy || 'ABSENT'} onChange={(e) => setPolicy({ ...policy, belowThresholdPolicy: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                <option value="ABSENT">Mark Absent</option>
                <option value="REQUIRES_REVIEW">Requires Review</option>
                <option value="BELOW_THRESHOLD">Below Threshold</option>
              </select>
            </label>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Save Policy</button>
          </div>
        </form>
      )}

      {activeConfigTab === 'holidays' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <form onSubmit={(e) => void handleAddHoliday(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input required type="date" value={hDate} onChange={(e) => setHDate(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <input required value={hName} onChange={(e) => setHName(e.target.value)} placeholder="Holiday name (e.g. Republic Day)" className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-medium">Add Holiday</button>
          </form>
          <div className="divide-y divide-slate-100">
            {holidays.map((h) => (
              <div key={h.id} className="py-2 flex items-center justify-between">
                <span><strong className="font-mono">{h.holidayDate}</strong> · {h.name}</span>
                <button type="button" onClick={() => void workforceApi.deleteHoliday(h.id).then(load)} className="text-rose-600 hover:text-rose-800"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeConfigTab === 'leaves' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
          <form onSubmit={(e) => void handleAddLeave(e)} className="grid grid-cols-1 sm:grid-cols-6 gap-2">
            <select required value={lEmp} onChange={(e) => setLEmp(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
              <option value="">Select Employee *</option>
              {employees.map((e) => <option key={e.membershipId} value={e.membershipId}>{e.fullName}</option>)}
            </select>
            <input required type="date" value={lStart} onChange={(e) => setLStart(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <input required type="date" value={lEnd} onChange={(e) => setLEnd(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <select value={lType} onChange={(e) => setLType(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
              <option value="PAID">Paid Leave</option>
              <option value="UNPAID">Unpaid Leave</option>
              <option value="SICK">Sick Leave</option>
            </select>
            <button type="submit" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium">Approve Leave</button>
          </form>
          <div className="divide-y divide-slate-100">
            {leaves.slice(0, 8).map((l) => (
              <div key={l.id} className="py-2 flex items-center justify-between">
                <span><strong>{l.employeeName}</strong> · {l.startDate} to {l.endDate} ({l.leaveType})</span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(l.status)}`}>{l.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Present Days', value: summary.presentDays, cls: 'text-emerald-700' },
            { label: 'Half Days', value: summary.halfDays, cls: 'text-amber-700' },
            { label: 'Absent Days', value: summary.absentDays, cls: 'text-rose-700' },
            { label: 'Approved Leave', value: summary.leaveDays, cls: 'text-indigo-700' },
            { label: 'Pending Verify', value: summary.pendingVerificationDays, cls: 'text-blue-700' },
            { label: 'Approved Hours', value: formatDurationHM(Math.round((summary.totalApprovedHours || 0) * 60)), cls: 'text-slate-900' },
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
              <th className="px-4 py-2.5">Approved Working Hours</th>
              <th className="px-4 py-2.5">Attendance Status</th>
              <th className="px-4 py-2.5">Payable Day Equivalent</th>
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
                  <td className="px-4 py-2.5 font-medium">{formatDurationHM(r.approvedMinutes)}</td>
                  <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>{formatStatusLabel(r.status)}</span></td>
                  <td className="px-4 py-2.5">{r.payableDayFraction}</td>
                  <td className="px-4 py-2.5 text-slate-500">{formatStatusLabel(r.source)}</td>
                  {canManage && (
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => void openCorrectModal(r)} className="text-indigo-600 hover:underline font-medium">
                        Correct
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {correctModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleCorrectSubmit(e)} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-base font-semibold text-slate-900">Manual Attendance Correction</h3>
            <p className="text-slate-500">
              Employee: <strong>{correctModal.employeeName}</strong> · Date: <strong>{correctModal.attendanceDate}</strong>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Attendance Status</span>
                <select value={corrStatus} onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="PRESENT">Present</option>
                  <option value="HALF_DAY">Half Day</option>
                  <option value="ABSENT">Absent</option>
                  <option value="LEAVE">Leave</option>
                  <option value="HOLIDAY">Holiday</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Approved Hours</span>
                <input type="number" min={0} max={24} value={corrHours} onChange={(e) => setCorrHours(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Minutes (0-59)</span>
                <input type="number" min={0} max={59} value={corrMinutes} onChange={(e) => setCorrMinutes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Mandatory Reason *</span>
              <textarea required rows={2} value={corrReason} onChange={(e) => setCorrReason(e.target.value)} placeholder="Explain why attendance is being corrected..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            {corrHistory.length > 0 && (
              <div className="border-t border-slate-100 pt-3 space-y-1.5 max-h-36 overflow-y-auto">
                <div className="font-semibold text-slate-700 flex items-center gap-1"><History className="h-3.5 w-3.5" /> Correction Audit History</div>
                {corrHistory.map((h) => (
                  <div key={h.id} className="text-[11px] text-slate-500 border-b border-slate-100 pb-1">
                    {h.previousStatus} ({formatDurationHM(h.previousMinutes)}) → <strong>{h.newStatus}</strong> ({formatDurationHM(h.newMinutes)}) · {h.reason}
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCorrectModal(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">Save Correction</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
