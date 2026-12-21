import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck2, Download, Settings, CalendarPlus, History, Trash2, Filter, X, ArrowUpDown, Search } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import { ScrollableTableWrapper } from '../common/ScrollableTableWrapper';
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
  const navigate = useNavigate();
  const now = new Date();
  const defaultFrom = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const defaultTo = now.toISOString().slice(0, 10);

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [specificDate, setSpecificDate] = useState('');
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<AttendanceStatus[]>([]);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('');
  const [minHours, setMinHours] = useState('');
  const [maxHours, setMaxHours] = useState('');
  const [payableFilter, setPayableFilter] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'employee' | 'hours' | 'status' | 'payable' | 'source'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [records, setRecords] = useState<WfAttendanceRecord[]>([]);
  const [summary, setSummary] = useState<WfAttendanceSummary | null>(null);
  const [policy, setPolicy] = useState<WfAttendancePolicy | null>(null);
  const [holidays, setHolidays] = useState<WfHoliday[]>([]);
  const [leaves, setLeaves] = useState<WfLeave[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);

  const [activeConfigTab, setActiveConfigTab] = useState<'none' | 'policy' | 'holidays' | 'leaves'>('none');
  const [hDate, setHDate] = useState('');
  const [hName, setHName] = useState('');
  const [hOptional, setHOptional] = useState(false);
  const [savingHoliday, setSavingHoliday] = useState(false);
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
      const [paged, sum, pol, hols, lvs, emps] = await Promise.all([
        workforceApi.searchAttendance({
          from: specificDate ? undefined : from,
          to: specificDate ? undefined : to,
          date: specificDate || undefined,
          membershipIds: selectedEmpIds.length > 0 ? selectedEmpIds : undefined,
          statuses: selectedStatuses.length > 0 ? selectedStatuses : undefined,
          source: sourceFilter || undefined,
          minHours: minHours || undefined,
          maxHours: maxHours || undefined,
          payableDay: payableFilter || undefined,
          sortBy,
          sortDir,
          page,
          size: 20,
        }),
        workforceApi.summarizeAttendance(specificDate || from, specificDate || to, selectedEmpIds.length === 1 ? selectedEmpIds[0] : undefined),
        workforceApi.getPolicy(),
        workforceApi.listHolidays().catch(() => []),
        workforceApi.listLeaves().catch(() => []),
        workforceApi.listEmployees().catch(() => []),
      ]);
      setRecords(paged.content);
      setTotalElements(paged.totalElements);
      setTotalPages(paged.totalPages);
      setSummary(sum);
      setPolicy(pol);
      setHolidays(hols);
      setLeaves(lvs);
      setEmployees(emps);
    } catch {
      onNotify('error', 'Failed to load attendance data');
    }
  }, [from, to, specificDate, selectedEmpIds, selectedStatuses, sourceFilter, minHours, maxHours, payableFilter, sortBy, sortDir, page, onNotify]);

  const filteredEmployeeOptions = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) => e.fullName.toLowerCase().includes(q) || (e.employeeId || '').toLowerCase().includes(q));
  }, [employees, empSearch]);

  const hasActiveFilters = Boolean(
    specificDate || selectedEmpIds.length > 0 || selectedStatuses.length > 0 || sourceFilter || minHours || maxHours || payableFilter
  );

  const clearAllFilters = () => {
    setSpecificDate('');
    setSelectedEmpIds([]);
    setEmpSearch('');
    setSelectedStatuses([]);
    setSourceFilter('');
    setMinHours('');
    setMaxHours('');
    setPayableFilter('');
    setPage(0);
  };

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
    setPage(0);
  };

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

  const extractErrorMessage = (err: unknown, fallback: string): string => {
    const resp = (err as { response?: { data?: { message?: string; errors?: Record<string, string> } } })?.response?.data;
    if (resp?.errors && typeof resp.errors === 'object') {
      const firstErr = Object.values(resp.errors).find(Boolean);
      if (firstErr) return firstErr;
    }
    return resp?.message || fallback;
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = hName.trim();
    if (!hDate) {
      onNotify('error', 'Please select a holiday date');
      return;
    }
    if (!cleanName) {
      onNotify('error', 'Please enter a holiday name');
      return;
    }
    if (cleanName.length > 150) {
      onNotify('error', 'Holiday name must be 150 characters or less');
      return;
    }
    setSavingHoliday(true);
    try {
      const saved = await workforceApi.saveHoliday({ holidayDate: hDate, name: cleanName, optional: hOptional });
      setHolidays((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id && item.holidayDate !== saved.holidayDate);
        return [...filtered, saved].sort((a, b) => a.holidayDate.localeCompare(b.holidayDate));
      });
      setHDate('');
      setHName('');
      setHOptional(false);
      onNotify('success', `Holiday "${saved.name}" saved for ${saved.holidayDate}`);
      void load();
    } catch (err: unknown) {
      onNotify('error', extractErrorMessage(err, 'Failed to save holiday'));
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (holiday: WfHoliday) => {
    try {
      await workforceApi.deleteHoliday(holiday.id);
      setHolidays((prev) => prev.filter((h) => h.id !== holiday.id));
      onNotify('success', `Holiday "${holiday.name}" removed`);
      void load();
    } catch (err: unknown) {
      onNotify('error', extractErrorMessage(err, 'Failed to delete holiday'));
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
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr/workforce/holidays')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 font-medium transition"
          >
            <CalendarPlus className="h-3.5 w-3.5" /> Holidays ({holidays.length})
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr/workforce/leaves')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 font-medium transition"
          >
            Leaves ({leaves.length})
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setActiveConfigTab((v) => (v === 'policy' ? 'none' : 'policy'))}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-medium ${activeConfigTab === 'policy' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-white'}`}
            >
              <Settings className="h-3.5 w-3.5" /> Policy
            </button>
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
          <form onSubmit={(e) => void handleAddHoliday(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
            <input required type="date" value={hDate} onChange={(e) => setHDate(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <input required maxLength={150} value={hName} onChange={(e) => setHName(e.target.value)} placeholder="Holiday name (e.g. Republic Day)" className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <label className="inline-flex items-center gap-2 text-slate-700 px-2 py-1.5">
              <input type="checkbox" checked={hOptional} onChange={(e) => setHOptional(e.target.checked)} />
              <span>Optional holiday</span>
            </label>
            <button type="submit" disabled={savingHoliday} className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50">
              {savingHoliday ? 'Saving...' : 'Add Holiday'}
            </button>
          </form>
          {holidays.length === 0 ? (
            <div className="text-slate-500 py-2">No holidays configured yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {holidays.map((h) => (
                <div key={h.id} className="py-2 flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <strong className="font-mono">{h.holidayDate}</strong> · {h.name}
                    {h.optional && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">Optional</span>}
                  </span>
                  <button type="button" onClick={() => void handleDeleteHoliday(h)} className="text-rose-600 hover:text-rose-800" title="Delete holiday">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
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

      {/* Interactive Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Filter className="h-3.5 w-3.5 text-brand-600" />
            <span>Interactive Filters</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">
              {totalElements} record{totalElements === 1 ? '' : 's'}
            </span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100"
            >
              <X className="h-3 w-3" /> Clear Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Employee searchable multi-select */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setEmpDropdownOpen((v) => !v)}
              className="w-full text-left rounded-lg border border-slate-300 px-3 py-2 bg-white flex items-center justify-between"
            >
              <span className="truncate">
                {selectedEmpIds.length === 0
                  ? 'All Employees'
                  : `${selectedEmpIds.length} Employee${selectedEmpIds.length > 1 ? 's' : ''} selected`}
              </span>
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>
            {empDropdownOpen && (
              <div className="absolute z-30 mt-1 w-64 bg-white rounded-xl border border-slate-200 shadow-lg p-2 space-y-2">
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search employee..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {filteredEmployeeOptions.map((emp) => {
                    const checked = selectedEmpIds.includes(emp.membershipId);
                    return (
                      <label key={emp.membershipId} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setPage(0);
                            setSelectedEmpIds((prev) =>
                              e.target.checked ? [...prev, emp.membershipId] : prev.filter((id) => id !== emp.membershipId)
                            );
                          }}
                        />
                        <span className="truncate">{emp.fullName}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-100">
                  <button type="button" onClick={() => { setSelectedEmpIds([]); setPage(0); }} className="text-[11px] text-slate-500 hover:underline">
                    Reset
                  </button>
                  <button type="button" onClick={() => setEmpDropdownOpen(false)} className="text-[11px] font-semibold text-brand-600">
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Specific Date */}
          <div>
            <input
              type="date"
              value={specificDate}
              onChange={(e) => { setSpecificDate(e.target.value); setPage(0); }}
              title="Filter by specific date"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>

          {/* Source Filter */}
          <select
            value={sourceFilter}
            onChange={(e) => { setSourceFilter(e.target.value); setPage(0); }}
            className="rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
          >
            <option value="">All Sources</option>
            <option value="AUTO_WORK_REPORT">Auto Work Report</option>
            <option value="LEAVE">Leave</option>
            <option value="HOLIDAY">Holiday</option>
            <option value="WEEKLY_OFF">Weekly Off</option>
            <option value="MANUAL_CORRECTION">Manual Correction</option>
          </select>

          {/* Payable Day Equivalent */}
          <select
            value={payableFilter}
            onChange={(e) => { setPayableFilter(e.target.value); setPage(0); }}
            className="rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
          >
            <option value="">Any Payable Day</option>
            <option value="1">1.0 Day (Full)</option>
            <option value="0.5">0.5 Day (Half)</option>
            <option value="0">0.0 Day (Absent)</option>
          </select>

          {/* Min / Max Working Hours */}
          <input
            type="number"
            step="0.5"
            min="0"
            value={minHours}
            onChange={(e) => { setMinHours(e.target.value); setPage(0); }}
            placeholder="Min Hours (e.g. 4)"
            className="rounded-lg border border-slate-300 px-2.5 py-2"
          />
          <input
            type="number"
            step="0.5"
            min="0"
            value={maxHours}
            onChange={(e) => { setMaxHours(e.target.value); setPage(0); }}
            placeholder="Max Hours (e.g. 8)"
            className="rounded-lg border border-slate-300 px-2.5 py-2"
          />
        </div>

        {/* Status Quick Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">Attendance Status:</span>
          {(
            [
              { code: 'PRESENT', label: 'Full Day' },
              { code: 'HALF_DAY', label: 'Half Day' },
              { code: 'ABSENT', label: 'Absent' },
              { code: 'LEAVE', label: 'Leave' },
              { code: 'HOLIDAY', label: 'Holiday' },
            ] as Array<{ code: AttendanceStatus; label: string }>
          ).map((st) => {
            const active = selectedStatuses.includes(st.code);
            return (
              <button
                key={st.code}
                type="button"
                onClick={() => {
                  setPage(0);
                  setSelectedStatuses((prev) =>
                    prev.includes(st.code) ? prev.filter((x) => x !== st.code) : [...prev, st.code]
                  );
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                  active
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </div>

      <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">
                <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 font-semibold hover:text-slate-800">
                  Date <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5">
                <button type="button" onClick={() => toggleSort('employee')} className="inline-flex items-center gap-1 font-semibold hover:text-slate-800">
                  Employee <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5">
                <button type="button" onClick={() => toggleSort('hours')} className="inline-flex items-center gap-1 font-semibold hover:text-slate-800">
                  Approved Working Hours <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5 relative">
                <button
                  type="button"
                  onClick={() => setStatusDropdownOpen((v) => !v)}
                  className="inline-flex items-center gap-1 font-semibold hover:text-slate-800"
                >
                  Attendance Status <Filter className="h-3 w-3" />
                </button>
                {statusDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-44 bg-white rounded-xl border border-slate-200 shadow-lg p-2 space-y-1 normal-case">
                    {(
                      [
                        { code: 'PRESENT', label: 'Full Day' },
                        { code: 'HALF_DAY', label: 'Half Day' },
                        { code: 'ABSENT', label: 'Absent' },
                      ] as Array<{ code: AttendanceStatus; label: string }>
                    ).map((opt) => (
                      <label key={opt.code} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-50 cursor-pointer text-slate-700">
                        <input
                          type="checkbox"
                          checked={selectedStatuses.includes(opt.code)}
                          onChange={(e) => {
                            setPage(0);
                            setSelectedStatuses((prev) =>
                              e.target.checked ? [...prev, opt.code] : prev.filter((x) => x !== opt.code)
                            );
                          }}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={() => setStatusDropdownOpen(false)}
                      className="w-full text-right text-[11px] font-semibold text-brand-600 pt-1"
                    >
                      Close
                    </button>
                  </div>
                )}
              </th>
              <th className="px-4 py-2.5">
                <button type="button" onClick={() => toggleSort('payable')} className="inline-flex items-center gap-1 font-semibold hover:text-slate-800">
                  Payable Day Equivalent <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-4 py-2.5">
                <button type="button" onClick={() => toggleSort('source')} className="inline-flex items-center gap-1 font-semibold hover:text-slate-800">
                  Source <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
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
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {page + 1} of {totalPages} ({totalElements} filtered records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 rounded border border-slate-300 disabled:opacity-50"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 rounded border border-slate-300 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </ScrollableTableWrapper>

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
