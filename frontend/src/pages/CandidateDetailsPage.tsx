import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DateAnd12HourTimeInput } from '../components/common/DateAnd12HourTimeInput';
import { InterviewConflictBanner } from '../components/common/InterviewConflictBanner';
import { NumericInput } from '../components/common/NumericInput';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Star,
  X,
  XCircle,
  AlertCircle,
  Trash2,
  Pencil,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { DEFAULT_PIPELINE_STAGES, PipelineBuilder } from '../components/PipelineBuilder';
import { STAGE_BADGE_CLASSES } from '../components/HiringAtsPanel';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import { buildHrNavItems } from '../utils/hrNavigation';
import {
  formatCandidateCode,
  formatDisplayDate,
  formatInterviewCode,
  formatJobCode,
  INTERVIEW_STATUS_STYLES,
} from '../utils/jobFormatting';
import type {
  ApplicationStage,
  CompanyModule,
  InterviewMode,
  InterviewOutcome,
  InterviewStatus,
  InterviewType,
  JobApplication,
  PipelineStageConfig,
} from '../types/platform';

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const CandidateDetailsPage: React.FC = () => {
  const { applicationId } = useParams<{ applicationId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [app, setApp] = useState<JobApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // HR Notes
  const [hrNotesDraft, setHrNotesDraft] = useState('');
  const [notesDirty, setNotesDirty] = useState(false);

  // Resume preview state
  const [resumePreviewUrl, setResumePreviewUrl] = useState<string | null>(null);
  const [resumePreviewMime, setResumePreviewMime] = useState<string>('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Schedule interview inline form
  const [showInterviewForm, setShowInterviewForm] = useState(false);
  const [intTitle, setIntTitle] = useState('Technical Interview Round 1');
  const [intType, setIntType] = useState<InterviewType>('TECHNICAL');
  const [intMode, setIntMode] = useState<InterviewMode>('ONLINE');
  const [intScheduledAt, setIntScheduledAt] = useState('');
  const [slotAvailable, setSlotAvailable] = useState(true);
  const [intDuration, setIntDuration] = useState(45);
  const [intInterviewer, setIntInterviewer] = useState('');
  const [intInterviewerEmail, setIntInterviewerEmail] = useState('');
  const [intMeetingLink, setIntMeetingLink] = useState('');
  const [intLocation, setIntLocation] = useState('');
  const [intInstructions, setIntInstructions] = useState('');

  // Interview feedback inline form
  const [feedbackInterviewId, setFeedbackInterviewId] = useState<string | null>(null);
  const [fbStatus, setFbStatus] = useState<InterviewStatus>('COMPLETED');
  const [fbOutcome, setFbOutcome] = useState<InterviewOutcome>('PASSED');
  const [fbRating, setFbRating] = useState<number>(8);
  const [fbText, setFbText] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Flexible pipeline editor state
  const [editingPipeline, setEditingPipeline] = useState(false);
  const [draftPipeline, setDraftPipeline] = useState<PipelineStageConfig[]>(DEFAULT_PIPELINE_STAGES);
  const [savingPipeline, setSavingPipeline] = useState(false);

  const pipelineStages = useMemo(() => {
    if (app?.pipelineStages && app.pipelineStages.length > 0) {
      return app.pipelineStages;
    }
    return DEFAULT_PIPELINE_STAGES;
  }, [app]);

  const currentStageIndex = useMemo(() => {
    if (!app) return -1;
    if (app.currentStageKey) {
      const byKey = pipelineStages.findIndex((s) => s.key === app.currentStageKey);
      if (byKey !== -1) return byKey;
    }
    return pipelineStages.findIndex((s) => s.mappedStage === app.stage);
  }, [app, pipelineStages]);

  const currentStageConfig = currentStageIndex >= 0 ? pipelineStages[currentStageIndex] : null;
  const nextStageConfig =
    currentStageIndex >= 0 && currentStageIndex + 1 < pipelineStages.length
      ? pipelineStages[currentStageIndex + 1]
      : null;

  const currentStageInterviewStatus = useMemo(() => {
    if (!app || app.stage !== 'INTERVIEW') return null;
    const stageKey = currentStageConfig?.key;
    const stageInterviews = (app.interviews || []).filter(
      (iv) => !iv.stageKey || !stageKey || iv.stageKey === stageKey
    );
    const hasPassed = stageInterviews.some(
      (iv) => iv.status === 'COMPLETED' && Boolean(iv.feedback?.trim()) && iv.outcome !== 'FAILED'
    );
    if (hasPassed) return { eligible: true, label: 'Interview Completed & Passed — Eligible to Advance', tone: 'emerald' as const };
    const hasFailed = stageInterviews.some((iv) => iv.status === 'COMPLETED' && iv.outcome === 'FAILED');
    if (hasFailed) return { eligible: false, label: 'Interview Failed — Candidate cannot advance without passing a new interview', tone: 'red' as const };
    const active = stageInterviews.find((iv) => iv.status === 'SCHEDULED' || iv.status === 'IN_PROGRESS' || iv.status === 'RESCHEDULED');
    if (active) return { eligible: false, label: `Interview ${active.status.replace(/_/g, ' ')} — Mark as Completed with Passed evaluation to advance`, tone: 'amber' as const };
    const noShow = stageInterviews.some((iv) => iv.status === 'NO_SHOW');
    if (noShow) return { eligible: false, label: 'Candidate marked No Show — Reschedule & complete an interview to advance', tone: 'red' as const };
    const cancelled = stageInterviews.some((iv) => iv.status === 'CANCELLED');
    if (cancelled) return { eligible: false, label: 'Interview Cancelled — Schedule & complete a new interview to advance', tone: 'red' as const };
    return { eligible: false, label: 'Interview Required — Schedule an interview for this stage to proceed', tone: 'indigo' as const };
  }, [app, currentStageConfig]);

  const handleSavePipeline = async () => {
    if (!app) return;
    setSavingPipeline(true);
    try {
      await platformApi.updateJobPipeline(app.jobId, draftPipeline);
      setEditingPipeline(false);
      setToast({ type: 'success', text: 'Selection process pipeline updated for this job' });
      await loadApplication();
    } catch {
      setToast({ type: 'error', text: 'Failed to update selection pipeline' });
    } finally {
      setSavingPipeline(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!app) return;
    setDeleting(true);
    try {
      await platformApi.deleteApplication(app.id);
      navigate('/dashboard/hr?tab=hiring.applications', { replace: true });
    } catch {
      setToast({ type: 'error', text: 'Failed to delete candidate application' });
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

  const loadApplication = useCallback(async () => {
    if (!applicationId) return;
    setLoading(true);
    setError(null);
    try {
      const [mods, appData] = await Promise.all([
        platformApi.listOwnCompanyModules(),
        platformApi.getCompanyApplication(applicationId),
      ]);
      setCompanyModules(mods);
      setApp(appData);
      setHrNotesDraft(appData.hrNotes || '');
      setNotesDirty(false);
    } catch {
      setError('Unable to load candidate application details. It may not exist or you may lack permission.');
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void loadApplication();
  }, [loadApplication]);

  useEffect(() => {
    return () => {
      if (resumePreviewUrl) {
        URL.revokeObjectURL(resumePreviewUrl);
      }
    };
  }, [resumePreviewUrl]);

  const handleNavChange = (tabId: string) => {
    if (tabId === 'dashboard') {
      navigate('/dashboard/hr');
    } else {
      navigate(`/dashboard/hr?tab=${encodeURIComponent(tabId)}`);
    }
  };

  const currentNotes = notesDirty ? hrNotesDraft : app?.hrNotes || '';

  const handleStageTransition = async (nextStage: ApplicationStage, stageKey?: string) => {
    if (!app) return;
    setBusy(true);
    try {
      const updated = await platformApi.updateApplicationStage(app.id, nextStage, currentNotes, stageKey);
      setNotesDirty(false);
      const stageLabel =
        updated.pipelineStages?.find((s) => s.key === updated.currentStageKey)?.label ||
        (stageKey ? stageKey.replace(/_/g, ' ') : nextStage);
      if (nextStage === 'INTERVIEW') {
        setIntTitle(stageLabel);
        setShowInterviewForm(true);
        setToast({
          type: 'success',
          text: `${app.candidateName} moved to ${stageLabel}. Please schedule the interview below.`,
        });
      } else {
        setToast({ type: 'success', text: `${app.candidateName} moved to ${stageLabel}` });
      }
      await loadApplication();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || `Unable to move candidate to ${nextStage}` });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!app) return;
    setBusy(true);
    try {
      await platformApi.updateApplicationStage(app.id, app.stage, currentNotes);
      setNotesDirty(false);
      setToast({ type: 'success', text: 'HR notes saved' });
      await loadApplication();
    } catch {
      setToast({ type: 'error', text: 'Failed to save HR notes' });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadResume = async () => {
    if (!app) return;
    try {
      const blob = await platformApi.downloadApplicationResume(app.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = app.resumeFilename || `${app.candidateName.replace(/\s+/g, '_')}_resume.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download candidate resume' });
    }
  };

  const handleToggleViewResume = async () => {
    if (!app) return;
    if (resumePreviewUrl) {
      URL.revokeObjectURL(resumePreviewUrl);
      setResumePreviewUrl(null);
      setResumePreviewMime('');
      return;
    }

    setLoadingPreview(true);
    try {
      const rawBlob = await platformApi.downloadApplicationResume(app.id);
      const filename = (app.resumeFilename || '').toLowerCase();
      const mime = filename.endsWith('.pdf')
        ? 'application/pdf'
        : filename.endsWith('.png')
          ? 'image/png'
          : filename.endsWith('.jpg') || filename.endsWith('.jpeg')
            ? 'image/jpeg'
            : app.resumeContentType || rawBlob.type || 'application/octet-stream';
      const typedBlob = new Blob([rawBlob], { type: mime });
      const objectUrl = URL.createObjectURL(typedBlob);
      setResumePreviewMime(mime);
      setResumePreviewUrl(objectUrl);
    } catch {
      setToast({ type: 'error', text: 'Failed to load candidate resume for preview' });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !intScheduledAt) return;
    setBusy(true);
    try {
      await platformApi.scheduleInterview({
        applicationId: app.id,
        title: intTitle,
        interviewType: intType,
        interviewMode: intMode,
        scheduledAt: new Date(intScheduledAt).toISOString(),
        durationMinutes: intDuration,
        interviewerName: intInterviewer || undefined,
        interviewerEmail: intInterviewerEmail || undefined,
        meetingLink: intMode === 'ONLINE' ? intMeetingLink || undefined : undefined,
        location: intMode === 'OFFLINE' ? intLocation || undefined : undefined,
        instructions: intInstructions || undefined,
        stageKey: currentStageConfig?.key,
      });
      setShowInterviewForm(false);
      setIntInterviewer('');
      setIntInterviewerEmail('');
      setIntMeetingLink('');
      setIntLocation('');
      setIntInstructions('');
      setToast({ type: 'success', text: `Interview scheduled for ${app.candidateName}` });
      await loadApplication();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({
        type: 'error',
        text: msg || 'Failed to schedule interview. Ensure candidate is in an active stage and not duplicated.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRecordFeedback = async (e: React.FormEvent, interviewId: string) => {
    e.preventDefault();
    setBusy(true);
    try {
      await platformApi.recordInterviewFeedback(
        interviewId,
        fbStatus,
        fbText,
        fbRating,
        fbStatus === 'COMPLETED' ? fbOutcome : undefined
      );
      setFeedbackInterviewId(null);
      setFbText('');
      setToast({ type: 'success', text: 'Interview feedback recorded' });
      await loadApplication();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to record interview feedback' });
    } finally {
      setBusy(false);
    }
  };

  const canManageApplications = hasPerm('hiring.applications.manage');
  const canManageInterviews = hasPerm('hiring.interviews.manage');
  const canSendOffers = hasPerm('hiring.offers.send');

  const isPdfPreview =
    resumePreviewMime === 'application/pdf' ||
    (app?.resumeFilename || '').toLowerCase().endsWith('.pdf');
  const isImagePreview =
    resumePreviewMime.startsWith('image/') ||
    /\.(png|jpe?g)$/i.test(app?.resumeFilename || '');

  return (
    <AppShell
      title="Candidate Application Details"
      subtitle={`Role: ${user?.roles.join(', ') || 'Member'} · Application Tracking (ATS)`}
      navItems={navItems}
      activeTab="hiring.applications"
      onTabChange={handleNavChange}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=hiring.applications')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Applications
          </button>

          {app && canManageApplications && (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Candidate
            </button>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-4 animate-pulse">
            <div className="h-6 w-36 bg-slate-200 rounded" />
            <div className="h-8 w-64 bg-slate-200 rounded" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="h-14 bg-slate-100 rounded-lg" />
              <div className="h-14 bg-slate-100 rounded-lg" />
            </div>
            <div className="h-32 bg-slate-100 rounded-lg" />
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="bg-white rounded-xl border border-red-200 p-6 flex items-start gap-3 text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">Failed to load candidate details</div>
              <div className="text-xs text-red-600 mt-1">{error}</div>
            </div>
          </div>
        )}

        {/* Candidate Details Content */}
        {!loading && !error && app && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    title={app.id}
                    className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200"
                  >
                    {formatCandidateCode(app.id)}
                  </span>
                  <span
                    className={`px-3 py-0.5 rounded-full text-xs font-semibold ${STAGE_BADGE_CLASSES[app.stage]}`}
                  >
                    {app.stage}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-base shrink-0">
                    {app.candidateName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{app.candidateName}</h2>
                    <p className="text-xs text-slate-500">
                      Applied on {formatDisplayDate(app.appliedAt)} · System ID:{' '}
                      <span className="font-mono">{app.id}</span>
                    </p>
                  </div>
                </div>

                {app.candidateHeadline && (
                  <p className="text-sm text-slate-700 pt-1">{app.candidateHeadline}</p>
                )}
              </div>

              {/* Linked Job Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 min-w-[220px]">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Applied Position
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-brand-600 shrink-0" />
                  <span className="text-sm font-semibold text-slate-900">{app.jobTitle}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-600">{formatJobCode(app.jobId)}</span>
                  <Link
                    to={`/dashboard/hr/jobs/${app.jobId}`}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    View Job →
                  </Link>
                </div>
              </div>
            </div>

            {/* Visual Selection Pipeline Stepper (Flexible & Editable) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Selection Process Pipeline
                  {currentStageConfig && app.stage !== 'REJECTED' && (
                    <span className="ml-2 text-brand-700 font-semibold normal-case">
                      (Current: {currentStageConfig.label})
                    </span>
                  )}
                </div>
                {canManageApplications && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!editingPipeline) {
                        setDraftPipeline(pipelineStages.map((s) => ({ ...s })));
                      }
                      setEditingPipeline((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                  >
                    <Pencil className="h-3 w-3" />
                    {editingPipeline ? 'Close Editor' : 'Customize Pipeline'}
                  </button>
                )}
              </div>

              {editingPipeline ? (
                <div className="space-y-3">
                  <PipelineBuilder stages={draftPipeline} onChange={setDraftPipeline} />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={savingPipeline}
                      onClick={() => setEditingPipeline(false)}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingPipeline}
                      onClick={() => void handleSavePipeline()}
                      className="px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {savingPipeline ? 'Saving...' : 'Save Pipeline'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {pipelineStages.map((st, idx) => {
                    const isRejected = app.stage === 'REJECTED';
                    const isCompleted = !isRejected && currentStageIndex > idx;
                    const isCurrent = !isRejected && currentStageIndex === idx;
                    return (
                      <React.Fragment key={st.key}>
                        {idx > 0 && <ArrowRight className="h-3 w-3 text-slate-300" />}
                        <button
                          type="button"
                          disabled={!canManageApplications || busy || app.stage === 'HIRED'}
                          onClick={() => {
                            if (canManageApplications && !isCurrent && app.stage !== 'HIRED') {
                              void handleStageTransition(st.mappedStage, st.key);
                            }
                          }}
                          title={canManageApplications ? `Move candidate to ${st.label}` : st.label}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                            isCurrent
                              ? 'bg-brand-600 text-white font-semibold'
                              : isCompleted
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          } disabled:cursor-default`}
                        >
                          {st.label}
                        </button>
                      </React.Fragment>
                    );
                  })}
                  {app.stage === 'REJECTED' && (
                    <span className="ml-2 px-2.5 py-1 rounded-md text-xs font-semibold bg-red-100 text-red-700">
                      Rejected
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Full Candidate Profile */}
            <div className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Full Candidate Profile
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                {/* Contact & Basic Info */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Contact & Location
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                    <span className="truncate">{app.candidateEmail}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>{app.candidatePhone || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700">
                    <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>{app.candidateLocation || 'Location not specified'}</span>
                  </div>
                  {app.candidateLinkedinUrl && (
                    <div className="flex items-center gap-2">
                      <ExternalLink className="h-4 w-4 text-brand-600 shrink-0" />
                      <a
                        href={app.candidateLinkedinUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-brand-600 hover:underline truncate text-xs font-medium"
                      >
                        {app.candidateLinkedinUrl}
                      </a>
                    </div>
                  )}
                </div>

                {/* Professional Information */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Professional Information
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Current Role: </span>
                    {app.candidateCurrentDesignation || 'Not specified'}
                    {app.candidateCurrentCompany ? ` at ${app.candidateCurrentCompany}` : ''}
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Preferred Role: </span>
                    {app.candidatePreferredRole || 'Not specified'}
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Experience: </span>
                    {app.candidateExperienceYears !== undefined && app.candidateExperienceYears !== null
                      ? `${app.candidateExperienceYears} yrs total`
                      : 'Total not specified'}
                    {app.candidateRelevantExperienceYears !== undefined &&
                    app.candidateRelevantExperienceYears !== null
                      ? ` · ${app.candidateRelevantExperienceYears} yrs relevant`
                      : ''}
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Employment Preference: </span>
                    {app.candidateEmploymentTypePreference
                      ? app.candidateEmploymentTypePreference.replace(/_/g, ' ')
                      : 'Not specified'}
                  </div>
                </div>

                {/* Compensation & Availability */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Salary & Availability
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Current CTC: </span>
                    {app.candidateCurrentCtc !== undefined && app.candidateCurrentCtc !== null
                      ? app.candidateCurrentCtc
                      : 'Not specified'}
                    {' · '}
                    <span className="text-xs font-semibold text-slate-500">Expected CTC: </span>
                    {app.candidateExpectedCtc !== undefined && app.candidateExpectedCtc !== null
                      ? app.candidateExpectedCtc
                      : 'Not specified'}
                    {app.candidateCtcNegotiable !== undefined &&
                      app.candidateCtcNegotiable !== null &&
                      ` (${app.candidateCtcNegotiable ? 'Negotiable' : 'Non-negotiable'})`}
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Notice Period: </span>
                    {app.candidateNoticePeriod
                      ? app.candidateNoticePeriod.replace(/_/g, ' ')
                      : 'Not specified'}
                    {app.candidateServingNoticePeriod ? ' (Currently Serving)' : ''}
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Earliest Joining Date: </span>
                    {app.candidateEarliestJoiningDate || 'Not specified'}
                  </div>
                </div>

                {/* Education & Certifications */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Education & Certifications
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Qualification: </span>
                    {app.candidateEducationalQualification || 'Not specified'}
                    {app.candidateSpecialization ? ` (${app.candidateSpecialization})` : ''}
                  </div>
                  <div className="text-slate-700">
                    <span className="text-xs font-semibold text-slate-500">Certifications: </span>
                    {app.candidateCertifications || 'None listed'}
                  </div>
                </div>
              </div>
            </div>

            {/* Skills & Summary */}
            {(app.candidatePrimarySkills || app.candidateSkills || app.candidateSummary) && (
              <div className="space-y-3">
                {app.candidatePrimarySkills && (
                  <div>
                    <div className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Primary Skills</div>
                    <div className="flex flex-wrap gap-1.5">
                      {app.candidatePrimarySkills
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((skill, idx) => (
                          <span
                            key={`p-${skill}-${idx}`}
                            className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100 text-xs font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
                {app.candidateSkills && (
                  <div>
                    <div className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Technical Skills</div>
                    <div className="flex flex-wrap gap-1.5">
                      {app.candidateSkills
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .map((skill, idx) => (
                          <span
                            key={`${skill}-${idx}`}
                            className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
                {app.candidateSummary && (
                  <div>
                    <div className="text-xs font-semibold text-slate-500 uppercase mb-1">Profile Summary</div>
                    <p className="text-sm text-slate-700 whitespace-pre-line">{app.candidateSummary}</p>
                  </div>
                )}
              </div>
            )}

            {/* Submitted Application Form Details (Education, Experience, Certificates, etc.) */}
            {app.formResponses && Object.keys(app.formResponses).length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500 uppercase">
                  Application Form Responses (Education, Experience & Custom Questions)
                </div>
                <div className="grid grid-cols-1 gap-2.5 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  {(app.applicationFormFields && app.applicationFormFields.length > 0
                    ? app.applicationFormFields.map((f) => ({
                        key: f.key,
                        label: f.label,
                        value: app.formResponses?.[f.key],
                      }))
                    : Object.entries(app.formResponses).map(([key, value]) => ({
                        key,
                        label: key.replace(/_/g, ' '),
                        value,
                      }))
                  )
                    .filter((item) => item.value && item.value.trim() !== '')
                    .map((item) => (
                      <div key={item.key} className="bg-white p-3 rounded-lg border border-slate-200/80">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                          {item.label}
                        </div>
                        <div className="text-sm text-slate-800 whitespace-pre-line">{item.value}</div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Cover Letter */}
            {app.coverLetter && (
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase mb-1">Cover Letter</div>
                <div className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-100 whitespace-pre-line">
                  {app.coverLetter}
                </div>
              </div>
            )}

            {/* Resume / CV (View + Download) */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-500 uppercase">Resume / CV</div>
              {app.hasUploadedResume || app.resumeSnapshotUrl ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-5 w-5 text-brand-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {app.resumeFilename || 'Candidate Resume'}
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                          {app.resumeSizeBytes && <span>{formatFileSize(app.resumeSizeBytes)}</span>}
                          {app.resumeUploadedAt && (
                            <span>· Uploaded {new Date(app.resumeUploadedAt).toLocaleString()}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {app.hasUploadedResume && (
                        <>
                          <button
                            type="button"
                            disabled={loadingPreview}
                            onClick={() => void handleToggleViewResume()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 text-xs font-semibold transition"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {loadingPreview ? 'Loading...' : 'View Resume'}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDownloadResume()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 transition"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </button>
                        </>
                      )}

                      {app.resumeSnapshotUrl && (
                        <a
                          href={app.resumeSnapshotUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Open Resume Link
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">No resume uploaded or linked by candidate.</div>
              )}
            </div>

            {/* HR Screening / Interview Notes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" /> HR Screening & Evaluation Notes
                </label>
                {canManageApplications && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveNotes()}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Save Notes
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                disabled={!canManageApplications}
                value={currentNotes}
                onChange={(e) => {
                  setHrNotesDraft(e.target.value);
                  setNotesDirty(true);
                }}
                placeholder="Add screening observations, interview notes, or rejection reason..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            {/* Flexible Selection Workflow Actions */}
            {canManageApplications && (
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Next Step in Selection Workflow
                </div>

                {currentStageInterviewStatus && (
                  <div
                    className={`text-xs px-3 py-2 rounded-lg border font-medium ${
                      currentStageInterviewStatus.tone === 'emerald'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : currentStageInterviewStatus.tone === 'red'
                          ? 'bg-red-50 text-red-800 border-red-200'
                          : currentStageInterviewStatus.tone === 'amber'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    }`}
                  >
                    {currentStageInterviewStatus.label}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {nextStageConfig &&
                    nextStageConfig.mappedStage !== 'OFFERED' &&
                    app.stage !== 'OFFERED' &&
                    app.stage !== 'HIRED' &&
                    app.stage !== 'REJECTED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleStageTransition(nextStageConfig.mappedStage, nextStageConfig.key)
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50"
                      >
                        <ArrowRight className="h-3.5 w-3.5" /> Advance to: {nextStageConfig.label}
                      </button>
                    )}

                  {app.stage === 'INTERVIEW' && canManageInterviews && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (!showInterviewForm && currentStageConfig) {
                          setIntTitle(currentStageConfig.label);
                        }
                        setShowInterviewForm((v) => !v);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100"
                    >
                      <Calendar className="h-3.5 w-3.5" />{' '}
                      {showInterviewForm ? 'Cancel Scheduling' : 'Schedule Interview Round'}
                    </button>
                  )}

                  {app.stage === 'SELECTED' && canSendOffers && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/dashboard/hr/offers/new?applicationId=${encodeURIComponent(app.id)}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      <Award className="h-3.5 w-3.5" /> Generate Offer Letter
                    </button>
                  )}

                  {app.stage !== 'HIRED' && app.stage !== 'REJECTED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStageTransition('REJECTED', 'rejected')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}

                  {app.stage === 'OFFERED' && (
                    <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg">
                      Offer sent ({app.offerStatus || 'PENDING'}). Awaiting candidate response.
                    </div>
                  )}

                  {app.stage === 'HIRED' && (
                    <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg font-medium">
                      Candidate accepted the offer{app.offer?.respondedAt ? ` on ${formatDisplayDate(app.offer.respondedAt)}` : ''} and was hired. Onboarding has been initiated.
                    </div>
                  )}

                  {app.stage === 'REJECTED' && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg space-y-1">
                      <div className="font-semibold">
                        {app.offer && (app.offer.status === 'REJECTED' || app.offer.status === 'DECLINED')
                          ? `Candidate rejected the offer${app.offer.respondedAt ? ` on ${formatDisplayDate(app.offer.respondedAt)}` : ''}.`
                          : 'Application rejected.'}
                      </div>
                      {app.offer?.rejectionReason && (
                        <div>
                          <span className="font-semibold">Offer Rejection Reason:</span> {app.offer.rejectionReason}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Inline Schedule Interview Form */}
            {showInterviewForm && app.stage === 'INTERVIEW' && (
              <form
                onSubmit={handleScheduleInterview}
                className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3"
              >
                <div className="text-sm font-semibold text-indigo-950">Schedule Interview Round</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={intTitle}
                    onChange={(e) => setIntTitle(e.target.value)}
                    placeholder="Interview Title (e.g. Technical Round 1)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                  <select
                    value={intType}
                    onChange={(e) => setIntType(e.target.value as InterviewType)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="SCREENING">Screening</option>
                    <option value="TECHNICAL">Technical</option>
                    <option value="HR">HR</option>
                    <option value="FINAL">Final</option>
                  </select>
                  <select
                    value={intMode}
                    onChange={(e) => setIntMode(e.target.value as InterviewMode)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="ONLINE">Online (Video Call)</option>
                    <option value="OFFLINE">Offline (In-Person)</option>
                  </select>
                  <div className="md:col-span-2">
                    <DateAnd12HourTimeInput
                      required
                      value={intScheduledAt}
                      onChange={setIntScheduledAt}
                      dateLabel="Interview Date *"
                      timeLabel="Interview Time *"
                    />
                    <div className="mt-2">
                      <InterviewConflictBanner
                        scheduledAt={intScheduledAt}
                        durationMinutes={intDuration}
                        interviewerName={intInterviewer}
                        interviewerEmail={intInterviewerEmail}
                        onSelectSlot={setIntScheduledAt}
                        onAvailabilityChange={setSlotAvailable}
                      />
                    </div>
                  </div>
                  <NumericInput
                    min={15}
                    max={240}
                    value={intDuration}
                    onChangeValue={(num) => setIntDuration(num ?? 45)}
                    placeholder="Duration (minutes)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                  <input
                    value={intInterviewer}
                    onChange={(e) => setIntInterviewer(e.target.value)}
                    placeholder="Interviewer Name"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                  <input
                    type="email"
                    value={intInterviewerEmail}
                    onChange={(e) => setIntInterviewerEmail(e.target.value)}
                    placeholder="Interviewer Email (optional)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                  {intMode === 'ONLINE' ? (
                    <input
                      type="url"
                      value={intMeetingLink}
                      onChange={(e) => setIntMeetingLink(e.target.value)}
                      placeholder="Meeting Link (optional)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    />
                  ) : (
                    <input
                      value={intLocation}
                      onChange={(e) => setIntLocation(e.target.value)}
                      placeholder="Physical Location (Building, Room)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    />
                  )}
                </div>
                <textarea
                  rows={2}
                  value={intInstructions}
                  onChange={(e) => setIntInstructions(e.target.value)}
                  placeholder="Interview instructions & notes (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                />
                <button
                  type="submit"
                  disabled={busy || !slotAvailable}
                  className="rounded-lg bg-indigo-600 text-white text-xs font-semibold px-4 py-2 hover:bg-indigo-700 disabled:opacity-50"
                >
                  Confirm Interview Schedule
                </button>
              </form>
            )}

            {/* Interview History & Feedback */}
            {app.interviews && app.interviews.length > 0 && (
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Interview Rounds ({app.interviews.length})
                </div>
                {app.interviews.map((iv) => (
                  <div key={iv.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {formatInterviewCode(iv.id)}
                          </span>
                          <span className="font-semibold text-sm text-slate-900">{iv.title}</span>
                        </div>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-1">
                          <span>{iv.interviewMode === 'OFFLINE' ? 'Offline' : 'Online'}</span>
                          <span>· {iv.interviewType}</span>
                          <span>· {new Date(iv.scheduledAt).toLocaleString()}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {iv.durationMinutes}m
                          </span>
                          {iv.interviewerName && <span>· Interviewer: {iv.interviewerName}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {iv.rating && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-xs font-semibold">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {iv.rating}/10
                          </span>
                        )}
                        {iv.outcome && (
                          <span
                            className={`px-2 py-0.5 rounded-full border text-xs font-semibold ${
                              iv.outcome === 'PASSED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-red-50 text-red-700 border-red-200'
                            }`}
                          >
                            {iv.outcome}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full border text-xs font-semibold ${INTERVIEW_STATUS_STYLES[iv.status]}`}
                        >
                          {iv.status}
                        </span>
                        <Link
                          to={`/dashboard/hr/interviews/${iv.id}`}
                          className="text-xs font-semibold text-brand-600 hover:underline ml-1"
                        >
                          View →
                        </Link>
                      </div>
                    </div>

                    {iv.feedback && (
                      <p className="text-xs text-slate-700 bg-white p-2.5 rounded border border-slate-100">
                        {iv.feedback}
                      </p>
                    )}

                    {canManageInterviews && feedbackInterviewId !== iv.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackInterviewId(iv.id);
                          setFbStatus(iv.status === 'SCHEDULED' || iv.status === 'RESCHEDULED' ? 'COMPLETED' : iv.status);
                          setFbOutcome(iv.outcome || 'PASSED');
                          setFbRating(iv.rating || 8);
                          setFbText(iv.feedback || '');
                        }}
                        className="text-xs font-semibold text-brand-600 hover:underline"
                      >
                        {iv.feedback ? 'Update Feedback' : 'Record Feedback'}
                      </button>
                    )}

                    {feedbackInterviewId === iv.id && (
                      <form onSubmit={(e) => void handleRecordFeedback(e, iv.id)} className="space-y-2 pt-2">
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={fbStatus}
                            onChange={(e) => setFbStatus(e.target.value as InterviewStatus)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                          >
                            <option value="COMPLETED">Completed</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="NO_SHOW">No Show</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                          {fbStatus === 'COMPLETED' && (
                            <select
                              value={fbOutcome}
                              onChange={(e) => setFbOutcome(e.target.value as InterviewOutcome)}
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                            >
                              <option value="PASSED">Outcome: Passed (Eligible to Advance)</option>
                              <option value="FAILED">Outcome: Failed (Do Not Advance)</option>
                            </select>
                          )}
                          <select
                            value={fbRating}
                            onChange={(e) => setFbRating(Number(e.target.value))}
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                          >
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => (
                              <option key={r} value={r}>
                                Rating: {r}/10
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          required
                          rows={2}
                          value={fbText}
                          onChange={(e) => setFbText(e.target.value)}
                          placeholder="Interview evaluation & recommendation..."
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={busy}
                            className="px-3 py-1 rounded bg-brand-600 text-white text-xs font-semibold"
                          >
                            Save Feedback
                          </button>
                          <button
                            type="button"
                            onClick={() => setFeedbackInterviewId(null)}
                            className="px-3 py-1 rounded bg-slate-200 text-slate-700 text-xs font-semibold"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Professional Resume Preview Modal Popup with Blurred Backdrop */}
      {resumePreviewUrl && app && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 sm:p-6"
          onClick={() => void handleToggleViewResume()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resume Preview"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {app.candidateName} — {app.resumeFilename || 'Resume'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {formatCandidateCode(app.id)}
                    {app.resumeSizeBytes ? ` · ${formatFileSize(app.resumeSizeBytes)}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {(isPdfPreview || isImagePreview) && (
                  <a
                    href={resumePreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in Tab
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownloadResume()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleViewResume()}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 bg-slate-100 overflow-hidden">
              {isPdfPreview ? (
                <iframe
                  src={resumePreviewUrl}
                  title="Candidate Resume Preview"
                  className="w-full h-full bg-white border-0"
                />
              ) : isImagePreview ? (
                <div className="h-full w-full flex items-center justify-center p-6 overflow-auto bg-slate-900/5">
                  <img
                    src={resumePreviewUrl}
                    alt={app.resumeFilename || 'Candidate Document Preview'}
                    className="max-h-full max-w-full object-contain rounded-lg shadow-sm bg-white"
                  />
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4 bg-white">
                  <div className="h-14 w-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                    <FileText className="h-7 w-7" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Preview unavailable for this file format
                    </h4>
                    <p className="text-xs text-slate-500">
                      Inline browser preview is supported for PDF documents. Download{' '}
                      <span className="font-mono text-slate-700">{app.resumeFilename}</span> to view it on your device.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDownloadResume()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Original File
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={showDeleteModal}
        title="Delete Candidate Application"
        message={
          app
            ? `Are you sure you really want to delete ${app.candidateName} (${formatCandidateCode(app.id)})? This will remove the application and any linked interviews.`
            : ''
        }
        confirmLabel="Delete Candidate"
        busy={deleting}
        onCancel={() => setShowDeleteModal(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AppShell>
  );
};
