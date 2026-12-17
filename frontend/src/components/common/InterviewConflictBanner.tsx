import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { InterviewAvailability } from '../../types/platform';

interface InterviewConflictBannerProps {
  scheduledAt: string;
  durationMinutes?: number;
  interviewerName?: string;
  interviewerEmail?: string;
  excludeInterviewId?: string;
  onSelectSlot?: (isoSlot: string) => void;
  onAvailabilityChange?: (available: boolean) => void;
}

export const InterviewConflictBanner: React.FC<InterviewConflictBannerProps> = ({
  scheduledAt,
  durationMinutes = 45,
  interviewerName,
  interviewerEmail,
  excludeInterviewId,
  onSelectSlot,
  onAvailabilityChange,
}) => {
  const [availability, setAvailability] = useState<InterviewAvailability | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!scheduledAt) {
      setAvailability(null);
      onAvailabilityChange?.(true);
      return;
    }
    const parsed = new Date(scheduledAt);
    if (Number.isNaN(parsed.getTime())) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await platformApi.checkInterviewAvailability({
          scheduledAt: parsed.toISOString(),
          durationMinutes,
          interviewerName: interviewerName?.trim() || undefined,
          interviewerEmail: interviewerEmail?.trim() || undefined,
          excludeInterviewId,
        });
        if (!cancelled) {
          setAvailability(res);
          onAvailabilityChange?.(res.available);
        }
      } catch {
        if (!cancelled) {
          setAvailability(null);
          onAvailabilityChange?.(true);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [scheduledAt, durationMinutes, interviewerName, interviewerEmail, excludeInterviewId]);

  if (!scheduledAt) return null;

  if (checking) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <Clock className="h-3.5 w-3.5 animate-spin text-slate-400" />
        Checking interviewer availability...
      </div>
    );
  }

  if (!availability) return null;

  if (availability.available) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        Interviewer is available during the selected time slot.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 space-y-2">
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">
            {availability.conflictMessage ||
              'This interviewer already has an interview scheduled during the selected time slot. Please choose another time.'}
          </div>
          {availability.conflictingInterviewTitle && availability.conflictingStart && availability.conflictingEnd && (
            <div className="text-[11px] text-rose-700 mt-0.5">
              Conflicting booking: <span className="font-medium">{availability.conflictingInterviewTitle}</span> (
              {new Date(availability.conflictingStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
              {' – '}
              {new Date(availability.conflictingEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
              )
            </div>
          )}
        </div>
      </div>

      {availability.suggestedSlots && availability.suggestedSlots.length > 0 && onSelectSlot && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold text-rose-800">Suggested available slots:</span>
          {availability.suggestedSlots.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => onSelectSlot(slot)}
              className="px-2.5 py-1 rounded-md bg-white border border-rose-300 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
            >
              {new Date(slot).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
