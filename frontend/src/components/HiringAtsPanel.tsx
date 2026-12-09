import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  XCircle,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  Download,
  ExternalLink,
  Calendar,
  Star,
  Clock,
  ArrowRight,
  Search,
  Award,
  MessageSquare,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import type {
  ApplicationStage,
  InterviewStatus,
  InterviewType,
  JobApplication,
  JobOpening,
} from '../types/platform';

interface HiringAtsPanelProps {
  jobs: JobOpening[];
  applications: JobApplication[];
  canManageApplications: boolean;
  canManageInterviews: boolean;
  canSendOffers: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onNavigateToOffer: (applicationId: string, jobTitle: string) => void;
}

const WORKFLOW_STAGES: { key: ApplicationStage; label: string }[] = [
  { key: 'APPLIED', label: 'Applied' },
  { key: 'SCREENING', label: 'Screening' },
  { key: 'INTERVIEW', label: 'Interview' },
  { key: 'SELECTED', label: 'Selected' },
  { key: 'OFFERED', label: 'Offered' },
  { key: 'HIRED', label: 'Hired' },
];

const STAGE_BADGE_CLASSES: Record<ApplicationStage, string> = {
  APPLIED: 'bg-slate-100 text-slate-700',
  SCREENING: 'bg-blue-50 text-blue-700 border border-blue-200',
  INTERVIEW: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  SELECTED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  OFFERED: 'bg-amber-50 text-amber-700 border border-amber-200',
  HIRED: 'bg-emerald-600 text-white',
  REJECTED: 'bg-red-50 text-red-700 border border-red-200',
};

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const HiringAtsPanel: React.FC<HiringAtsPanelProps> = ({
  jobs,
  applications,
  canManageApplications,
  canManageInterviews,
  canSendOffers,
  onRefresh,
  onNotify,
  onNavigateToOffer,
}) => {
  const [selectedJobId, setSelectedJobId] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<ApplicationStage | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [hrNotesDraft, setHrNotesDraft] = useState<string>('');
  const [notesDirtyForId, setNotesDirtyForId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Schedule interview inline form state
  const [showInterviewForm, setShowInterviewForm] = useState(false);
  const [intTitle, setIntTitle] = useState('Technical Interview Round 1');
  const [intType, setIntType] = useState<InterviewType>('TECHNICAL');
  const [intScheduledAt, setIntScheduledAt] = useState('');
  const [intDuration, setIntDuration] = useState(45);
  const [intInterviewer, setIntInterviewer] = useState('');
  const [intMeetingLink, setIntMeetingLink] = useState('');

  // Interview feedback inline form state
  const [feedbackInterviewId, setFeedbackInterviewId] = useState<string | null>(null);
  const [fbStatus, setFbStatus] = useState<InterviewStatus>('COMPLETED');
  const [fbRating, setFbRating] = useState<number>(4);
  const [fbText, setFbText] = useState('');

  const applicationsForRole = useMemo(() => {
    if (selectedJobId === 'ALL') return applications;
    return applications.filter((a) => a.jobId === selectedJobId);
  }, [applications, selectedJobId]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: applicationsForRole.length };
    for (const st of [...WORKFLOW_STAGES.map((s) => s.key), 'REJECTED' as ApplicationStage]) {
      counts[st] = 0;
    }
    for (const app of applicationsForRole) {
      counts[app.stage] = (counts[app.stage] || 0) + 1;
    }
    return counts;
  }, [applicationsForRole]);

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applicationsForRole.filter((a) => {
      if (stageFilter !== 'ALL' && a.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        a.candidateName.toLowerCase().includes(q) ||
        a.candidateEmail.toLowerCase().includes(q) ||
        (a.candidateSkills || '').toLowerCase().includes(q) ||
        (a.candidateHeadline || '').toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q)
      );
    });
  }, [applicationsForRole, stageFilter, searchQuery]);

  const selectedApp = useMemo(() => {
    if (filteredApplications.length === 0) return null;
    return filteredApplications.find((a) => a.id === selectedAppId) || filteredApplications[0];
  }, [filteredApplications, selectedAppId]);

  const currentNotes =
    selectedApp && notesDirtyForId === selectedApp.id ? hrNotesDraft : selectedApp?.hrNotes || '';

  const selectApplication = (app: JobApplication) => {
    setSelectedAppId(app.id);
    setHrNotesDraft(app.hrNotes || '');
    setNotesDirtyForId(null);
    setShowInterviewForm(false);
    setFeedbackInterviewId(null);
  };

  const handleStageTransition = async (app: JobApplication, nextStage: ApplicationStage) => {
    setBusy(true);
    try {
      await platformApi.updateApplicationStage(app.id, nextStage, currentNotes);
      setNotesDirtyForId(null);
      onNotify('success', `${app.candidateName} moved to ${nextStage}`);
      await onRefresh();
    } catch {
      onNotify('error', `Unable to move candidate to ${nextStage}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async (app: JobApplication) => {
    setBusy(true);
    try {
      await platformApi.updateApplicationStage(app.id, app.stage, currentNotes);
      setNotesDirtyForId(null);
      onNotify('success', 'HR notes saved');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to save HR notes');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadResume = async (app: JobApplication) => {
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
      onNotify('error', 'Failed to download candidate resume');
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !intScheduledAt) return;
    setBusy(true);
    try {
      await platformApi.scheduleInterview({
        applicationId: selectedApp.id,
        title: intTitle,
        interviewType: intType,
        scheduledAt: new Date(intScheduledAt).toISOString(),
        durationMinutes: intDuration,
        interviewerName: intInterviewer || undefined,
        meetingLink: intMeetingLink || undefined,
      });
      setShowInterviewForm(false);
      setIntInterviewer('');
      setIntMeetingLink('');
      onNotify('success', `Interview scheduled for ${selectedApp.candidateName}`);
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to schedule interview. Ensure candidate is in INTERVIEW stage.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordFeedback = async (e: React.FormEvent, interviewId: string) => {
    e.preventDefault();
    setBusy(true);
    try {
      await platformApi.recordInterviewFeedback(interviewId, fbStatus, fbText, fbRating);
      setFeedbackInterviewId(null);
      setFbText('');
      onNotify('success', 'Interview feedback recorded');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to record interview feedback');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Applications Received Per Role */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-brand-600" /> Applications Received by Role
          </h2>
          <span className="text-xs text-slate-500">
            {jobs.length} roles · {applications.length} total applications
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedJobId('ALL');
              setStageFilter('ALL');
            }}
            className={`text-left p-3.5 rounded-xl border transition ${
              selectedJobId === 'ALL'
                ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-600'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">All Roles</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-brand-100 text-brand-700">
                {applications.length}
              </span>
            </div>
            <div className="mt-1 font-semibold text-sm text-slate-900">All Open & Closed Roles</div>
            <div className="mt-2 text-xs text-slate-500">
              {applications.filter((a) => a.stage === 'APPLIED' || a.stage === 'SCREENING').length} in screening ·{' '}
              {applications.filter((a) => a.stage === 'INTERVIEW').length} in interview
            </div>
          </button>

          {jobs.map((job) => {
            const jobApps = applications.filter((a) => a.jobId === job.id);
            const activeCount = jobApps.filter((a) => a.stage !== 'REJECTED').length;
            const interviewCount = jobApps.filter((a) => a.stage === 'INTERVIEW').length;
            const selectedCount = jobApps.filter((a) => a.stage === 'SELECTED').length;
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => {
                  setSelectedJobId(job.id);
                  setStageFilter('ALL');
                }}
                className={`text-left p-3.5 rounded-xl border transition ${
                  selectedJobId === job.id
                    ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {job.status}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-900 text-white">
                    {jobApps.length} {jobApps.length === 1 ? 'applicant' : 'applicants'}
                  </span>
                </div>
                <div className="mt-1.5 font-semibold text-sm text-slate-900 truncate" title={job.title}>
                  {job.title}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                  <span>{activeCount} active</span>
                  {interviewCount > 0 && <span className="text-indigo-600 font-medium">· {interviewCount} interview</span>}
                  {selectedCount > 0 && <span className="text-emerald-600 font-medium">· {selectedCount} selected</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Selection Process Workflow Stage Tabs & Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                stageFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({stageCounts.ALL || 0})
            </button>
            {WORKFLOW_STAGES.map((st, idx) => (
              <React.Fragment key={st.key}>
                {idx > 0 && <ArrowRight className="h-3 w-3 text-slate-300 hidden sm:inline" />}
                <button
                  type="button"
                  onClick={() => setStageFilter(st.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    stageFilter === st.key
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st.label} ({stageCounts[st.key] || 0})
                </button>
              </React.Fragment>
            ))}
            <button
              type="button"
              onClick={() => setStageFilter('REJECTED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                stageFilter === 'REJECTED'
                  ? 'bg-red-600 text-white'
                  : 'bg-red-50 text-red-700 hover:bg-red-100'
              }`}
            >
              Rejected ({stageCounts.REJECTED || 0})
            </button>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search candidate or skills..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
            />
          </div>
        </div>
      </div>

      {/* 3. Candidate List + Candidate Details & Selection Workflow */}
      {filteredApplications.length === 0 ? (
        <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          No applications match the selected role and workflow stage.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Candidate List */}
          <div className="lg:col-span-5 space-y-2.5">
            {filteredApplications.map((app) => {
              const isSelected = selectedApp?.id === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => selectApplication(app)}
                  className={`w-full text-left p-4 rounded-xl border transition space-y-2 ${
                    isSelected
                      ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{app.candidateName}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {app.candidateHeadline || app.candidateEmail}
                      </div>
                    </div>
                    <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STAGE_BADGE_CLASSES[app.stage]}`}>
                      {app.stage}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{app.jobTitle}</span>
                    {app.candidateExperienceYears !== undefined && app.candidateExperienceYears !== null && (
                      <span>· {app.candidateExperienceYears} yrs exp</span>
                    )}
                    {(app.hasUploadedResume || app.resumeSnapshotUrl) && (
                      <span className="inline-flex items-center gap-1 text-brand-600 font-medium">
                        <FileText className="h-3 w-3" /> Resume
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Candidate Details & Selection Workflow */}
          {selectedApp && (
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-6">
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm">
                      {selectedApp.candidateName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{selectedApp.candidateName}</h3>
                      <p className="text-xs text-slate-500">
                        Applied for <span className="font-semibold text-slate-700">{selectedApp.jobTitle}</span> on{' '}
                        {new Date(selectedApp.appliedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  {selectedApp.candidateHeadline && (
                    <p className="text-sm text-slate-700 pt-1">{selectedApp.candidateHeadline}</p>
                  )}
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${STAGE_BADGE_CLASSES[selectedApp.stage]}`}>
                  {selectedApp.stage}
                </span>
              </div>

              {/* Visual Selection Pipeline Stepper */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Selection Process Pipeline
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {WORKFLOW_STAGES.map((st, idx) => {
                    const currentIdx = WORKFLOW_STAGES.findIndex((x) => x.key === selectedApp.stage);
                    const isRejected = selectedApp.stage === 'REJECTED';
                    const isCompleted = !isRejected && currentIdx > idx;
                    const isCurrent = !isRejected && currentIdx === idx;
                    return (
                      <React.Fragment key={st.key}>
                        {idx > 0 && <ArrowRight className="h-3 w-3 text-slate-300" />}
                        <span
                          className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                            isCurrent
                              ? 'bg-brand-600 text-white font-semibold'
                              : isCompleted
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {st.label}
                        </span>
                      </React.Fragment>
                    );
                  })}
                  {selectedApp.stage === 'REJECTED' && (
                    <span className="ml-2 px-2.5 py-1 rounded-md text-xs font-semibold bg-red-100 text-red-700">
                      Rejected
                    </span>
                  )}
                </div>
              </div>

              {/* Candidate Contact & Profile Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2 text-slate-700">
                  <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                  <span className="truncate">{selectedApp.candidateEmail}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>{selectedApp.candidatePhone || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>{selectedApp.candidateLocation || 'Location not specified'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>
                    {selectedApp.candidateExperienceYears !== undefined && selectedApp.candidateExperienceYears !== null
                      ? `${selectedApp.candidateExperienceYears} years experience`
                      : 'Experience not specified'}
                  </span>
                </div>
                {selectedApp.candidateLinkedinUrl && (
                  <div className="sm:col-span-2 flex items-center gap-2">
                    <ExternalLink className="h-4 w-4 text-brand-600 shrink-0" />
                    <a
                      href={selectedApp.candidateLinkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-brand-600 hover:underline truncate text-xs font-medium"
                    >
                      {selectedApp.candidateLinkedinUrl}
                    </a>
                  </div>
                )}
              </div>

              {/* Skills & Summary */}
              {(selectedApp.candidateSkills || selectedApp.candidateSummary) && (
                <div className="space-y-3">
                  {selectedApp.candidateSkills && (
                    <div>
                      <div className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Skills</div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedApp.candidateSkills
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
                  {selectedApp.candidateSummary && (
                    <div>
                      <div className="text-xs font-semibold text-slate-500 uppercase mb-1">Profile Summary</div>
                      <p className="text-sm text-slate-700 whitespace-pre-line">{selectedApp.candidateSummary}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Cover Letter */}
              {selectedApp.coverLetter && (
                <div>
                  <div className="text-xs font-semibold text-slate-500 uppercase mb-1">Cover Letter</div>
                  <div className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100 whitespace-pre-line">
                    {selectedApp.coverLetter}
                  </div>
                </div>
              )}

              {/* Resume */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500 uppercase">Resume / CV</div>
                {selectedApp.hasUploadedResume || selectedApp.resumeSnapshotUrl ? (
                  <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
                    {selectedApp.hasUploadedResume && (
                      <button
                        type="button"
                        onClick={() => void handleDownloadResume(selectedApp)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download {selectedApp.resumeFilename || 'Resume'}
                        {selectedApp.resumeSizeBytes ? ` (${formatFileSize(selectedApp.resumeSizeBytes)})` : ''}
                      </button>
                    )}
                    {selectedApp.resumeSnapshotUrl && (
                      <a
                        href={selectedApp.resumeSnapshotUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open Resume Link
                      </a>
                    )}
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
                      onClick={() => void handleSaveNotes(selectedApp)}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                    >
                      Save Notes
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  disabled={!canManageApplications}
                  value={currentNotes}
                  onChange={(e) => {
                    setHrNotesDraft(e.target.value);
                    setNotesDirtyForId(selectedApp.id);
                  }}
                  placeholder="Add screening observations, interview notes, or rejection reason..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>

              {/* Stage-Gated Selection Workflow Actions */}
              {canManageApplications && (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Next Step in Selection Workflow
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selectedApp.stage === 'APPLIED' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'SCREENING')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                        >
                          <ArrowRight className="h-3.5 w-3.5" /> Move to Screening
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'REJECTED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}

                    {selectedApp.stage === 'SCREENING' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'INTERVIEW')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Select for Interview
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'REJECTED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject in Screening
                        </button>
                      </>
                    )}

                    {selectedApp.stage === 'INTERVIEW' && (
                      <>
                        {canManageInterviews && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setShowInterviewForm((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold hover:bg-indigo-100"
                          >
                            <Calendar className="h-3.5 w-3.5" />{' '}
                            {showInterviewForm ? 'Cancel Scheduling' : 'Schedule Interview Round'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'SELECTED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Select Candidate (Pass Interview)
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'REJECTED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject After Interview
                        </button>
                      </>
                    )}

                    {selectedApp.stage === 'SELECTED' && (
                      <>
                        {canSendOffers && (
                          <button
                            type="button"
                            onClick={() => onNavigateToOffer(selectedApp.id, selectedApp.jobTitle)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                          >
                            <Award className="h-3.5 w-3.5" /> Prepare & Send Offer Letter
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStageTransition(selectedApp, 'REJECTED')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}

                    {selectedApp.stage === 'OFFERED' && (
                      <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg">
                        Offer sent ({selectedApp.offerStatus || 'PENDING'}). Awaiting candidate response.
                      </div>
                    )}

                    {selectedApp.stage === 'HIRED' && (
                      <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg font-medium">
                        Candidate accepted the offer and was hired. Onboarding has been initiated.
                      </div>
                    )}

                    {selectedApp.stage === 'REJECTED' && (
                      <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                        Application rejected.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Inline Schedule Interview Form (Only when in INTERVIEW stage) */}
              {showInterviewForm && selectedApp.stage === 'INTERVIEW' && (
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
                    <input
                      required
                      type="datetime-local"
                      value={intScheduledAt}
                      onChange={(e) => setIntScheduledAt(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    />
                    <input
                      type="number"
                      min={15}
                      max={240}
                      value={intDuration}
                      onChange={(e) => setIntDuration(Number(e.target.value))}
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
                      value={intMeetingLink}
                      onChange={(e) => setIntMeetingLink(e.target.value)}
                      placeholder="Meeting Link (optional)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-indigo-600 text-white text-xs font-semibold px-4 py-2 hover:bg-indigo-700"
                  >
                    Confirm Interview Schedule
                  </button>
                </form>
              )}

              {/* Interview History & Feedback for this Candidate */}
              {selectedApp.interviews && selectedApp.interviews.length > 0 && (
                <div className="space-y-2.5 border-t border-slate-100 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Interview Rounds ({selectedApp.interviews.length})
                  </div>
                  {selectedApp.interviews.map((iv) => (
                    <div key={iv.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-slate-900">{iv.title}</div>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                            <span>{iv.interviewType}</span>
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
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {iv.rating}/5
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                            {iv.status}
                          </span>
                        </div>
                      </div>

                      {iv.feedback && <p className="text-xs text-slate-700 bg-white p-2.5 rounded border border-slate-100">{iv.feedback}</p>}

                      {canManageInterviews && feedbackInterviewId !== iv.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setFeedbackInterviewId(iv.id);
                            setFbStatus(iv.status === 'SCHEDULED' ? 'COMPLETED' : iv.status);
                            setFbRating(iv.rating || 4);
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
                              <option value="CANCELLED">Cancelled</option>
                            </select>
                            <select
                              value={fbRating}
                              onChange={(e) => setFbRating(Number(e.target.value))}
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                            >
                              {[1, 2, 3, 4, 5].map((r) => (
                                <option key={r} value={r}>
                                  Rating: {r}/5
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
      )}
    </div>
  );
};
