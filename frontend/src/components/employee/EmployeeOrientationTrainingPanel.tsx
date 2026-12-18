import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  ExternalLink,
  GraduationCap,
  Info,
  MapPin,
  UserCheck,
} from 'lucide-react';
import {
  orientationTrainingApi,
  type OrientationTrainingSessionItem,
  type TrainingSessionStatus,
} from '../../api/orientationTrainingApi';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const EmployeeOrientationTrainingPanel: React.FC<Props> = ({ onNotify }) => {
  const [sessions, setSessions] = useState<OrientationTrainingSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | TrainingSessionStatus>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await orientationTrainingApi.listMySessions();
      setSessions(list);
    } catch {
      onNotify('error', 'Failed to load your orientation & training sessions');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return sessions;
    return sessions.filter((s) => s.status === statusFilter);
  }, [sessions, statusFilter]);

  const upcomingCount = sessions.filter((s) => s.status === 'UPCOMING').length;
  const completedCount = sessions.filter((s) => s.status === 'COMPLETED').length;

  const formatTime = (t: string) => (t ? t.slice(0, 5) : '');

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading your orientation &amp; training sessions...
      </div>
    );
  }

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
              View orientation programs and training sessions assigned to you by HR.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-semibold">
            Upcoming: {upcomingCount}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
            Completed: {completedCount}
          </span>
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
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          No orientation or training sessions found for the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((s) => {
            const rawLink = s.meetingLink?.trim() || '';
            const href = rawLink
              ? /^https?:\/\//i.test(rawLink)
                ? rawLink
                : `https://${rawLink}`
              : '';
            return (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider mb-1">
                        {formatStatusLabel(s.sessionType)}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${getStatusBadgeClass(s.status)}`}>
                      {formatStatusLabel(s.status)}
                    </span>
                  </div>

                  {s.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{s.description}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                      <span>{s.sessionDate}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                      <span>
                        {formatTime(s.startTime)} – {formatTime(s.endTime)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                      <span>Trainer: <strong>{s.trainerName}</strong></span>
                    </div>
                    {s.meetingLocation && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                        <span>{s.meetingLocation}</span>
                      </div>
                    )}
                  </div>

                  {s.additionalInstructions && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-700 flex items-start gap-2">
                      <Info className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-slate-800">Instructions</div>
                        <div className="mt-0.5 whitespace-pre-wrap">{s.additionalInstructions}</div>
                      </div>
                    </div>
                  )}
                </div>

                {href && s.status !== 'CANCELLED' && (
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      Join Meeting <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
