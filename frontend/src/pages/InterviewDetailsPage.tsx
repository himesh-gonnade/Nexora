import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DateAnd12HourTimeInput } from '../components/common/DateAnd12HourTimeInput';
import { InterviewConflictBanner } from '../components/common/InterviewConflictBanner';
import { NumericInput } from '../components/common/NumericInput';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  RefreshCw,
  Star,
  User,
  Video,
  XCircle,
  Trash2,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import { buildHrNavItems } from '../utils/hrNavigation';
import {
  formatCandidateCode,
  formatInterviewCode,
  formatJobCode,
  INTERVIEW_STATUS_STYLES,
} from '../utils/jobFormatting';
import type { CompanyModule, Interview, InterviewMode, InterviewOutcome } from '../types/platform';

function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const InterviewDetailsPage: React.FC = () => {
  const { interviewId } = useParams<{ interviewId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [interview, setInterview] = useState<Interview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Action panel mode
  const [activeAction, setActiveAction] = useState<'NONE' | 'RESCHEDULE' | 'COMPLETE' | 'CANCEL'>('NONE');

  // Reschedule state
  const [rescheduledAt, setRescheduledAt] = useState('');
  const [slotAvailable, setSlotAvailable] = useState(true);
  const [resDuration, setResDuration] = useState(45);
  const [resMode, setResMode] = useState<InterviewMode>('ONLINE');
  const [resLink, setResLink] = useState('');
  const [resLocation, setResLocation] = useState('');
  const [resInterviewerName, setResInterviewerName] = useState('');
  const [resInterviewerEmail, setResInterviewerEmail] = useState('');
  const [resInstructions, setResInstructions] = useState('');

  // Complete state
  const [completeRating, setCompleteRating] = useState(8);
  const [completeFeedback, setCompleteFeedback] = useState('');
  const [completeOutcome, setCompleteOutcome] = useState<InterviewOutcome>('PASSED');

  // Cancel state
  const [cancelReason, setCancelReason] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!interview) return;
    setDeleting(true);
    try {
      await platformApi.deleteInterview(interview.id);
      navigate('/dashboard/hr?tab=hiring.interviews', { replace: true });
    } catch {
      setToast({ type: 'error', text: 'Failed to delete interview' });
      setDeleting(false);
    }
  };

  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const hasPerm = useCallback((code: string) => perms.has(code), [perms]);

  const enabledModules = useMemo(() => {
    const map = new Map<string, CompanyModule>();
    companyModules.filter((m) => m.enabled).forEach((m) => map.set(m.moduleCode, m));
    return map;
  }, [companyModules]);

  const navItems: NavItem[] = useMemo(
    () => buildHrNavItems(enabledModules, hasPerm),
    [enabledModules, hasPerm]
  );

  const loadInterview = useCallback(async () => {
    if (!interviewId) return;
    setLoading(true);
    setError(null);
    try {
      const [mods, ivData] = await Promise.all([
        platformApi.listOwnCompanyModules(),
        platformApi.getCompanyInterview(interviewId),
      ]);
      setCompanyModules(mods);
      setInterview(ivData);

      // Pre-populate reschedule fields
      setRescheduledAt(toLocalDateTimeInput(ivData.scheduledAt));
      setResDuration(ivData.durationMinutes || 45);
      setResMode(ivData.interviewMode || 'ONLINE');
      setResLink(ivData.meetingLink || '');
      setResLocation(ivData.location || '');
      setResInterviewerName(ivData.interviewerName || '');
      setResInterviewerEmail(ivData.interviewerEmail || '');
      setResInstructions(ivData.instructions || '');
    } catch {
      setError('Unable to load interview details. It may not exist or you may lack permission.');
    } finally {
      setLoading(false);
    }
  }, [interviewId]);

  useEffect(() => {
    void loadInterview();
  }, [loadInterview]);

  const handleNavChange = (tabId: string) => {
    if (tabId === 'dashboard') {
      navigate('/dashboard/hr');
    } else {
      navigate(`/dashboard/hr?tab=${encodeURIComponent(tabId)}`);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interview || !rescheduledAt) return;
    setBusy(true);
    try {
      await platformApi.rescheduleInterview(interview.id, {
        scheduledAt: new Date(rescheduledAt).toISOString(),
        durationMinutes: resDuration,
        interviewMode: resMode,
        meetingLink: resMode === 'ONLINE' ? resLink.trim() || undefined : undefined,
        location: resMode === 'OFFLINE' ? resLocation.trim() || undefined : undefined,
        interviewerName: resInterviewerName.trim() || undefined,
        interviewerEmail: resInterviewerEmail.trim() || undefined,
        instructions: resInstructions.trim() || undefined,
      });
      setActiveAction('NONE');
      setToast({ type: 'success', text: 'Interview rescheduled and updated in ATS' });
      await loadInterview();
    } catch {
      setToast({ type: 'error', text: 'Failed to reschedule interview' });
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interview) return;
    if (!completeFeedback.trim()) {
      setToast({ type: 'error', text: 'Evaluation feedback is required when marking an interview as completed.' });
      return;
    }
    setBusy(true);
    try {
      await platformApi.recordInterviewFeedback(
        interview.id,
        'COMPLETED',
        completeFeedback.trim(),
        completeRating,
        completeOutcome
      );
      setActiveAction('NONE');
      setToast({ type: 'success', text: `Interview marked as completed (${completeOutcome})` });
      await loadInterview();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to mark interview as completed' });
    } finally {
      setBusy(false);
    }
  };

  const handleMarkStatus = async (nextStatus: 'IN_PROGRESS' | 'NO_SHOW') => {
    if (!interview) return;
    setBusy(true);
    try {
      await platformApi.recordInterviewFeedback(
        interview.id,
        nextStatus,
        nextStatus === 'NO_SHOW' ? 'Candidate did not attend the scheduled interview.' : interview.feedback || 'Interview in progress',
        undefined
      );
      setToast({ type: 'success', text: `Interview marked as ${nextStatus.replace(/_/g, ' ')}` });
      await loadInterview();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to update interview status' });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interview) return;
    setBusy(true);
    try {
      await platformApi.cancelInterview(interview.id, cancelReason.trim() || undefined);
      setActiveAction('NONE');
      setToast({ type: 'success', text: 'Interview cancelled' });
      await loadInterview();
    } catch {
      setToast({ type: 'error', text: 'Failed to cancel interview' });
    } finally {
      setBusy(false);
    }
  };

  const canManage = hasPerm('hiring.interviews.manage');
  const isActionable =
    interview &&
    (interview.status === 'SCHEDULED' ||
      interview.status === 'IN_PROGRESS' ||
      interview.status === 'RESCHEDULED');
  const isOnline = (interview?.interviewMode || 'ONLINE') === 'ONLINE';

  return (
    <AppShell
      title="Interview Details"
      subtitle={`Role: ${user?.roles.join(', ') || 'Member'} · Hiring & Recruitment`}
      navItems={navItems}
      activeTab="hiring.interviews"
      onTabChange={handleNavChange}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Back Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=hiring.interviews')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Interviews
          </button>

          {canManage && interview && (
            <div className="flex flex-wrap items-center gap-2">
              {isActionable && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveAction(activeAction === 'COMPLETE' ? 'NONE' : 'COMPLETE')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark as Completed
                  </button>
                  {interview.status !== 'IN_PROGRESS' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleMarkStatus('IN_PROGRESS')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
                    >
                      In Progress
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleMarkStatus('NO_SHOW')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition"
                  >
                    Mark No Show
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveAction(activeAction === 'RESCHEDULE' ? 'NONE' : 'RESCHEDULE')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold transition"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveAction(activeAction === 'CANCEL' ? 'NONE' : 'CANCEL')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel Interview
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold transition"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-4 animate-pulse">
            <div className="h-6 w-36 bg-slate-200 rounded" />
            <div className="h-8 w-64 bg-slate-200 rounded" />
            <div className="h-28 bg-slate-100 rounded-lg" />
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="bg-white rounded-xl border border-red-200 p-6 flex items-start gap-3 text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">Failed to load interview</div>
              <div className="text-xs text-red-600 mt-1">{error}</div>
            </div>
          </div>
        )}

        {/* Action Forms */}
        {!loading && !error && interview && activeAction === 'RESCHEDULE' && (
          <form
            onSubmit={handleReschedule}
            className="bg-white rounded-xl border border-amber-200 p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">Reschedule Interview</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <DateAnd12HourTimeInput
                  required
                  value={rescheduledAt}
                  onChange={setRescheduledAt}
                  dateLabel="New Interview Date *"
                  timeLabel="New Interview Time *"
                />
                <div className="mt-2">
                  <InterviewConflictBanner
                    scheduledAt={rescheduledAt}
                    durationMinutes={resDuration}
                    interviewerName={resInterviewerName}
                    interviewerEmail={resInterviewerEmail}
                    excludeInterviewId={interview.id}
                    onSelectSlot={setRescheduledAt}
                    onAvailabilityChange={setSlotAvailable}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (minutes)</label>
                <NumericInput
                  min={15}
                  max={240}
                  value={resDuration}
                  onChangeValue={(num) => setResDuration(num ?? 45)}
                  placeholder="45"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Interview Mode</label>
                <select
                  value={resMode}
                  onChange={(e) => setResMode(e.target.value as InterviewMode)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="ONLINE">Online (Video Call)</option>
                  <option value="OFFLINE">Offline (In-Person)</option>
                </select>
              </div>
              {resMode === 'ONLINE' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Link</label>
                  <input
                    type="url"
                    value={resLink}
                    onChange={(e) => setResLink(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Physical Location</label>
                  <input
                    value={resLocation}
                    onChange={(e) => setResLocation(e.target.value)}
                    placeholder="Building, Floor, Room"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Interviewer Name</label>
                <input
                  value={resInterviewerName}
                  onChange={(e) => setResInterviewerName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Interviewer Email</label>
                <input
                  type="email"
                  value={resInterviewerEmail}
                  onChange={(e) => setResInterviewerEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Instructions & Notes</label>
              <textarea
                rows={2}
                value={resInstructions}
                onChange={(e) => setResInstructions(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveAction('NONE')}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !slotAvailable}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Save Reschedule'}
              </button>
            </div>
          </form>
        )}

        {!loading && !error && interview && activeAction === 'COMPLETE' && (
          <form
            onSubmit={handleComplete}
            className="bg-white rounded-xl border border-emerald-200 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-900">Mark Interview as Completed</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Evaluation Outcome *</label>
                <select
                  value={completeOutcome}
                  onChange={(e) => setCompleteOutcome(e.target.value as InterviewOutcome)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="PASSED">Passed (Eligible to Advance)</option>
                  <option value="FAILED">Failed (Do Not Advance)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Rating</label>
                <select
                  value={completeRating}
                  onChange={(e) => setCompleteRating(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => (
                    <option key={r} value={r}>
                      {r} / 10
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Evaluation Feedback *</label>
                <textarea
                  required
                  rows={2}
                  value={completeFeedback}
                  onChange={(e) => setCompleteFeedback(e.target.value)}
                  placeholder="Key strengths, technical assessment, and hiring recommendation..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveAction('NONE')}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Confirm Completion'}
              </button>
            </div>
          </form>
        )}

        {!loading && !error && interview && activeAction === 'CANCEL' && (
          <form
            onSubmit={handleCancel}
            className="bg-white rounded-xl border border-red-200 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-red-800">Cancel Interview</h3>
            <textarea
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional reason for cancellation..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveAction('NONE')}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Keep Interview
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {busy ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </form>
        )}

        {/* Interview Details Card */}
        {!loading && !error && interview && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      title={interview.id}
                      className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200"
                    >
                      {formatInterviewCode(interview.id)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${INTERVIEW_STATUS_STYLES[interview.status]}`}
                    >
                      {interview.status}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {interview.interviewType}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{interview.title}</h2>
                  <p className="text-xs text-slate-500">
                    System Interview ID: <span className="font-mono">{interview.id}</span>
                  </p>
                </div>

                {interview.applicationStage && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-right">
                    <div className="text-[11px] font-semibold uppercase text-slate-400">
                      Current ATS Stage
                    </div>
                    <div className="text-sm font-bold text-brand-700 mt-0.5">
                      {interview.applicationStage}
                    </div>
                  </div>
                )}
              </div>

              {/* Candidate & Job Relationship Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Candidate Information
                  </div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <User className="h-4 w-4 text-brand-600" />
                    <span>{interview.candidateName}</span>
                  </div>
                  {interview.candidateEmail && (
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span>{interview.candidateEmail}</span>
                    </div>
                  )}
                  <div className="pt-1 flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-600">
                      {formatCandidateCode(interview.applicationId)}
                    </span>
                    <Link
                      to={`/dashboard/hr/applications/${interview.applicationId}`}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      Open in ATS →
                    </Link>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Job Opening Information
                  </div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Briefcase className="h-4 w-4 text-brand-600" />
                    <span>{interview.jobTitle}</span>
                  </div>
                  <div className="text-xs text-slate-500">{interview.companyName}</div>
                  {interview.jobId && (
                    <div className="pt-1 flex items-center justify-between">
                      <span className="font-mono text-xs text-slate-600">
                        {formatJobCode(interview.jobId)}
                      </span>
                      <Link
                        to={`/dashboard/hr/jobs/${interview.jobId}`}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        View Job →
                      </Link>
                    </div>
                  )}
                </div>
              </div>

              {/* Schedule, Mode, Interviewer, Location/Link */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <div className="text-[11px] font-semibold uppercase text-slate-400 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" /> Date & Time
                  </div>
                  <div className="font-medium text-slate-900">
                    {new Date(interview.scheduledAt).toLocaleString()}
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <div className="text-[11px] font-semibold uppercase text-slate-400 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Duration & Mode
                  </div>
                  <div className="font-medium text-slate-900 flex items-center gap-2">
                    <span>{interview.durationMinutes} minutes</span>
                    <span className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1">
                      {isOnline ? <Video className="h-3.5 w-3.5 text-indigo-600" /> : <MapPin className="h-3.5 w-3.5 text-slate-600" />}
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                  <div className="text-[11px] font-semibold uppercase text-slate-400 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" /> Interviewer Details
                  </div>
                  <div className="font-medium text-slate-900">
                    {interview.interviewerName || 'Not assigned'}
                  </div>
                  {interview.interviewerEmail && (
                    <div className="text-xs text-slate-500">{interview.interviewerEmail}</div>
                  )}
                </div>
              </div>

              {/* Meeting Link or Physical Location */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                <div className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                  {isOnline ? <Video className="h-3.5 w-3.5 text-indigo-600" /> : <MapPin className="h-3.5 w-3.5 text-slate-600" />}
                  {isOnline ? 'Online Meeting Link' : 'Physical Interview Location'}
                </div>
                {isOnline ? (
                  interview.meetingLink ? (
                    <a
                      href={interview.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      {interview.meetingLink}
                    </a>
                  ) : (
                    <div className="text-sm text-slate-500">No meeting link provided yet.</div>
                  )
                ) : (
                  <div className="text-sm text-slate-800">
                    {interview.location || 'No physical location specified.'}
                  </div>
                )}
              </div>

              {/* Instructions & Notes */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase text-slate-500 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-slate-400" /> Interview Instructions & Notes
                </div>
                <div className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-100 whitespace-pre-line">
                  {interview.instructions || 'No special instructions provided.'}
                </div>
              </div>

              {/* Feedback / Evaluation */}
              {(interview.feedback || interview.rating) && (
                <div className="border-t border-slate-100 pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold uppercase text-slate-500">
                      Evaluation / Outcome Notes
                    </div>
                    {interview.rating && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 text-xs font-semibold">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {interview.rating}/10
                      </span>
                    )}
                  </div>
                  {interview.feedback && (
                    <div className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-100 whitespace-pre-line">
                      {interview.feedback}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        open={showDeleteModal}
        title="Delete Interview"
        message={
          interview
            ? `Are you sure you really want to delete interview ${formatInterviewCode(interview.id)} (${interview.title} for ${interview.candidateName})?`
            : ''
        }
        confirmLabel="Delete Interview"
        busy={deleting}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AppShell>
  );
};
