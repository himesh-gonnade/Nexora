import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  FileText,
  Calendar,
  Award,
  User,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  X,
  ArrowRight,
  MapPin,
  Clock,
  Eye,
  XCircle,
} from 'lucide-react';
import { AppShell, type ToastMessage } from '../components/AppShell';
import { RichTextContent } from '../components/common/RichTextContent';
import { DEFAULT_PIPELINE_STAGES } from '../components/PipelineBuilder';
import { platformApi } from '../api/platformApi';
import { formatSalaryRangeDisplay } from '../utils/currency';
import type {
  CandidateProfile,
  EmploymentType,
  Interview,
  JobApplication,
  JobOpening,
  OfferLetter,
} from '../types/platform';

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isResumeFormField(field: { key: string; label: string; type: string }): boolean {
  return field.type === 'file' && /resume|cv/i.test(`${field.key} ${field.label}`);
}

export const CandidateDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('jobs');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [offers, setOffers] = useState<OfferLetter[]>([]);
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [search, setSearch] = useState('');

  // Apply modal state
  const [applyingJob, setApplyingJob] = useState<JobOpening | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [formResponses, setFormResponses] = useState<Record<string, string>>({});
  const [applicationResumeFile, setApplicationResumeFile] = useState<File | null>(null);
  const [submittingApply, setSubmittingApply] = useState(false);
  const appResumeInputRef = React.useRef<HTMLInputElement | null>(null);

  // Resume upload state
  const [uploadingResume, setUploadingResume] = useState(false);

  // Offer letter viewing & response state
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);
  const [rejectingOfferId, setRejectingOfferId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [offerBusyId, setOfferBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [j, a, i, o, p] = await Promise.all([
        platformApi.browsePublishedJobs(),
        platformApi.listCandidateApplications(),
        platformApi.listCandidateInterviews(),
        platformApi.listCandidateOffers(),
        platformApi.getCandidateProfile(),
      ]);
      setJobs(j);
      setApplications(a);
      setInterviews(i);
      setOffers(o);
      setProfile(p);
    } catch {
      setToast({ type: 'error', text: 'Failed to load candidate portal data' });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const profileCompleteness = useMemo(() => {
    if (!profile) return { percent: 0, missing: ['Profile'] };
    const checks = [
      { label: 'Headline', ok: Boolean(profile.headline?.trim()) },
      { label: 'Skills', ok: Boolean(profile.skills?.trim()) },
      { label: 'Experience', ok: profile.experienceYears !== undefined && profile.experienceYears !== null },
      { label: 'Summary', ok: Boolean(profile.summary?.trim()) },
      { label: 'Resume', ok: Boolean(profile.hasUploadedResume || profile.resumeUrl?.trim()) },
    ];
    const done = checks.filter((c) => c.ok).length;
    return {
      percent: Math.round((done / checks.length) * 100),
      missing: checks.filter((c) => !c.ok).map((c) => c.label),
    };
  }, [profile]);

  const resolveProfilePrefill = (
    field: NonNullable<JobOpening['applicationFormFields']>[number],
    p: CandidateProfile | null
  ): string => {
    if (!p) return '';
    const key = field.key.toLowerCase();
    const label = field.label.toLowerCase();
    const match = (terms: string[]) =>
      terms.some((t) => key === t || key.includes(t) || label.includes(t));

    let raw = '';
    if (field.type === 'file' || match(['resume', 'cv'])) {
      raw = p.resumeFilename || p.resumeUrl || '';
    } else if (match(['full_name', 'fullname', 'candidate_name'])) {
      raw = p.fullName || '';
    } else if (match(['email'])) {
      raw = p.email || '';
    } else if (match(['phone', 'mobile', 'contact'])) {
      raw = p.phone || '';
    } else if (match(['linkedin'])) {
      raw = p.linkedinUrl || '';
    } else if (match(['primary_skill'])) {
      raw = p.primarySkills || '';
    } else if (match(['skill'])) {
      raw = p.skills || p.primarySkills || '';
    } else if (match(['specialization'])) {
      raw = p.specialization || '';
    } else if (match(['education', 'qualification', 'degree'])) {
      raw = [p.educationalQualification, p.specialization].filter(Boolean).join(' - ');
    } else if (match(['relevant_experience'])) {
      raw =
        p.relevantExperienceYears !== undefined && p.relevantExperienceYears !== null
          ? String(p.relevantExperienceYears)
          : '';
    } else if (match(['experience'])) {
      raw =
        p.experienceYears !== undefined && p.experienceYears !== null
          ? `${p.experienceYears} years`
          : '';
    } else if (match(['certificate', 'certification'])) {
      raw = p.certifications || '';
    } else if (match(['notice_period', 'notice period'])) {
      if (p.noticePeriod) {
        raw = p.noticePeriod
          .replace(/_/g, ' ')
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
      } else if (p.noticePeriodDays !== undefined && p.noticePeriodDays !== null) {
        raw = p.noticePeriodDays === 0 ? 'Immediate' : `${p.noticePeriodDays} Days`;
      }
    } else if (match(['joining_date', 'joining date'])) {
      raw = p.earliestJoiningDate || '';
    } else if (match(['current_ctc', 'current ctc'])) {
      raw = p.currentCtc !== undefined && p.currentCtc !== null ? String(p.currentCtc) : '';
    } else if (match(['expected_ctc', 'expected ctc'])) {
      raw = p.expectedCtc !== undefined && p.expectedCtc !== null ? String(p.expectedCtc) : '';
    } else if (match(['preferred_role', 'preferred role'])) {
      raw = p.preferredRole || '';
    } else if (match(['current_company', 'current company'])) {
      raw = p.currentCompany || '';
    } else if (match(['previous_role', 'designation', 'current_role', 'current role'])) {
      raw = [p.currentDesignation, p.currentCompany].filter(Boolean).join(' at ');
    } else if (match(['location', 'city'])) {
      raw = p.location || '';
    } else if (match(['headline'])) {
      raw = p.headline || '';
    } else if (match(['summary', 'about', 'bio'])) {
      raw = p.summary || '';
    }

    if (field.type === 'select' && field.options && field.options.length > 0 && raw) {
      const matchedOpt = field.options.find(
        (opt) => opt.trim().toLowerCase() === raw.trim().toLowerCase()
      );
      return matchedOpt || '';
    }
    return raw;
  };

  const openApplyModal = (job: JobOpening) => {
    const initial: Record<string, string> = {};
    (job.applicationFormFields || []).forEach((f) => {
      initial[f.key] = resolveProfilePrefill(f, profile);
    });
    setFormResponses(initial);
    setCoverLetter('');
    setApplicationResumeFile(null);
    setApplyingJob(job);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingJob) return;
    const resumeRequiredByForm = (applyingJob.applicationFormFields || []).some(
      (f) => isResumeFormField(f) && f.required
    );
    if (resumeRequiredByForm && !applicationResumeFile && !profile?.hasUploadedResume) {
      setToast({ type: 'error', text: 'Please upload your resume before submitting this application.' });
      return;
    }
    setSubmittingApply(true);
    try {
      await platformApi.applyForJob(applyingJob.id, coverLetter.trim() || undefined, formResponses, applicationResumeFile);
      setToast({ type: 'success', text: `Application submitted for ${applyingJob.title}!` });
      setApplyingJob(null);
      setApplicationResumeFile(null);
      setCoverLetter('');
      setFormResponses({});
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Unable to submit application. Please check all required fields.' });
    } finally {
      setSubmittingApply(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    try {
      const updated = await platformApi.updateCandidateProfile(profile);
      setProfile(updated);
      setToast({ type: 'success', text: 'Profile & resume details updated' });
    } catch {
      setToast({ type: 'error', text: 'Failed to update profile' });
    }
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    try {
      const updated = await platformApi.uploadCandidateResume(file);
      setProfile(updated);
      setToast({
        type: 'success',
        text: `Resume "${file.name}" uploaded and available profile fields were auto-filled from your resume.`,
      });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to upload document. Use PDF, JPG, JPEG, PNG, DOC, or DOCX under 5 MB.' });
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  };

  const handleDownloadOwnResume = async () => {
    try {
      const blob = await platformApi.downloadOwnResume();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = profile?.resumeFilename || 'resume.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download resume' });
    }
  };

  const handleDeleteResume = async () => {
    try {
      const updated = await platformApi.deleteCandidateResume();
      setProfile(updated);
      setToast({ type: 'success', text: 'Uploaded resume removed' });
    } catch {
      setToast({ type: 'error', text: 'Failed to remove resume' });
    }
  };

  const pendingOffers = useMemo(
    () => offers.filter((o) => o.status === 'PENDING'),
    [offers]
  );

  const handleDownloadOffer = async (offer: OfferLetter) => {
    try {
      const blob = await platformApi.downloadOfferLetter(offer.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeTitle = offer.positionTitle.replace(/[^a-zA-Z0-9_-]+/g, '_');
      link.download = `Offer_Letter_${safeTitle}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download offer letter' });
    }
  };

  const handleViewProfileResume = async () => {
    try {
      const blob = await platformApi.downloadOwnResume();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setToast({ type: 'error', text: 'Failed to open profile resume' });
    }
  };

  const handleApplicationResumeAction = async (app: JobApplication, mode: 'view' | 'download') => {
    try {
      const blob = await platformApi.downloadCandidateApplicationResume(app.id, mode === 'view');
      const url = URL.createObjectURL(blob);
      if (mode === 'view') {
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = app.resumeFilename || 'resume.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch {
      setToast({ type: 'error', text: 'Failed to retrieve submitted resume' });
    }
  };

  const handleAcceptOffer = async (offer: OfferLetter) => {
    setOfferBusyId(offer.id);
    try {
      await platformApi.acceptOffer(offer.id);
      setToast({
        type: 'success',
        text: 'Offer accepted! HR will create your official employee account and send an activation link to your email for onboarding.',
      });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to accept offer letter' });
    } finally {
      setOfferBusyId(null);
    }
  };

  const handleRejectOffer = async (e: React.FormEvent, offer: OfferLetter) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setToast({ type: 'error', text: 'Please provide a rejection reason before submitting.' });
      return;
    }
    setOfferBusyId(offer.id);
    try {
      await platformApi.rejectOffer(offer.id, rejectionReason.trim());
      setRejectingOfferId(null);
      setRejectionReason('');
      setToast({ type: 'success', text: 'Offer rejected and response recorded.' });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to submit offer rejection' });
    } finally {
      setOfferBusyId(null);
    }
  };

  const filteredJobs = jobs.filter(
    (j) =>
      j.title.toLowerCase().includes(search.toLowerCase()) ||
      j.companyName.toLowerCase().includes(search.toLowerCase()) ||
      (j.location || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell
      title="Candidate Portal"
      subtitle="Manage your profile & resume, apply to open roles, and track your selection progress"
      navItems={[
        { id: 'jobs', label: 'Available Jobs', icon: <Briefcase className="h-4 w-4" /> },
        { id: 'applications', label: 'My Applications', icon: <FileText className="h-4 w-4" /> },
        { id: 'interviews', label: 'Interviews', icon: <Calendar className="h-4 w-4" /> },
        {
          id: 'offers',
          label: pendingOffers.length > 0 ? `Offer Letters (${pendingOffers.length})` : 'Offer Letters',
          icon: <Award className="h-4 w-4" />,
        },
        { id: 'profile', label: 'My Profile & Resume', icon: <User className="h-4 w-4" /> },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {/* Pending Offer Notification Banner */}
      {pendingOffers.length > 0 && activeTab !== 'offers' && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-emerald-900">
            <Award className="h-5 w-5 mt-0.5 text-emerald-600 shrink-0" />
            <div>
              <span className="font-semibold">
                You have {pendingOffers.length} pending offer {pendingOffers.length === 1 ? 'letter' : 'letters'}!
              </span>{' '}
              <span className="text-emerald-800">
                Review, download, and respond to your offer in the Offer Letters section.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('offers')}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            View Offer {pendingOffers.length === 1 ? 'Letter' : 'Letters'}
          </button>
        </div>
      )}

      {/* Profile Completeness Banner when incomplete */}
      {profile && profileCompleteness.percent < 100 && activeTab !== 'profile' && (
        <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertCircle className="h-4 w-4 mt-0.5 text-amber-600 shrink-0" />
            <div>
              <span className="font-semibold">Your profile is {profileCompleteness.percent}% complete.</span>{' '}
              <span className="text-amber-800">
                Missing: {profileCompleteness.missing.join(', ')}. HR sees your profile and resume when you apply.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
          >
            Complete Profile & Upload Resume
          </button>
        </div>
      )}

      {/* 1. Available Jobs */}
      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs by title, company, or location..."
            className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          />
          {filteredJobs.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No published job openings match your search.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredJobs.map((j) => {
                const existingApp = applications.find((a) => a.jobId === j.id);
                return (
                  <div key={j.id} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-brand-600">{j.companyName}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium">
                          {j.employmentType}
                        </span>
                      </div>
                      <div className="font-semibold text-base text-slate-900">{j.title}</div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                        {j.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {j.location}
                          </span>
                        )}
                        {(j.salaryMin != null || j.salaryMax != null || j.salaryRange) && (
                          <span>· {formatSalaryRangeDisplay(j)}</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 line-clamp-3">
                        {j.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
                      </p>
                      {j.applicationFormFields && j.applicationFormFields.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {j.applicationFormFields.map((f) => (
                            <span
                              key={f.key}
                              className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]"
                            >
                              {f.label}
                              {f.required ? ' *' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div>
                      {existingApp ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Applied ({existingApp.stage})
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openApplyModal(j)}
                          className="rounded-lg px-4 py-2 text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
                        >
                          Review & Apply
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. My Applications with Selection Workflow Progress */}
      {activeTab === 'applications' && (
        <div className="space-y-4">
          {applications.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              You have not applied to any jobs yet. Browse Available Jobs to apply.
            </div>
          ) : (
            applications.map((a) => {
              const stages =
                a.pipelineStages && a.pipelineStages.length > 0 ? a.pipelineStages : DEFAULT_PIPELINE_STAGES;
              const isRejected = a.stage === 'REJECTED';
              const currentIdx = (() => {
                if (a.currentStageKey) {
                  const byKey = stages.findIndex((s) => s.key === a.currentStageKey);
                  if (byKey !== -1) return byKey;
                }
                return stages.findIndex((s) => s.mappedStage === a.stage);
              })();
              const currentStageLabel =
                isRejected
                  ? 'Rejected'
                  : currentIdx >= 0
                    ? stages[currentIdx].label
                    : a.stage;
              return (
                <div key={a.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <div className="font-semibold text-base text-slate-900">{a.jobTitle}</div>
                      <div className="text-xs text-slate-500">
                        {a.companyName} · Applied {new Date(a.appliedAt).toLocaleDateString()} · {stages.length} selection stages
                      </div>
                      {(a.hasUploadedResume || a.resumeFilename) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            <FileText className="h-3 w-3 text-slate-500" />
                            Submitted Resume: {a.resumeFilename || 'Resume'}
                          </span>
                          {a.hasUploadedResume && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApplicationResumeAction(a, 'view')}
                                className="inline-flex items-center gap-1 text-brand-600 hover:underline font-medium"
                              >
                                <Eye className="h-3 w-3" /> View
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplicationResumeAction(a, 'download')}
                                className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 hover:underline font-medium"
                              >
                                <Download className="h-3 w-3" /> Download
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {a.offerStatus === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('offers')}
                          className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                        >
                          Offer Pending · View
                        </button>
                      )}
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          isRejected
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-brand-50 text-brand-700 border border-brand-200'
                        }`}
                      >
                        {currentStageLabel}
                      </span>
                    </div>
                  </div>

                  {/* Dynamic Selection Progress Stepper (synchronized with HR pipeline) */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {stages.map((st, idx) => {
                      const completed = !isRejected && currentIdx > idx;
                      const current = !isRejected && currentIdx === idx;
                      return (
                        <React.Fragment key={st.key}>
                          {idx > 0 && <ArrowRight className="h-3 w-3 text-slate-300" />}
                          <span
                            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                              current
                                ? 'bg-brand-600 text-white font-semibold'
                                : completed
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {st.label}
                          </span>
                        </React.Fragment>
                      );
                    })}
                    {isRejected && (
                      <span className="ml-2 px-2.5 py-1 rounded-md text-xs font-semibold bg-red-100 text-red-700">
                        Not Selected
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    {(a.resumeFilename || a.resumeSnapshotUrl) && (
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <FileText className="h-3.5 w-3.5 text-brand-600" />
                        Resume shared: {a.resumeFilename || a.resumeSnapshotUrl}
                      </span>
                    )}
                    {a.coverLetter && (
                      <span className="truncate max-w-md">Cover letter: &ldquo;{a.coverLetter}&rdquo;</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 3. Interviews */}
      {activeTab === 'interviews' && (
        <div className="space-y-3">
          {interviews.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No interviews scheduled yet.
            </div>
          ) : (
            interviews.map((i) => (
              <div key={i.id} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-slate-900">
                    {i.title} — {i.companyName}
                  </div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span>{i.jobTitle}</span>
                    <span>· {i.interviewType}</span>
                    <span>· {new Date(i.scheduledAt).toLocaleString()}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {i.durationMinutes} min
                    </span>
                    {i.interviewerName && <span>· With: {i.interviewerName}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {i.meetingLink && (
                    <a
                      href={i.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Join Meeting
                    </a>
                  )}
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold">{i.status}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 4. Offer Letters */}
      {activeTab === 'offers' && (
        <div className="space-y-4">
          {offers.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No offer letters received yet.
            </div>
          ) : (
            offers.map((o) => {
              const isExpanded = expandedOfferId === o.id;
              const isRejecting = rejectingOfferId === o.id;
              const isBusy = offerBusyId === o.id;
              const isRejected = o.status === 'REJECTED' || o.status === 'DECLINED';
              return (
                <div key={o.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
                  <div className="flex flex-wrap justify-between items-start gap-3">
                    <div className="space-y-1">
                      <div className="font-semibold text-base text-slate-900">
                        {o.positionTitle} at {o.companyName}
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                        <span>Salary: {o.salaryOffered}</span>
                        <span>· Start Date: {o.startDate}</span>
                        <span>· Sent: {new Date(o.sentAt).toLocaleDateString()}</span>
                        {o.respondedAt && (
                          <span>· Responded: {new Date(o.respondedAt).toLocaleString()}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedOfferId(isExpanded ? null : o.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {isExpanded ? 'Hide Offer Letter' : 'View Offer Letter'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadOffer(o)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-xs font-semibold text-brand-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          o.status === 'ACCEPTED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isRejected
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {o.status}
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                      {o.terms ||
                        `Offer of Employment for ${o.positionTitle} at ${o.companyName}\nCompensation: ${o.salaryOffered}\nStart Date: ${o.startDate}`}
                    </div>
                  )}

                  {isRejected && o.rejectionReason && (
                    <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs text-red-800">
                      <span className="font-semibold">Rejection Reason:</span> {o.rejectionReason}
                    </div>
                  )}

                  {o.status === 'PENDING' && (() => {
                    const alreadyAcceptedSameCompany = offers.some(
                      (other) => other.companyId === o.companyId && other.status === 'ACCEPTED' && other.id !== o.id
                    );
                    const multiplePendingSameCompany = offers.filter(
                      (other) => other.companyId === o.companyId && other.status === 'PENDING'
                    ).length > 1;
                    return (
                    <div className="border-t border-slate-100 pt-3 space-y-3">
                      {alreadyAcceptedSameCompany && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                          You have already accepted an offer from {o.companyName}. Only one offer can be accepted per company.
                        </div>
                      )}
                      {!alreadyAcceptedSameCompany && multiplePendingSameCompany && (
                        <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-xs text-sky-800">
                          You have multiple offers from {o.companyName}. Accepting this offer will automatically close your other pending offer(s) from {o.companyName}.
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy || alreadyAcceptedSameCompany}
                          onClick={() => void handleAcceptOffer(o)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isBusy ? 'Processing...' : 'Accept Offer'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (isRejecting) {
                              setRejectingOfferId(null);
                              setRejectionReason('');
                            } else {
                              setRejectingOfferId(o.id);
                              setRejectionReason('');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {isRejecting ? 'Cancel' : 'Reject Offer'}
                        </button>
                      </div>

                      {isRejecting && (
                        <form
                          onSubmit={(e) => void handleRejectOffer(e, o)}
                          className="p-4 rounded-xl border border-red-200 bg-red-50/40 space-y-2.5"
                        >
                          <label className="block text-xs font-semibold text-red-900">
                            Reason for Rejecting Offer *
                          </label>
                          <textarea
                            required
                            rows={3}
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Please share your reason for declining this offer..."
                            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingOfferId(null);
                                setRejectionReason('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isBusy}
                              className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              {isBusy ? 'Submitting...' : 'Submit Rejection'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                    );
                  })()}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 5. Profile & Resume Management */}
      {activeTab === 'profile' && profile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Resume Upload & Completeness */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Profile Completeness</h2>
                <span className="text-sm font-bold text-brand-600">{profileCompleteness.percent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-brand-600 transition-all"
                  style={{ width: `${profileCompleteness.percent}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">
                Your profile and resume are automatically shared with HR whenever you apply for a role.
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-brand-600" /> Upload Resume / CV
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Supported formats: PDF, DOC, DOCX (max 5 MB)
                </p>
              </div>

              {profile.hasUploadedResume ? (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-emerald-950 truncate">
                        {profile.resumeFilename}
                      </div>
                      <div className="text-xs text-emerald-700">
                        {formatFileSize(profile.resumeSizeBytes)}
                        {profile.resumeUploadedAt &&
                          ` · Uploaded ${new Date(profile.resumeUploadedAt).toLocaleDateString()}`}
                      </div>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDownloadOwnResume()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteResume()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                  No resume file uploaded yet.
                </div>
              )}

              <label className="inline-flex items-center justify-center gap-2 w-full rounded-lg bg-brand-600 text-white text-xs font-semibold px-4 py-2.5 cursor-pointer hover:bg-brand-700">
                <Upload className="h-4 w-4" />
                {uploadingResume
                  ? 'Uploading...'
                  : profile.hasUploadedResume
                    ? 'Replace Resume File'
                    : 'Choose Resume File to Upload'}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
                  disabled={uploadingResume}
                  onChange={handleResumeUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Right: Profile Management Form */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white p-6 rounded-xl border border-slate-200 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">Candidate Profile Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
                <input
                  required
                  value={profile.fullName || ''}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
                <input
                  value={profile.phone || ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+1 555 000 1234"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Professional Headline</label>
                <input
                  value={profile.headline || ''}
                  onChange={(e) => setProfile({ ...profile, headline: e.target.value })}
                  placeholder="e.g. Senior Full-Stack Engineer"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Location</label>
                <input
                  value={profile.location || ''}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                  placeholder="e.g. San Francisco, CA / Remote"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Current Designation / Role</label>
                <input
                  value={profile.currentDesignation || ''}
                  onChange={(e) => setProfile({ ...profile, currentDesignation: e.target.value })}
                  placeholder="e.g. Senior Backend Engineer"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Preferred Job Role</label>
                <input
                  value={profile.preferredRole || ''}
                  onChange={(e) => setProfile({ ...profile, preferredRole: e.target.value })}
                  placeholder="e.g. Staff Engineer / Tech Lead"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Current Company</label>
                <input
                  value={profile.currentCompany || ''}
                  onChange={(e) => setProfile({ ...profile, currentCompany: e.target.value })}
                  placeholder="e.g. Acme Systems"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Employment Type Preference</label>
                <select
                  value={profile.employmentTypePreference || ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      employmentTypePreference: (e.target.value as EmploymentType) || undefined,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Any</option>
                  <option value="FULL_TIME">Full-time</option>
                  <option value="PART_TIME">Part-time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERNSHIP">Internship</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Total Experience (years)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={profile.experienceYears ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      experienceYears: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 5"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Relevant Experience (years)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={profile.relevantExperienceYears ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      relevantExperienceYears: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 4"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Current CTC (LPA / Annual)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={profile.currentCtc ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      currentCtc: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 18"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Expected CTC (LPA / Annual)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={profile.expectedCtc ?? ''}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      expectedCtc: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 24"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Notice Period</label>
                <select
                  value={profile.noticePeriod || ''}
                  onChange={(e) => setProfile({ ...profile, noticePeriod: e.target.value || undefined })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Select notice period</option>
                  <option value="IMMEDIATE">Immediate</option>
                  <option value="15_DAYS">15 Days</option>
                  <option value="30_DAYS">30 Days</option>
                  <option value="60_DAYS">60 Days</option>
                  <option value="90_DAYS">90 Days</option>
                  <option value="CUSTOM">Custom</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Earliest Joining Date</label>
                <input
                  type="date"
                  value={profile.earliestJoiningDate || ''}
                  onChange={(e) =>
                    setProfile({ ...profile, earliestJoiningDate: e.target.value || undefined })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-4 sm:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(profile.ctcNegotiable)}
                    onChange={(e) => setProfile({ ...profile, ctcNegotiable: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Expected CTC is Negotiable
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(profile.servingNoticePeriod)}
                    onChange={(e) => setProfile({ ...profile, servingNoticePeriod: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  Currently Serving Notice Period
                </label>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Educational Qualification</label>
                <input
                  value={profile.educationalQualification || ''}
                  onChange={(e) => setProfile({ ...profile, educationalQualification: e.target.value })}
                  placeholder="e.g. B.Tech / M.Sc"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Specialization</label>
                <input
                  value={profile.specialization || ''}
                  onChange={(e) => setProfile({ ...profile, specialization: e.target.value })}
                  placeholder="e.g. Computer Science"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">LinkedIn / Portfolio URL</label>
                <input
                  value={profile.linkedinUrl || ''}
                  onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Primary Skills (comma-separated)</label>
                <input
                  value={profile.primarySkills || ''}
                  onChange={(e) => setProfile({ ...profile, primarySkills: e.target.value })}
                  placeholder="Java, Spring Boot"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Technical Skills (comma-separated)
              </label>
              <input
                value={profile.skills || ''}
                onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                placeholder="Java, Spring Boot, React, TypeScript, PostgreSQL"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Certifications (comma-separated)
              </label>
              <input
                value={profile.certifications || ''}
                onChange={(e) => setProfile({ ...profile, certifications: e.target.value })}
                placeholder="AWS Solutions Architect, Kubernetes CKA"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                External Resume Link (optional)
              </label>
              <input
                value={profile.resumeUrl || ''}
                onChange={(e) => setProfile({ ...profile, resumeUrl: e.target.value })}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Professional Summary</label>
              <textarea
                rows={4}
                value={profile.summary || ''}
                onChange={(e) => setProfile({ ...profile, summary: e.target.value })}
                placeholder="Briefly describe your background, achievements, and what roles you are targeting..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-5 py-2.5 hover:bg-brand-700"
            >
              Save Profile
            </button>
          </form>
        </div>
      )}

      {/* Apply Modal with Profile & Resume Preview */}
      {applyingJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-brand-600">{applyingJob.companyName}</div>
                <h3 className="text-lg font-bold text-slate-900">Apply for {applyingJob.title}</h3>
                <div className="text-xs text-slate-500">
                  {applyingJob.location} · {applyingJob.employmentType}
                  {(applyingJob.salaryMin != null || applyingJob.salaryMax != null || applyingJob.salaryRange)
                    ? ` · ${formatSalaryRangeDisplay(applyingJob)}`
                    : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setApplyingJob(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {applyingJob.description && (
              <div className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-lg border border-slate-100 space-y-1">
                <div className="font-semibold text-slate-700">Job Description</div>
                <RichTextContent content={applyingJob.description} className="text-xs" />
              </div>
            )}

            {applyingJob.responsibilities && (
              <div className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-lg border border-slate-100 space-y-1">
                <div className="font-semibold text-slate-700">Responsibilities</div>
                <RichTextContent content={applyingJob.responsibilities} className="text-xs" />
              </div>
            )}

            {applyingJob.requirements && (
              <div className="text-xs text-slate-600 bg-slate-50 p-3.5 rounded-lg border border-slate-100 space-y-1">
                <div className="font-semibold text-slate-700">Requirements</div>
                <RichTextContent content={applyingJob.requirements} className="text-xs" />
              </div>
            )}

            {/* Profile & Resume Preview Shared with HR */}
            {profile && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Profile & Resume Shared With HR
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setApplyingJob(null);
                      setActiveTab('profile');
                    }}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    Edit Profile / Resume
                  </button>
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {profile.fullName}{' '}
                  {profile.headline && <span className="font-normal text-slate-600">— {profile.headline}</span>}
                </div>
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                  <span>{profile.email}</span>
                  {profile.phone && <span>· {profile.phone}</span>}
                  {profile.location && <span>· {profile.location}</span>}
                  {profile.experienceYears !== undefined && profile.experienceYears !== null && (
                    <span>· {profile.experienceYears} yrs exp</span>
                  )}
                </div>
                {profile.skills && (
                  <div className="text-xs text-slate-700">
                    <span className="font-medium">Skills:</span> {profile.skills}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmitApplication} className="space-y-4">
              <div className="border-t border-slate-100 pt-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resume{' '}
                  {(applyingJob.applicationFormFields || []).some((f) => isResumeFormField(f) && f.required) && (
                    <span className="text-red-500">*</span>
                  )}
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  Supported formats: PDF, JPG, JPEG, PNG, DOC, DOCX (max 5 MB). Replacing here attaches a specific resume to this application without overwriting your profile resume.
                </p>
                <input
                  ref={appResumeInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    if (f && f.size > 5 * 1024 * 1024) {
                      setToast({ type: 'error', text: 'File size must not exceed 5 MB' });
                      e.target.value = '';
                      return;
                    }
                    setApplicationResumeFile(f);
                  }}
                  className="hidden"
                />

                {applicationResumeFile ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>{applicationResumeFile.name}</span>
                      <span className="text-[11px] text-emerald-700 font-normal">
                        (Application-specific)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const url = URL.createObjectURL(applicationResumeFile);
                          window.open(url, '_blank', 'noopener,noreferrer');
                          setTimeout(() => URL.revokeObjectURL(url), 60_000);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-white text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <button
                        type="button"
                        onClick={() => appResumeInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Upload className="h-3.5 w-3.5" /> Replace
                      </button>
                      {profile?.hasUploadedResume && (
                        <button
                          type="button"
                          onClick={() => {
                            setApplicationResumeFile(null);
                            if (appResumeInputRef.current) appResumeInputRef.current.value = '';
                          }}
                          className="text-xs font-medium text-slate-500 hover:text-slate-800 underline"
                        >
                          Use Profile Resume
                        </button>
                      )}
                    </div>
                  </div>
                ) : profile?.hasUploadedResume ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                      <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>Using Profile Resume: {profile.resumeFilename}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleViewProfileResume}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-white text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <button
                        type="button"
                        onClick={() => appResumeInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Upload className="h-3.5 w-3.5" /> Replace
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs text-amber-800 font-medium">
                      <AlertCircle className="h-4 w-4 text-amber-600" /> No profile resume attached yet
                    </span>
                    <button
                      type="button"
                      onClick={() => appResumeInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold hover:bg-brand-100"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload Resume
                    </button>
                  </div>
                )}
              </div>

              {applyingJob.applicationFormFields &&
                applyingJob.applicationFormFields.filter((f) => !isResumeFormField(f)).length > 0 && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Role Application Details (Required by HR)
                  </div>
                  {applyingJob.applicationFormFields
                    .filter((f) => !isResumeFormField(f))
                    .map((field) => (
                    <div key={field.key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {field.label} {field.required && <span className="text-red-500">*</span>}
                      </label>
                      {field.description && (
                        <p className="text-[11px] text-slate-500 mb-1">{field.description}</p>
                      )}
                      {field.type === 'textarea' ? (
                        <textarea
                          rows={3}
                          required={field.required}
                          value={formResponses[field.key] || ''}
                          onChange={(e) =>
                            setFormResponses({ ...formResponses, [field.key]: e.target.value })
                          }
                          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      ) : field.type === 'select' ? (
                        <select
                          required={field.required}
                          value={formResponses[field.key] || ''}
                          onChange={(e) =>
                            setFormResponses({ ...formResponses, [field.key]: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          <option value="">Select {field.label}...</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'file' ? (
                        <div className="space-y-1.5">
                          <input
                            type="file"
                            required={field.required && !formResponses[field.key]}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setFormResponses({ ...formResponses, [field.key]: file.name });
                              }
                            }}
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                          />
                          {formResponses[field.key] && (
                            <div className="text-[11px] text-emerald-700">
                              Selected file: {formResponses[field.key]}
                            </div>
                          )}
                        </div>
                      ) : (
                        <input
                          type={field.type}
                          required={field.required}
                          value={formResponses[field.key] || ''}
                          onChange={(e) =>
                            setFormResponses({ ...formResponses, [field.key]: e.target.value })
                          }
                          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cover Letter (optional)
                </label>
                <textarea
                  rows={4}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Share why you're a great fit for this role..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyingJob(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingApply}
                  className="px-5 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50"
                >
                  {submittingApply ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
