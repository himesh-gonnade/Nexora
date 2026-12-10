import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Plus, GraduationCap, Trash2 } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  AttendanceStatus,
  CompanyUser,
  OnboardingRecord,
  OrientationSession,
  OrientationSessionStatus,
  OrientationSessionType,
  OrientationTemplate,
  TrainingAssignment,
} from '../../types/platform';
import { getStatusBadgeClass } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  companyUsers: CompanyUser[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const OrientationTrainingPanel: React.FC<Props> = ({ onboards, companyUsers, hasPerm, onNotify }) => {
  const [sessions, setSessions] = useState<OrientationSession[]>([]);
  const [templates, setTemplates] = useState<OrientationTemplate[]>([]);
  const [trainings, setTrainings] = useState<TrainingAssignment[]>([]);

  // Schedule session form
  const [hireId, setHireId] = useState('');
  const [sessionType, setSessionType] = useState<OrientationSessionType>('DAY_1_ORIENTATION');
  const [title, setTitle] = useState('');
  const [coordId, setCoordId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [meetingLink, setMeetingLink] = useState('');

  // Training form
  const [trTitle, setTrTitle] = useState('');
  const [trUrl, setTrUrl] = useState('');
  const [trDue, setTrDue] = useState('');

  // Template form
  const [tplName, setTplName] = useState('');
  const [tplAgenda, setTplAgenda] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, tpls, trs] = await Promise.all([
        platformApi.listOrientationSessions(),
        platformApi.listOrientationTemplates(),
        platformApi.listTrainings(),
      ]);
      setSessions(s);
      setTemplates(tpls);
      setTrainings(trs);
      if (onboards.length > 0 && !hireId) setHireId(onboards[0].id);
    } catch {
      onNotify('error', 'Failed to load orientation & training data');
    }
  }, [hireId, onboards, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hireId) return;
    try {
      await platformApi.createOrientationSession({
        onboardingId: hireId,
        sessionType,
        title,
        coordinatorUserId: coordId || undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        meetingLink: meetingLink || undefined,
      });
      setTitle('');
      setMeetingLink('');
      onNotify('success', 'Orientation session scheduled');
      await load();
    } catch {
      onNotify('error', 'Failed to schedule orientation');
    }
  };

  const handleCreateTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hireId) return;
    try {
      await platformApi.createTraining({
        onboardingId: hireId,
        title: trTitle,
        materialUrl: trUrl || undefined,
        dueDate: trDue || undefined,
      });
      setTrTitle('');
      setTrUrl('');
      onNotify('success', 'Training assigned');
      await load();
    } catch {
      onNotify('error', 'Failed to assign training');
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createOrientationTemplate({ name: tplName, agenda: tplAgenda });
      setTplName('');
      setTplAgenda('');
      onNotify('success', 'Orientation template saved');
      await load();
    } catch {
      onNotify('error', 'Failed to save orientation template');
    }
  };

  return (
    <div className="space-y-6">
      {hasPerm('onboarding.orientation.create') && onboards.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={(e) => void handleSchedule(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-brand-600" /> Schedule Orientation / Follow-Up
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <select value={hireId} onChange={(e) => setHireId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName}</option>)}
              </select>
              <select value={sessionType} onChange={(e) => setSessionType(e.target.value as OrientationSessionType)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="DAY_1_ORIENTATION">Day-1 Orientation</option>
                <option value="COMPANY_INTRO">Company Introduction</option>
                <option value="POLICY_INTRO">Company Policy Intro</option>
                <option value="DEPARTMENT_INTRO">Department Introduction</option>
                <option value="MANAGER_INTRO">Reporting Manager Intro</option>
                <option value="TRAINING">Training Session</option>
                <option value="FOLLOWUP_DAY_7">Day 7 Follow-Up</option>
                <option value="FOLLOWUP_DAY_30">Day 30 Follow-Up</option>
                <option value="FOLLOWUP_DAY_90">Day 90 Follow-Up</option>
              </select>
            </div>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Session Title" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={coordId} onChange={(e) => setCoordId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="">Default Coordinator</option>
                {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
              </select>
              <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </div>
            <input value={meetingLink} onChange={(e) => setMeetingLink(e.target.value)} placeholder="Meeting link or location" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <button type="submit" className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              <Plus className="h-3.5 w-3.5" /> Schedule Session
            </button>
          </form>

          <form onSubmit={(e) => void handleCreateTraining(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4 text-brand-600" /> Assign Training Module
            </h3>
            <select value={hireId} onChange={(e) => setHireId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName}</option>)}
            </select>
            <input required value={trTitle} onChange={(e) => setTrTitle(e.target.value)} placeholder="Training Title (e.g. Security & Compliance)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input value={trUrl} onChange={(e) => setTrUrl(e.target.value)} placeholder="Training Material URL" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <input type="date" value={trDue} onChange={(e) => setTrDue(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              <Plus className="h-3.5 w-3.5" /> Assign Training
            </button>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">Orientation & Follow-Up Schedule</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">New Hire</th>
              <th className="px-4 py-2.5">Session</th>
              <th className="px-4 py-2.5">Coordinator</th>
              <th className="px-4 py-2.5">Scheduled At</th>
              <th className="px-4 py-2.5">Attendance</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sessions.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No orientation sessions scheduled yet.</td></tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{s.candidateName}</td>
                  <td className="px-4 py-2.5">
                    <div className="text-slate-900">{s.title}</div>
                    <div className="text-xs text-slate-500">{s.sessionType.replace(/_/g, ' ')}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{s.coordinatorName || '—'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{s.scheduledAt ? new Date(s.scheduledAt).toLocaleString() : 'TBD'}</td>
                  <td className="px-4 py-2.5">
                    {hasPerm('onboarding.orientation.edit') ? (
                      <select
                        value={s.attendanceStatus}
                        onChange={(e) => void platformApi.updateOrientationSession(s.id, { attendanceStatus: e.target.value as AttendanceStatus }).then(load)}
                        className={`rounded px-2 py-1 text-xs font-medium ${getStatusBadgeClass(s.attendanceStatus)}`}
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="ATTENDED">ATTENDED</option>
                        <option value="ABSENT">ABSENT</option>
                      </select>
                    ) : (
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(s.attendanceStatus)}`}>{s.attendanceStatus}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {hasPerm('onboarding.orientation.edit') ? (
                      <select
                        value={s.status}
                        onChange={(e) => void platformApi.updateOrientationSession(s.id, { status: e.target.value as OrientationSessionStatus }).then(load)}
                        className={`rounded px-2 py-1 text-xs font-medium ${getStatusBadgeClass(s.status)}`}
                      >
                        <option value="SCHEDULED">SCHEDULED</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                    ) : (
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(s.status)}`}>{s.status}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">Training Assignments ({trainings.length})</h4>
          {trainings.length === 0 ? (
            <p className="text-xs text-slate-500">No training assignments yet.</p>
          ) : (
            <div className="space-y-2">
              {trainings.map((t) => (
                <div key={t.id} className="flex justify-between items-center text-xs border-t border-slate-100 pt-2">
                  <div>
                    <div className="font-medium text-slate-900">{t.title}</div>
                    <div className="text-slate-500">{t.candidateName} · Due: {t.dueDate || 'N/A'}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded font-medium ${getStatusBadgeClass(t.status)}`}>{t.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900">Reusable Orientation Templates</h4>
          {hasPerm('onboarding.orientation.create') && (
            <form onSubmit={(e) => void handleCreateTemplate(e)} className="flex gap-2">
              <input required value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Template name" className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs flex-1" />
              <input value={tplAgenda} onChange={(e) => setTplAgenda(e.target.value)} placeholder="Agenda summary" className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs flex-1" />
              <button type="submit" className="px-3 py-1 rounded-lg bg-brand-600 text-white text-xs">Add</button>
            </form>
          )}
          {templates.map((tpl) => (
            <div key={tpl.id} className="flex justify-between items-center text-xs border-t border-slate-100 pt-2">
              <div>
                <div className="font-medium text-slate-900">{tpl.name}</div>
                <div className="text-slate-500">{tpl.agenda || tpl.description}</div>
              </div>
              {hasPerm('onboarding.orientation.delete') && (
                <button onClick={() => void platformApi.deleteOrientationTemplate(tpl.id).then(load)} className="text-rose-600 p-1">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
