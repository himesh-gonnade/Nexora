import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  orientationTrainingApi,
  type AssignedEmployeeOption,
  type OrientationTrainingSessionItem,
  type TrainingSessionStatus,
  type TrainingSessionType,
} from '../../api/orientationTrainingApi';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import { ConfirmDeleteModal } from '../ConfirmDeleteModal';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const emptyForm = {
  title: '',
  sessionType: 'ORIENTATION' as TrainingSessionType,
  description: '',
  trainerName: '',
  sessionDate: '',
  startTime: '10:00',
  endTime: '11:00',
  meetingLocation: '',
  meetingLink: '',
  additionalInstructions: '',
  status: 'UPCOMING' as TrainingSessionStatus,
  membershipIds: [] as string[],
};

export const HrOrientationTrainingPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [sessions, setSessions] = useState<OrientationTrainingSessionItem[]>([]);
  const [employees, setEmployees] = useState<AssignedEmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [empSearch, setEmpSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | TrainingSessionStatus>('ALL');

  const canManage =
    hasPerm('onboarding.orientation.create') ||
    hasPerm('workforce.attendance.manage') ||
    hasPerm('workforce.projects.manage');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sessList, empList] = await Promise.all([
        orientationTrainingApi.listCompanySessions(),
        orientationTrainingApi.listAssignableEmployees().catch(() => []),
      ]);
      setSessions(sessList);
      setEmployees(empList);
    } catch {
      onNotify('error', 'Failed to load orientation & training sessions');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.employeeId || '').toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  const filteredSessions = useMemo(() => {
    if (statusFilter === 'ALL') return sessions;
    return sessions.filter((s) => s.status === statusFilter);
  }, [sessions, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      sessionDate: new Date().toISOString().slice(0, 10),
    });
    setEmpSearch('');
    setShowModal(true);
  };

  const openEdit = (s: OrientationTrainingSessionItem) => {
    setEditingId(s.id);
    setForm({
      title: s.title,
      sessionType: s.sessionType,
      description: s.description || '',
      trainerName: s.trainerName,
      sessionDate: s.sessionDate,
      startTime: s.startTime.slice(0, 5),
      endTime: s.endTime.slice(0, 5),
      meetingLocation: s.meetingLocation || '',
      meetingLink: s.meetingLink || '',
      additionalInstructions: s.additionalInstructions || '',
      status: s.status,
      membershipIds: s.assignedEmployees.map((e) => e.membershipId),
    });
    setEmpSearch('');
    setShowModal(true);
  };

  const toggleEmployee = (membershipId: string) => {
    setForm((prev) => ({
      ...prev,
      membershipIds: prev.membershipIds.includes(membershipId)
        ? prev.membershipIds.filter((id) => id !== membershipId)
        : [...prev.membershipIds, membershipId],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.trainerName.trim() || !form.sessionDate) {
      onNotify('error', 'Please fill in all required session fields');
      return;
    }
    if (form.endTime <= form.startTime) {
      onNotify('error', 'End time must be after start time');
      return;
    }
    if (form.membershipIds.length === 0) {
      onNotify('error', 'Please assign at least one employee to this session');
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      sessionType: form.sessionType,
      description: form.description.trim() || undefined,
      trainerName: form.trainerName.trim(),
      sessionDate: form.sessionDate,
      startTime: form.startTime,
      endTime: form.endTime,
      meetingLocation: form.meetingLocation.trim() || undefined,
      meetingLink: form.meetingLink.trim() || undefined,
      additionalInstructions: form.additionalInstructions.trim() || undefined,
      status: form.status,
      membershipIds: form.membershipIds,
    };
    try {
      if (editingId) {
        await orientationTrainingApi.updateSession(editingId, payload);
        onNotify('success', 'Session updated');
      } else {
        await orientationTrainingApi.createSession(payload);
        onNotify('success', 'Orientation / Training session scheduled');
      }
      setShowModal(false);
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to save session');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (s: OrientationTrainingSessionItem) => {
    try {
      await orientationTrainingApi.cancelSession(s.id);
      onNotify('success', `Session "${s.title}" cancelled`);
      await load();
    } catch {
      onNotify('error', 'Failed to cancel session');
    }
  };

  const [deletingSession, setDeletingSession] = useState<OrientationTrainingSessionItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const handleDelete = async (s: OrientationTrainingSessionItem) => {
    setDeletingBusy(true);
    try {
      await orientationTrainingApi.deleteSession(s.id);
      onNotify('success', `Session "${s.title}" deleted`);
      setDeletingSession(null);
      await load();
    } catch {
      onNotify('error', 'Failed to delete session');
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Orientation &amp; Training Sessions</h2>
            <p className="text-xs text-slate-500">
              Schedule orientation and training programs, assign employees, and manage session updates.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TrainingSessionStatus)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Schedule Session
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Loading sessions...
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          No orientation or training sessions scheduled yet.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSessions.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase">
                    {formatStatusLabel(s.sessionType)}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(s.status)}`}>
                    {formatStatusLabel(s.status)}
                  </span>
                </div>
                {s.description && <p className="text-slate-600">{s.description}</p>}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                  <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5 text-indigo-500" /> {s.sessionDate}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-indigo-500" /> {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)}</span>
                  <span>Trainer: <strong>{s.trainerName}</strong></span>
                  {s.meetingLocation && (
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-indigo-500" /> {s.meetingLocation}</span>
                  )}
                  {s.meetingLink && (
                    <a
                      href={/^https?:\/\//i.test(s.meetingLink) ? s.meetingLink : `https://${s.meetingLink}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                    >
                      Meeting Link <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                    <Users className="h-3.5 w-3.5" /> Assigned ({s.assignedEmployees.length}):
                  </span>
                  {s.assignedEmployees.map((emp) => (
                    <span key={emp.membershipId} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {emp.fullName}
                    </span>
                  ))}
                </div>
              </div>

              {canManage && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit / Reschedule
                  </button>
                  {s.status === 'UPCOMING' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void orientationTrainingApi
                            .updateSession(s.id, {
                              title: s.title,
                              sessionType: s.sessionType,
                              description: s.description,
                              trainerName: s.trainerName,
                              sessionDate: s.sessionDate,
                              startTime: s.startTime.slice(0, 5),
                              endTime: s.endTime.slice(0, 5),
                              meetingLocation: s.meetingLocation,
                              meetingLink: s.meetingLink,
                              additionalInstructions: s.additionalInstructions,
                              status: 'COMPLETED',
                              membershipIds: s.assignedEmployees.map((e) => e.membershipId),
                            })
                            .then(() => {
                              onNotify('success', 'Session marked as completed');
                              return load();
                            })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancel(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 font-semibold hover:bg-amber-100"
                      >
                        <Ban className="h-3.5 w-3.5" /> Cancel
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeletingSession(s)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Delete session"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSave(e)} className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit / Reschedule Session' : 'Schedule Orientation / Training Session'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-500 hover:text-slate-800">Close</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Session Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Company Culture Orientation / React Security Training"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Session Type *</label>
                <select
                  value={form.sessionType}
                  onChange={(e) => setForm({ ...form, sessionType: e.target.value as TrainingSessionType })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                >
                  <option value="ORIENTATION">Orientation</option>
                  <option value="TRAINING">Training</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Trainer / Instructor Name *</label>
                <input
                  required
                  value={form.trainerName}
                  onChange={(e) => setForm({ ...form, trainerName: e.target.value })}
                  placeholder="e.g. Priya Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Session Date *</label>
                <input
                  required
                  type="date"
                  value={form.sessionDate}
                  onChange={(e) => setForm({ ...form, sessionDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Time *</label>
                  <input
                    required
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">End Time *</label>
                  <input
                    required
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Meeting Location (Optional)</label>
                <input
                  value={form.meetingLocation}
                  onChange={(e) => setForm({ ...form, meetingLocation: e.target.value })}
                  placeholder="e.g. Conference Room B / Virtual"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Meeting Link (Optional)</label>
                <input
                  value={form.meetingLink}
                  onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                  placeholder="https://meet.google.com/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              {editingId && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as TrainingSessionStatus })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  >
                    <option value="UPCOMING">Upcoming</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Session agenda and topics covered..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Additional Instructions</label>
                <textarea
                  rows={2}
                  value={form.additionalInstructions}
                  onChange={(e) => setForm({ ...form, additionalInstructions: e.target.value })}
                  placeholder="Pre-reading, laptop setup, or attendance instructions..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            {/* Assign Employees */}
            <div className="border rounded-xl p-3.5 space-y-2.5 bg-slate-50/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  Assign Employees * ({form.membershipIds.length} selected)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, membershipIds: employees.map((e) => e.membershipId) })}
                    className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, membershipIds: [] })}
                    className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search employees by name, email, or ID..."
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5"
                />
              </div>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 bg-white rounded-lg border border-slate-200">
                {filteredEmployees.map((emp) => {
                  const checked = form.membershipIds.includes(emp.membershipId);
                  return (
                    <label key={emp.membershipId} className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-50">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEmployee(emp.membershipId)}
                        />
                        <span className="font-medium text-slate-800">{emp.fullName}</span>
                        <span className="text-slate-500">({emp.email})</span>
                      </span>
                      {emp.departmentName && <span className="text-[11px] text-slate-500">{emp.departmentName}</span>}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50">
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Schedule Session'}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deletingSession)}
        title="Delete Training Session"
        message={`Are you sure you want to delete the session "${deletingSession?.title}"?`}
        confirmLabel="Confirm Delete"
        busy={deletingBusy}
        onCancel={() => setDeletingSession(null)}
        onConfirm={() => {
          if (deletingSession) void handleDelete(deletingSession);
        }}
      />
    </div>
  );
};
