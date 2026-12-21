import React from 'react';

interface TaskProgressBarProps {
  progressPercent: number;
  reportedProgressPercent?: number;
  lastProgressAt?: string;
}

export const TaskProgressBar: React.FC<TaskProgressBarProps> = ({
  progressPercent,
  reportedProgressPercent,
  lastProgressAt,
}) => {
  const approved = Math.max(0, Math.min(100, progressPercent || 0));
  const reported =
    reportedProgressPercent != null ? Math.max(0, Math.min(100, reportedProgressPercent)) : null;
  const hasPendingProgress = reported != null && reported > approved;

  return (
    <div className="space-y-1 min-w-[180px]">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-slate-600">
          Progress: <strong className="text-slate-900 tabular-nums">{approved}%</strong>
          {hasPendingProgress && (
            <span className="ml-1.5 text-amber-700 font-medium">
              (Reported: {reported}% pending approval)
            </span>
          )}
        </span>
        {lastProgressAt && (
          <span className="text-[10px] text-slate-400">
            Updated {new Date(lastProgressAt).toLocaleDateString()}
          </span>
        )}
      </div>
      <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
        {hasPendingProgress && (
          <div
            className="absolute inset-y-0 left-0 bg-amber-300/80 rounded-full transition-all"
            style={{ width: `${reported}%` }}
          />
        )}
        <div
          className={`relative h-full rounded-full transition-all ${
            approved >= 100 ? 'bg-emerald-600' : 'bg-indigo-600'
          }`}
          style={{ width: `${approved}%` }}
        />
      </div>
    </div>
  );
};
