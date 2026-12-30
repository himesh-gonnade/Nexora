import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { platformApi } from '../api/platformApi';
import { workforceApi } from '../api/workforceApi';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { HrWorkspaceShell } from '../components/HrWorkspaceShell';
import { useAuth } from '../context/AuthContext';
import type { Department } from '../types/platform';
import type { WfHoliday } from '../types/workforce';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const HolidayManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const canManage = perms.has('workforce.attendance.manage');

  const [holidays, setHolidays] = useState<WfHoliday[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Add / Edit Holiday Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hDate, setHDate] = useState('');
  const [hName, setHName] = useState('');
  const [hDesc, setHDesc] = useState('');
  const [hType, setHType] = useState('PUBLIC');
  const [hOptional, setHOptional] = useState(false);
  const [hDeptIds, setHDeptIds] = useState<string[]>([]);
  const [hRecurrence, setHRecurrence] = useState<'ONE_TIME' | 'EVERY_YEAR'>('ONE_TIME');
  const [hApplyFuture, setHApplyFuture] = useState(false);
  const [saving, setSaving] = useState(false);

  // Confirm Cancel / Delete
  const [confirmAction, setConfirmAction] = useState<{ mode: 'cancel' | 'delete'; holiday: WfHoliday } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hols, depts] = await Promise.all([
        workforceApi.listHolidays(selectedYear),
        platformApi.listDepartments().catch(() => [] as Department[]),
      ]);
      setHolidays(hols);
      setDepartments(depts);
    } catch {
      setToast({ type: 'error', text: 'Failed to load holidays' });
    } finally {
      setLoading(false);
    }
  }, [selectedYear]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const upcomingHolidays = useMemo(() => {
    return holidays
      .filter((h) => h.status !== 'CANCELLED' && h.holidayDate >= todayStr)
      .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate));
  }, [holidays, todayStr]);

  const nextHoliday = upcomingHolidays[0] || null;

  const filteredHolidays = useMemo(() => {
    const q = search.trim().toLowerCase();
    return holidays
      .filter((h) => {
        const d = new Date(`${h.holidayDate}T00:00:00`);
        if (d.getFullYear() !== selectedYear) return false;
        if (selectedMonth !== 'ALL' && d.getMonth() !== selectedMonth) return false;
        if (typeFilter !== 'ALL' && (h.holidayType || 'PUBLIC') !== typeFilter) return false;
        const isCancelled = h.status === 'CANCELLED';
        const isUpcoming = !isCancelled && h.holidayDate >= todayStr;
        const isPast = !isCancelled && h.holidayDate < todayStr;
        if (statusFilter === 'UPCOMING' && !isUpcoming) return false;
        if (statusFilter === 'PAST' && !isPast) return false;
        if (statusFilter === 'CANCELLED' && !isCancelled) return false;
        if (q && !h.name.toLowerCase().includes(q) && !(h.description || '').toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => a.holidayDate.localeCompare(b.holidayDate));
  }, [holidays, selectedYear, selectedMonth, typeFilter, statusFilter, search, todayStr]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<number, WfHoliday[]>();
    filteredHolidays.forEach((h) => {
      const m = new Date(`${h.holidayDate}T00:00:00`).getMonth();
      const arr = map.get(m) || [];
      arr.push(h);
      map.set(m, arr);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredHolidays]);

  const openCreateModal = () => {
    setEditingId(null);
    setHDate(`${selectedYear}-${String((selectedMonth === 'ALL' ? new Date().getMonth() : selectedMonth) + 1).padStart(2, '0')}-01`);
    setHName('');
    setHDesc('');
    setHType('PUBLIC');
    setHOptional(false);
    setHDeptIds([]);
    setHRecurrence('ONE_TIME');
    setHApplyFuture(false);
    setFormOpen(true);
  };

  const openEditModal = (h: WfHoliday) => {
    setEditingId(h.id);
    setHDate(h.holidayDate);
    setHName(h.name);
    setHDesc(h.description || '');
    setHType(h.holidayType || 'PUBLIC');
    setHOptional(h.optional);
    setHDeptIds(h.applicableDepartmentIds || []);
    setHRecurrence(h.recurrenceType === 'EVERY_YEAR' ? 'EVERY_YEAR' : 'ONE_TIME');
    setHApplyFuture(false);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hDate || !hName.trim()) return;
    setSaving(true);
    try {
      await workforceApi.saveHoliday({
        id: editingId || undefined,
        holidayDate: hDate,
        name: hName.trim(),
        description: hDesc.trim() || undefined,
        holidayType: hType,
        optional: hOptional || hType === 'OPTIONAL',
        status: 'ACTIVE',
        applicableDepartmentIds: hDeptIds.length > 0 ? hDeptIds : undefined,
        recurrenceType: hRecurrence,
        applyToFutureOccurrences: hApplyFuture,
      });
      setToast({ type: 'success', text: editingId ? 'Holiday updated' : 'Holiday added' });
      setFormOpen(false);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to save holiday' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction.mode === 'cancel') {
        await workforceApi.cancelHoliday(confirmAction.holiday.id);
        setToast({ type: 'success', text: `Holiday "${confirmAction.holiday.name}" cancelled` });
      } else {
        await workforceApi.deleteHoliday(confirmAction.holiday.id);
        setToast({ type: 'success', text: `Holiday "${confirmAction.holiday.name}" deleted` });
      }
      setConfirmAction(null);
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Operation failed' });
    } finally {
      setActionBusy(false);
    }
  };

  const deptNameMap = useMemo(() => {
    const m = new Map<string, string>();
    departments.forEach((d) => m.set(d.id, d.name));
    return m;
  }, [departments]);

  return (
    <HrWorkspaceShell
      title="Holiday Management"
      subtitle="Company holiday calendar, upcoming holidays, and attendance integration"
      activeTab="workforce.attendance"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=workforce.attendance')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Attendance Management
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 shadow-sm"
            >
              <CalendarPlus className="h-4 w-4" /> Add Holiday
            </button>
          )}
        </div>

        {/* Next Upcoming Holiday Spotlight & Upcoming Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-gradient-to-br from-indigo-600 to-brand-700 text-white rounded-2xl p-6 flex flex-col justify-between shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-100">
              <Sparkles className="h-4 w-4" /> Next Upcoming Holiday
            </div>
            {nextHoliday ? (
              <div className="mt-4 space-y-1.5">
                <div className="text-2xl font-bold">{nextHoliday.name}</div>
                <div className="text-sm text-indigo-100 font-medium">
                  {new Date(`${nextHoliday.holidayDate}T00:00:00`).toLocaleDateString(undefined, {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </div>
                {nextHoliday.description && (
                  <p className="text-xs text-indigo-100/90 pt-1">{nextHoliday.description}</p>
                )}
              </div>
            ) : (
              <div className="mt-4 text-sm text-indigo-100">No upcoming holidays scheduled.</div>
            )}
          </div>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Upcoming Holidays ({upcomingHolidays.length})</h2>
              <span className="text-xs text-slate-500">Automatically reflected in Attendance</span>
            </div>
            {upcomingHolidays.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No upcoming active holidays.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {upcomingHolidays.slice(0, 4).map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-indigo-100 bg-indigo-50/40 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-slate-900 truncate">{h.name}</div>
                      <div className="text-[11px] text-slate-600 font-mono">{h.holidayDate}</div>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-[10px] font-semibold text-indigo-700">
                      {h.holidayType || (h.optional ? 'OPTIONAL' : 'PUBLIC')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Navigation & Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              title="Previous Year"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold text-slate-900 px-2">{selectedYear}</span>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
              title="Next Year"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white ml-2"
            >
              <option value="ALL">All Months</option>
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx}>{m}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search holidays..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs w-48"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
            >
              <option value="ALL">All Types</option>
              <option value="PUBLIC">Public</option>
              <option value="COMPANY">Company</option>
              <option value="OPTIONAL">Optional</option>
              <option value="REGIONAL">Regional</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="PAST">Past</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Month-wise Chronological Holiday List */}
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            Loading holiday calendar...
          </div>
        ) : groupedByMonth.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-2">
            <Calendar className="h-8 w-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-700">No holidays found for {selectedYear}</div>
            <p className="text-xs text-slate-500">Try adjusting your filters or adding a new holiday.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedByMonth.map(([monthIdx, items]) => (
              <div key={monthIdx} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    {MONTH_NAMES[monthIdx]} {selectedYear}
                  </h3>
                  <span className="text-xs text-slate-500">{items.length} holiday{items.length > 1 ? 's' : ''}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((h) => {
                    const isCancelled = h.status === 'CANCELLED';
                    const isUpcoming = !isCancelled && h.holidayDate >= todayStr;
                    return (
                      <div
                        key={h.id}
                        className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isCancelled ? 'bg-slate-50/70 opacity-75' : isUpcoming ? 'bg-white' : 'bg-slate-50/30'
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <div className={`w-14 text-center rounded-xl border p-2 shrink-0 ${
                            isCancelled ? 'border-rose-200 bg-rose-50 text-rose-700' : isUpcoming ? 'border-indigo-200 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}>
                            <div className="text-[10px] font-bold uppercase">{MONTH_NAMES[monthIdx].slice(0, 3)}</div>
                            <div className="text-lg font-extrabold leading-tight">{h.holidayDate.slice(8, 10)}</div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`font-semibold text-sm ${isCancelled ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                                {h.name}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isCancelled
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : isUpcoming
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}>
                                {isCancelled ? 'Cancelled' : isUpcoming ? 'Upcoming' : 'Past'}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-medium">
                                {h.holidayType || (h.optional ? 'OPTIONAL' : 'PUBLIC')}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                h.recurrenceType === 'EVERY_YEAR'
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : 'bg-slate-100 text-slate-600'
                              }`}>
                                {h.recurrenceType === 'EVERY_YEAR' ? 'Every Year' : 'Only This Year'}
                              </span>
                              {h.override && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-medium">
                                  Year Override
                                </span>
                              )}
                            </div>
                            {h.description && <p className="text-xs text-slate-600">{h.description}</p>}
                            <div className="text-[11px] text-slate-500">
                              Scope:{' '}
                              {h.applicableDepartmentIds && h.applicableDepartmentIds.length > 0
                                ? h.applicableDepartmentIds.map((id) => deptNameMap.get(id) || id).join(', ')
                                : 'All Departments'}
                            </div>
                          </div>
                        </div>

                        {canManage && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(h)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </button>
                            {!isCancelled && (
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ mode: 'cancel', holiday: h })}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-medium text-amber-800 hover:bg-amber-100"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Cancel
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ mode: 'delete', holiday: h })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Holiday Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setFormOpen(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSave(e)}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{editingId ? 'Edit Holiday' : 'Add New Holiday'}</h3>
              <button type="button" onClick={() => setFormOpen(false)} className="text-xs text-slate-500">Close</button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Holiday Date *</label>
                  <input required type="date" value={hDate} onChange={(e) => setHDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Holiday Type</label>
                  <select value={hType} onChange={(e) => setHType(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                    <option value="PUBLIC">Public Holiday</option>
                    <option value="COMPANY">Company Holiday</option>
                    <option value="OPTIONAL">Optional Holiday</option>
                    <option value="REGIONAL">Regional Holiday</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Holiday Recurrence</label>
                <select
                  value={hRecurrence}
                  onChange={(e) => setHRecurrence(e.target.value as 'ONE_TIME' | 'EVERY_YEAR')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="ONE_TIME">Only This Year (One-Time)</option>
                  <option value="EVERY_YEAR">Every Year (Recurring Annually)</option>
                </select>
                {editingId && hRecurrence === 'EVERY_YEAR' && (
                  <label className="mt-1.5 inline-flex items-center gap-2 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={hApplyFuture}
                      onChange={(e) => setHApplyFuture(e.target.checked)}
                    />
                    Apply changes to all future non-overridden occurrences
                  </label>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Holiday Name *</label>
                <input required maxLength={150} value={hName} onChange={(e) => setHName(e.target.value)} placeholder="e.g. Independence Day" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea rows={2} value={hDesc} onChange={(e) => setHDesc(e.target.value)} placeholder="Optional details or observance notes..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              {departments.length > 0 && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Applicable Departments (leave unchecked for all)</label>
                  <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-lg p-2 grid grid-cols-2 gap-1.5">
                    {departments.map((d) => (
                      <label key={d.id} className="inline-flex items-center gap-1.5 text-slate-700">
                        <input
                          type="checkbox"
                          checked={hDeptIds.includes(d.id)}
                          onChange={(e) =>
                            setHDeptIds((prev) => (e.target.checked ? [...prev, d.id] : prev.filter((id) => id !== d.id)))
                          }
                        />
                        <span className="truncate">{d.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <label className="inline-flex items-center gap-2 text-slate-700 pt-1">
                <input type="checkbox" checked={hOptional} onChange={(e) => setHOptional(e.target.checked)} />
                <span>Mark as optional holiday</span>
              </label>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50">
                <CheckCircle2 className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Holiday'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(confirmAction)}
        title={confirmAction?.mode === 'cancel' ? 'Cancel Holiday' : 'Delete Holiday'}
        message={
          confirmAction?.mode === 'cancel'
            ? `Are you sure you want to cancel "${confirmAction.holiday.name}" on ${confirmAction.holiday.holidayDate}? Attendance records for this date will be recalculated.`
            : `Are you sure you want to permanently delete "${confirmAction?.holiday.name}" on ${confirmAction?.holiday.holidayDate}?`
        }
        confirmLabel={confirmAction?.mode === 'cancel' ? 'Confirm Cancel' : 'Delete Holiday'}
        busy={actionBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
      />
    </HrWorkspaceShell>
  );
};
