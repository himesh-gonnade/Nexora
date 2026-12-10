import type { EmploymentType, InterviewStatus, JobStatus } from '../types/platform';

export function formatJobCode(id: string): string {
  if (!id) return 'JOB-UNKNOWN';
  return `JOB-${id.slice(0, 8).toUpperCase()}`;
}

export function formatCandidateCode(applicationId: string): string {
  if (!applicationId) return 'CAN-UNKNOWN';
  return `CAN-${applicationId.slice(0, 8).toUpperCase()}`;
}

export function formatInterviewCode(interviewId: string): string {
  if (!interviewId) return 'INT-UNKNOWN';
  return `INT-${interviewId.slice(0, 8).toUpperCase()}`;
}

export const INTERVIEW_STATUS_STYLES: Record<InterviewStatus, string> = {
  SCHEDULED: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  RESCHEDULED: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  NO_SHOW: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function formatEmploymentType(type: EmploymentType): string {
  switch (type) {
    case 'FULL_TIME':
      return 'Full-time';
    case 'PART_TIME':
      return 'Part-time';
    case 'CONTRACT':
      return 'Contract';
    case 'INTERNSHIP':
      return 'Internship';
    default:
      return type;
  }
}

export const JOB_STATUS_STYLES: Record<JobStatus, string> = {
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  DRAFT: 'bg-amber-50 text-amber-700 border-amber-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function formatDisplayDate(value?: string | null): string {
  if (!value) return 'Not specified';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
