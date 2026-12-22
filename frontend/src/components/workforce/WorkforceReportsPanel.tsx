import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, CheckCircle2, XCircle, RotateCcw, Search, FilterX, ChevronDown, ChevronRight } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type { WfEmployeeOption, WfProject, WfWorkReport, WorkEntryStatus } from '../../types/workforce';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforceReportsPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [reports, setReports] = useState<WfWorkReport[]>([]);
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [projects, setProjects] = useState<WfProject[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [durationFilter, setDurationFilter] = useState<'' | 'FULL_DAY' | 'HALF_DAY'>('');
  const [dayPreset, setDayPreset] = useState<'' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM'>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);

  const [reviewModal, setReviewModal] = useState<{ entryId: string; mode: 'REJECTED' | 'CORRECTION_REQUESTED' } | null>(null);
  const [reviewReason, setReviewReason] = useState('');

  const [amendModal, setAmendModal] = useState<WfWorkReport | null>(null);
  const [amendHours, setAmendHours] = useState('0');
  const [amendMinutes, setAmendMinutes] = useState('0');
  const [amendReason, setAmendReason] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleExpand = (reportId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(reportId)) {
        next.delete(reportId);
      } else {
        next.add(reportId);
      }
      return next;
    });
  };

  const canReview = hasPerm('workforce.reports.review');

  useEffect(() => {
    Promise.all([
      workforceApi.listEmployees().catch(() => [] as WfEmployeeOption[]),
      workforceApi.listProjects().catch(() => [] as WfProject[]),
    ]).then(([emps, projs]) => {
      setEmployees(emps);
      setProjects(projs);
    });
  }, []);

  const applyDayPreset = (preset: '' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'CUSTOM') => {
    setDayPreset(preset);
    const now = new Date();
    const toIso = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    if (preset === '') {
      setFromDate('');
      setToDate('');
    } else if (preset === 'TODAY') {
      const iso = toIso(now);
      setFromDate(iso);
      setToDate(iso);
    } else if (preset === 'YESTERDAY') {
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      const iso = toIso(y);
      setFromDate(iso);
      setToDate(iso);
    } else if (preset === 'THIS_WEEK') {
      const start = new Date(now);
      const day = start.getDay();
      const diff = day === 0 ? 6 : day - 1;
      start.setDate(now.getDate() - diff);
      setFromDate(toIso(start));
      setToDate(toIso(now));
    } else if (preset === 'THIS_MONTH') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(toIso(start));
      setToDate(toIso(now));
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await workforceApi.listReports({
        from: fromDate || undefined,
        to: toDate || undefined,
        membershipId: employeeFilter || undefined,
        projectId: projectFilter || undefined,
        status: statusFilter || undefined,
        durationType: durationFilter || undefined,
      });
      setReports(list);
    } catch {
      onNotify('error', 'Failed to load daily work reports');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, employeeFilter, projectFilter, statusFilter, durationFilter, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const clearFilters = () => {
    setStatusFilter('');
    setEmployeeFilter('');
    setEmployeeSearch('');
    setProjectFilter('');
    setDurationFilter('');
    setDayPreset('');
    setFromDate('');
    setToDate('');
  };

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        (e.employeeId || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q)
    );
  }, [employees, employeeSearch]);

  const hasActiveFilters = Boolean(
    statusFilter || employeeFilter || projectFilter || durationFilter || fromDate || toDate
  );

  const handleReview = async (entryId: string, status: WorkEntryStatus, feedback?: string, markTaskCompleted = false) => {
    try {
      await workforceApi.reviewEntry(entryId, status, feedback, markTaskCompleted);
      onNotify('success', `Entry ${formatStatusLabel(status)} — attendance recalculated`);
      setReviewModal(null);
      setReviewReason('');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to review work entry');
    }
  };

  const handleAmendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendModal) return;
    const h = Number(amendHours || 0);
    const m = Number(amendMinutes || 0);
    if (!Number.isInteger(h) || h < 0 || !Number.isInteger(m) || m < 0 || m > 59) {
      onNotify('error', 'Enter valid hours (>= 0) and minutes (0-59)');
      return;
    }
    if (!amendReason.trim()) {
      onNotify('error', 'Amendment reason is required');
      return;
    }
    try {
      await workforceApi.amendReport(amendModal.id, h * 60 + m, amendReason.trim());
      onNotify('success', 'Report amended and attendance recalculated');
      setAmendModal(null);
      setAmendReason('');
      await load();
    } catch {
      onNotify('error', 'Failed to amend report');
    }
  };

  const filtered = reports;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-indigo-600" /> Daily Work Report Review
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Only approved work reports contribute to attendance and hourly payroll calculations.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>
            Showing <strong>{filtered.length}</strong> report{filtered.length === 1 ? '' : 's'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
            >
              <FilterX className="h-3.5 w-3.5" /> Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Searchable Employee Filter */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-600">Employee</label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Search employee..."
                className="w-full rounded-lg border border-slate-200 pl-8 pr-2.5 py-1.5 mb-1"
              />
            </div>
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
            >
              <option value="">All Employees</option>
              {filteredEmployees.map((e) => (
                <option key={e.membershipId} value={e.membershipId}>
                  {e.fullName} {e.employeeId ? `(${e.employeeId})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Project Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Project</label>
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Reporting Day Preset + Date Range */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-slate-600">Reporting Day</label>
            <select
              value={dayPreset}
              onChange={(e) => applyDayPreset(e.target.value as typeof dayPreset)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
            >
              <option value="">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="YESTERDAY">Yesterday</option>
              <option value="THIS_WEEK">This Week</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="CUSTOM">Custom Date Range</option>
            </select>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                aria-label="From Date"
                value={fromDate}
                onChange={(e) => {
                  setDayPreset('CUSTOM');
                  setFromDate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 px-2 py-1"
                title="From Date"
              />
              <input
                type="date"
                aria-label="To Date"
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => {
                  setDayPreset('CUSTOM');
                  setToDate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 px-2 py-1"
                title="To Date"
              />
            </div>
          </div>

          {/* Work Duration Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Work Duration</label>
            <select
              value={durationFilter}
              onChange={(e) => setDurationFilter(e.target.value as '' | 'FULL_DAY' | 'HALF_DAY')}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
            >
              <option value="">All Durations</option>
              <option value="FULL_DAY">Full Day</option>
              <option value="HALF_DAY">Half Day</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
            >
              <option value="">All Statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="CORRECTION_REQUESTED">Correction Requested</option>
              <option value="REJECTED">Rejected</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading work reports...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">No daily work reports found.</div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((rep) => {
            const isExpanded = expandedIds.has(rep.id);
            return (
              <div key={rep.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden transition-shadow hover:shadow-sm">
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpand(rep.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpand(rep.id);
                    }
                  }}
                  className="px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 cursor-pointer select-none flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-slate-500 shrink-0" aria-hidden="true">
                      {isExpanded ? <ChevronDown className="h-4 w-4 text-indigo-600" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                      <span className="text-sm font-semibold text-slate-900 truncate">{rep.employeeName}</span>
                      <span className="text-slate-300 hidden sm:inline">|</span>
                      <span className="text-slate-600">
                        Submitted Date: <strong className="text-slate-800">{rep.workDate}</strong>
                      </span>
                      <span className="text-slate-300 hidden sm:inline">|</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200/70 text-slate-700">
                        Total Working Time: <strong className="text-slate-900">{formatDurationHM(rep.totalMinutes)}</strong>
                      </span>
                      <span className="text-slate-300 hidden sm:inline">|</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700">
                        Approved: <strong className="text-emerald-800">{formatDurationHM(rep.approvedMinutes)}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                    <span className="text-[11px] text-slate-400">
                      {rep.entries.length} {rep.entries.length === 1 ? 'entry' : 'entries'}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(rep.status)}`}>
                      {formatStatusLabel(rep.status)}
                    </span>
                    {canReview && rep.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAmendModal(rep);
                          setAmendHours(String(Math.floor(rep.approvedMinutes / 60)));
                          setAmendMinutes(String(rep.approvedMinutes % 60));
                          setAmendReason('');
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium"
                      >
                        Amend
                      </button>
                    )}
                  </div>
                </div>
                {isExpanded && (
                  <div className="divide-y divide-slate-100 border-t border-slate-200">
                    {rep.entries.map((e) => (
                      <div key={e.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-medium text-slate-900">
                            {e.projectName ? e.projectName : formatStatusLabel(e.activityType)}
                            {e.taskTitle ? ` · ${e.taskTitle}` : ''}
                            <span className="text-indigo-600 ml-2 font-semibold">{formatDurationHM(e.durationMinutes)}</span>
                          </div>
                          <div className="text-slate-600">{e.description}</div>
                          {e.progressPercent != null && <div className="text-[11px] text-indigo-700">Reported Progress: {e.progressPercent}%</div>}
                          {e.pendingWork && <div className="text-[11px] text-slate-500">Pending Work: {e.pendingWork}</div>}
                          {e.challenges && <div className="text-[11px] text-amber-700">Challenges: {e.challenges}</div>}
                          {e.feedback && <div className="text-rose-600 italic">Feedback: {e.feedback}</div>}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(e.status)}`}>
                            {formatStatusLabel(e.status)}
                          </span>
                          {canReview && rep.status !== 'FINALIZED' && e.status === 'PENDING' && (
                            <>
                              <button type="button" onClick={() => void handleReview(e.id, 'APPROVED', undefined, false)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                              {e.taskId && (
                                <button type="button" onClick={() => void handleReview(e.id, 'APPROVED', undefined, true)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Complete Task
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => { setReviewModal({ entryId: e.id, mode: 'CORRECTION_REQUESTED' }); setReviewReason(''); }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-white font-medium hover:bg-amber-600"
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> Request Correction
                              </button>
                              <button
                                type="button"
                                onClick={() => { setReviewModal({ entryId: e.id, mode: 'REJECTED' }); setReviewReason(''); }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reviewReason.trim()) return;
              void handleReview(reviewModal.entryId, reviewModal.mode, reviewReason.trim());
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <h3 className="text-base font-semibold text-slate-900">
              {reviewModal.mode === 'REJECTED' ? 'Reject Work Entry' : 'Request Correction'}
            </h3>
            <textarea
              required
              rows={3}
              value={reviewReason}
              onChange={(e) => setReviewReason(e.target.value)}
              placeholder="Enter reason / feedback for employee..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">Confirm</button>
            </div>
          </form>
        </div>
      )}

      {amendModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleAmendSubmit(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-base font-semibold text-slate-900">Amend Approved Working Time</h3>
            <p className="text-slate-500">
              Employee: <strong>{amendModal.employeeName}</strong> ({amendModal.workDate})
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Hours</span>
                <input type="number" min={0} max={24} value={amendHours} onChange={(e) => setAmendHours(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Minutes (0-59)</span>
                <input type="number" min={0} max={59} value={amendMinutes} onChange={(e) => setAmendMinutes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </label>
            </div>
            <textarea
              required
              rows={2}
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              placeholder="Mandatory reason for amendment..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAmendModal(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">Save Amendment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
