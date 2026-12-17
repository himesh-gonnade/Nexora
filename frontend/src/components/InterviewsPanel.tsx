import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Eye,
  Plus,
  Search,
  Video,
  MapPin,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DateAnd12HourTimeInput } from './common/DateAnd12HourTimeInput';
import { InterviewConflictBanner } from './common/InterviewConflictBanner';
import { NumericInput } from './common/NumericInput';
import { platformApi } from '../api/platformApi';
import type {
  Interview,
  InterviewMode,
  InterviewStatus,
  InterviewType,
  JobApplication,
} from '../types/platform';
import {
  formatCandidateCode,
  formatInterviewCode,
  formatJobCode,
  INTERVIEW_STATUS_STYLES,
} from '../utils/jobFormatting';

interface InterviewsPanelProps {
  interviews: Interview[];
  applications: JobApplication[];
  canManageInterviews: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type InterviewTab = 'ALL' | InterviewStatus;

const TABS: { key: InterviewTab; label: string }[] = [
  { key: 'ALL', label: 'All Interviews' },
  { key: 'SCHEDULED', label: 'Scheduled Interviews' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'RESCHEDULED', label: 'Rescheduled' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'NO_SHOW', label: 'No Show' },
];

export const InterviewsPanel: React.FC<InterviewsPanelProps> = ({
  interviews,
  applications,
  canManageInterviews,
  onRefresh,
  onNotify,
}) => {
  const navigate = useNavigate();
  const [activeStatusTab, setActiveStatusTab] = useState<InterviewTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [slotAvailable, setSlotAvailable] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Interview | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await platformApi.deleteInterview(deleteTarget.id);
      onNotify('success', `Deleted interview ${formatInterviewCode(deleteTarget.id)}`);
      setDeleteTarget(null);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to delete interview');
    } finally {
      setDeleting(false);
    }
  };

  // Eligible applications for scheduling (candidates currently in an INTERVIEW pipeline stage)
  const eligibleApplications = useMemo(
    () => applications.filter((a) => a.stage === 'INTERVIEW'),
    [applications]
  );

  const [selectedAppId, setSelectedAppId] = useState('');
  const [title, setTitle] = useState('Technical Interview Round 1');
  const [interviewType, setInterviewType] = useState<InterviewType>('TECHNICAL');
  const [interviewMode, setInterviewMode] = useState<InterviewMode>('ONLINE');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [meetingLink, setMeetingLink] = useState('');
  const [location, setLocation] = useState('');
  const [interviewerName, setInterviewerName] = useState('');
  const [interviewerEmail, setInterviewerEmail] = useState('');
  const [instructions, setInstructions] = useState('');

  const counts = useMemo(() => {
    return {
      ALL: interviews.length,
      SCHEDULED: interviews.filter((i) => i.status === 'SCHEDULED').length,
      IN_PROGRESS: interviews.filter((i) => i.status === 'IN_PROGRESS').length,
      RESCHEDULED: interviews.filter((i) => i.status === 'RESCHEDULED').length,
      COMPLETED: interviews.filter((i) => i.status === 'COMPLETED').length,
      CANCELLED: interviews.filter((i) => i.status === 'CANCELLED').length,
      NO_SHOW: interviews.filter((i) => i.status === 'NO_SHOW').length,
    };
  }, [interviews]);

  const filteredInterviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return interviews.filter((iv) => {
      if (activeStatusTab !== 'ALL' && iv.status !== activeStatusTab) return false;
      if (!q) return true;
      const intCode = formatInterviewCode(iv.id).toLowerCase();
      const canCode = formatCandidateCode(iv.applicationId).toLowerCase();
      const jobCode = iv.jobId ? formatJobCode(iv.jobId).toLowerCase() : '';
      return (
        intCode.includes(q) ||
        iv.id.toLowerCase().includes(q) ||
        canCode.includes(q) ||
        jobCode.includes(q) ||
        iv.candidateName.toLowerCase().includes(q) ||
        iv.jobTitle.toLowerCase().includes(q) ||
        iv.title.toLowerCase().includes(q) ||
        (iv.interviewerName || '').toLowerCase().includes(q)
      );
    });
  }, [interviews, activeStatusTab, searchQuery]);

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const appId = selectedAppId || eligibleApplications[0]?.id;
    if (!appId || !scheduledAt) return;
    setSubmitting(true);
    try {
      const targetApp = eligibleApplications.find((a) => a.id === appId);
      await platformApi.scheduleInterview({
        applicationId: appId,
        title: title.trim(),
        interviewType,
        interviewMode,
        scheduledAt: new Date(scheduledAt).toISOString(),
        durationMinutes,
        meetingLink: interviewMode === 'ONLINE' ? meetingLink.trim() || undefined : undefined,
        location: interviewMode === 'OFFLINE' ? location.trim() || undefined : undefined,
        interviewerName: interviewerName.trim() || undefined,
        interviewerEmail: interviewerEmail.trim() || undefined,
        instructions: instructions.trim() || undefined,
        stageKey: targetApp?.currentStageKey,
      });
      setShowScheduleForm(false);
      setMeetingLink('');
      setLocation('');
      setInterviewerName('');
      setInterviewerEmail('');
      setInstructions('');
      setScheduledAt('');
      onNotify('success', 'Interview scheduled and synced with ATS');
      await onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to schedule interview. Check for duplicate active schedule or invalid stage.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="bg-white p-4 sm:px-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Interview Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track scheduled, rescheduled, completed, and cancelled interviews synchronized with ATS.
          </p>
        </div>
        {canManageInterviews && (
          <button
            type="button"
            onClick={() => setShowScheduleForm((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            {showScheduleForm ? 'Close Form' : 'Schedule Interview'}
          </button>
        )}
      </div>

      {/* Inline Schedule Interview Form */}
      {showScheduleForm && canManageInterviews && (
        <form
          onSubmit={handleScheduleSubmit}
          className="bg-white p-5 rounded-xl border border-brand-200 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-brand-600" /> Schedule New Interview
            </h3>
            <span className="text-xs text-slate-500">
              Automatically syncs candidate ATS pipeline to Interview stage
            </span>
          </div>

          {eligibleApplications.length === 0 ? (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-lg">
              No active candidate applications available to schedule an interview.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Candidate Application *
                  </label>
                  <select
                    required
                    value={selectedAppId || eligibleApplications[0]?.id || ''}
                    onChange={(e) => setSelectedAppId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {eligibleApplications.map((a) => (
                      <option key={a.id} value={a.id}>
                        {formatCandidateCode(a.id)} · {a.candidateName} — {formatJobCode(a.jobId)} ({a.jobTitle}) [{a.stage}]
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Interview Title *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Technical Round 1"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Round Type *
                  </label>
                  <select
                    value={interviewType}
                    onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="SCREENING">Screening</option>
                    <option value="TECHNICAL">Technical</option>
                    <option value="HR">HR</option>
                    <option value="FINAL">Final</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Interview Mode *
                  </label>
                  <select
                    value={interviewMode}
                    onChange={(e) => setInterviewMode(e.target.value as InterviewMode)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="ONLINE">Online (Video Call)</option>
                    <option value="OFFLINE">Offline (In-Person)</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <DateAnd12HourTimeInput
                    required
                    value={scheduledAt}
                    onChange={setScheduledAt}
                    dateLabel="Interview Date *"
                    timeLabel="Interview Time *"
                  />
                  <div className="mt-2">
                    <InterviewConflictBanner
                      scheduledAt={scheduledAt}
                      durationMinutes={durationMinutes}
                      interviewerName={interviewerName}
                      interviewerEmail={interviewerEmail}
                      onSelectSlot={setScheduledAt}
                      onAvailabilityChange={setSlotAvailable}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Duration (minutes)
                  </label>
                  <NumericInput
                    min={15}
                    max={240}
                    value={durationMinutes}
                    onChangeValue={(num) => setDurationMinutes(num ?? 45)}
                    placeholder="45"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {interviewMode === 'ONLINE' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Meeting Link
                    </label>
                    <input
                      type="url"
                      value={meetingLink}
                      onChange={(e) => setMeetingLink(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Physical Location
                    </label>
                    <input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. HQ Building, Floor 3, Room 302"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Interviewer Name
                    </label>
                    <input
                      value={interviewerName}
                      onChange={(e) => setInterviewerName(e.target.value)}
                      placeholder="e.g. Alex Rivera"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Interviewer Email
                    </label>
                    <input
                      type="email"
                      value={interviewerEmail}
                      onChange={(e) => setInterviewerEmail(e.target.value)}
                      placeholder="alex@company.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Interview Instructions & Notes
                </label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Preparation topics, documents to bring, or panel instructions..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleForm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !slotAvailable}
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Scheduling...' : 'Confirm Schedule'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Status Tabs & Search */}
      <div className="bg-white p-3.5 sm:px-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((tab) => {
            const active = activeStatusTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveStatusTab(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Interview, Candidate, Job ID..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          />
        </div>
      </div>

      {/* Horizontal Interview Rows */}
      {filteredInterviews.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Calendar className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-900">No interviews found</div>
          <p className="text-xs text-slate-500">
            {interviews.length === 0
              ? 'Schedule an interview from the ATS Candidate Details page or using the button above.'
              : 'No interviews match the selected status tab or search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Desktop Header */}
          <div className="hidden lg:grid lg:grid-cols-[minmax(110px,1.1fr)_minmax(130px,1.4fr)_minmax(130px,1.4fr)_minmax(125px,1.3fr)_minmax(125px,1.2fr)_minmax(120px,auto)_minmax(125px,auto)] gap-3 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <div>Interview ID</div>
            <div>Candidate</div>
            <div>Job</div>
            <div>Date & Time</div>
            <div>Type</div>
            <div>Status</div>
            <div className="text-right">Action</div>
          </div>

          {filteredInterviews.map((iv) => {
            const dt = new Date(iv.scheduledAt);
            const dateStr = dt.toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });
            const timeStr = dt.toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit',
            });
            const isOnline = (iv.interviewMode || 'ONLINE') === 'ONLINE';

            return (
              <div
                key={iv.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/dashboard/hr/interviews/${iv.id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/dashboard/hr/interviews/${iv.id}`);
                  }
                }}
                className="bg-white rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-slate-50/40 transition px-4 py-3.5 sm:px-5 cursor-pointer"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(110px,1.1fr)_minmax(130px,1.4fr)_minmax(130px,1.4fr)_minmax(125px,1.3fr)_minmax(125px,1.2fr)_minmax(120px,auto)_minmax(125px,auto)] gap-3 items-center">
                  {/* Interview ID */}
                  <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
                    <span
                      title={iv.id}
                      className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded border border-slate-200/80 truncate"
                    >
                      {formatInterviewCode(iv.id)}
                    </span>
                    <span
                      className={`lg:hidden px-2 py-0.5 rounded-full text-[11px] font-semibold border ${INTERVIEW_STATUS_STYLES[iv.status]}`}
                    >
                      {iv.status}
                    </span>
                  </div>

                  {/* Candidate ID & Name */}
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate" title={iv.candidateName}>
                      {iv.candidateName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 truncate">
                      {formatCandidateCode(iv.applicationId)}
                    </div>
                  </div>

                  {/* Job ID & Title */}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate" title={iv.jobTitle}>
                      {iv.jobTitle}
                    </div>
                    {iv.jobId && (
                      <div className="font-mono text-[11px] text-slate-400 truncate">
                        {formatJobCode(iv.jobId)}
                      </div>
                    )}
                  </div>

                  {/* Date & Time */}
                  <div className="text-xs text-slate-700 min-w-0">
                    <div className="font-medium flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>{dateStr}</span>
                    </div>
                    <div className="text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>
                        {timeStr} ({iv.durationMinutes}m)
                      </span>
                    </div>
                  </div>

                  {/* Type (Online / Offline + Round) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                        isOnline
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isOnline ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                      {iv.interviewType}
                    </span>
                  </div>

                  {/* Status */}
                  <div className="hidden lg:flex items-center whitespace-nowrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${INTERVIEW_STATUS_STYLES[iv.status]}`}
                    >
                      {iv.status}
                    </span>
                  </div>

                  {/* View & Delete Buttons */}
                  <div className="sm:col-span-2 lg:col-span-1 flex items-center justify-end gap-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/dashboard/hr/interviews/${iv.id}`);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-brand-50 hover:border-brand-300 hover:text-brand-700 text-xs font-semibold text-slate-700 transition"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </button>
                    {canManageInterviews && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(iv);
                        }}
                        title="Delete interview"
                        className="inline-flex items-center justify-center p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Interview"
        message={
          deleteTarget
            ? `Are you sure you really want to delete interview ${formatInterviewCode(deleteTarget.id)} (${deleteTarget.title} for ${deleteTarget.candidateName})?`
            : ''
        }
        confirmLabel="Delete Interview"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
