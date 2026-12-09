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
} from 'lucide-react';
import { AppShell, type ToastMessage } from '../components/AppShell';
import { platformApi } from '../api/platformApi';
import type {
  ApplicationStage,
  CandidateProfile,
  Interview,
  JobApplication,
  JobOpening,
  OfferLetter,
} from '../types/platform';

const PIPELINE_STAGES: { key: ApplicationStage; label: string }[] = [
  { key: 'APPLIED', label: 'Applied' },
  { key: 'SCREENING', label: 'Screening' },
  { key: 'INTERVIEW', label: 'Interview' },
  { key: 'SELECTED', label: 'Selected' },
  { key: 'OFFERED', label: 'Offered' },
  { key: 'HIRED', label: 'Hired' },
];

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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
  const [submittingApply, setSubmittingApply] = useState(false);

  // Resume upload state
  const [uploadingResume, setUploadingResume] = useState(false);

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

  const openApplyModal = (job: JobOpening) => {
    const initial: Record<string, string> = {};
    (job.applicationFormFields || []).forEach((f) => {
      if (f.key === 'skills' && profile?.skills) {
        initial[f.key] = profile.skills;
      } else if (f.key === 'full_name' && profile?.fullName) {
        initial[f.key] = profile.fullName;
      } else if (f.key === 'email' && profile?.email) {
        initial[f.key] = profile.email;
      } else if (f.key === 'phone' && profile?.phone) {
        initial[f.key] = profile.phone;
      } else if (f.key === 'linkedin_url' && profile?.linkedinUrl) {
        initial[f.key] = profile.linkedinUrl;
      } else if (f.type === 'file' && profile?.resumeFilename) {
        initial[f.key] = profile.resumeFilename;
      } else {
        initial[f.key] = '';
      }
    });
    setFormResponses(initial);
    setCoverLetter('');
    setApplyingJob(job);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingJob) return;
    setSubmittingApply(true);
    try {
      await platformApi.applyForJob(applyingJob.id, coverLetter.trim() || undefined, formResponses);
      setToast({ type: 'success', text: `Application submitted for ${applyingJob.title}!` });
      setApplyingJob(null);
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
      setToast({ type: 'success', text: `Resume "${file.name}" uploaded successfully` });
    } catch {
      setToast({ type: 'error', text: 'Failed to upload resume. Use PDF, DOC, or DOCX under 5 MB.' });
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
        { id: 'offers', label: 'Offer Letters', icon: <Award className="h-4 w-4" /> },
        { id: 'profile', label: 'My Profile & Resume', icon: <User className="h-4 w-4" /> },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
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
                        {j.salaryRange && <span>· {j.salaryRange}</span>}
                      </div>
                      <p className="text-sm text-slate-600 line-clamp-3">{j.description}</p>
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
              const currentIdx = PIPELINE_STAGES.findIndex((s) => s.key === a.stage);
              const isRejected = a.stage === 'REJECTED';
              return (
                <div key={a.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <div className="font-semibold text-base text-slate-900">{a.jobTitle}</div>
                      <div className="text-xs text-slate-500">
                        {a.companyName} · Applied {new Date(a.appliedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        isRejected
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-brand-50 text-brand-700 border border-brand-200'
                      }`}
                    >
                      {a.stage}
                    </span>
                  </div>

                  {/* Selection Progress Stepper */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {PIPELINE_STAGES.map((st, idx) => {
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
        <div className="space-y-3">
          {offers.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No offer letters received yet.
            </div>
          ) : (
            offers.map((o) => (
              <div key={o.id} className="bg-white p-5 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="font-semibold text-slate-900">
                    {o.positionTitle} at {o.companyName}
                  </div>
                  <div className="text-xs text-slate-500">
                    Salary: {o.salaryOffered} · Start Date: {o.startDate}
                  </div>
                </div>
                {o.status === 'PENDING' ? (
                  <div className="flex gap-2">
                    <button
                      onClick={() =>
                        void platformApi.acceptOffer(o.id).then(() => {
                          setToast({ type: 'success', text: 'Offer accepted! Onboarding initiated.' });
                          return loadData();
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Accept Offer
                    </button>
                    <button
                      onClick={() =>
                        void platformApi.declineOffer(o.id).then(() => {
                          setToast({ type: 'success', text: 'Offer declined' });
                          return loadData();
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                    >
                      Decline
                    </button>
                  </div>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold">{o.status}</span>
                )}
              </div>
            ))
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
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Years of Experience</label>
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
                <label className="block text-xs font-medium text-slate-600 mb-1">LinkedIn / Portfolio URL</label>
                <input
                  value={profile.linkedinUrl || ''}
                  onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Skills (comma-separated)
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
                  {applyingJob.salaryRange ? ` · ${applyingJob.salaryRange}` : ''}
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

            {applyingJob.requirements && (
              <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                <span className="font-semibold text-slate-700">Requirements: </span>
                {applyingJob.requirements}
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
                <div className="pt-1">
                  {profile.hasUploadedResume ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                      <FileText className="h-3.5 w-3.5" /> Attached Resume: {profile.resumeFilename}
                    </span>
                  ) : profile.resumeUrl ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                      <ExternalLink className="h-3.5 w-3.5" /> Resume URL: {profile.resumeUrl}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
                      <AlertCircle className="h-3.5 w-3.5" /> No resume attached yet
                    </span>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmitApplication} className="space-y-4">
              {applyingJob.applicationFormFields && applyingJob.applicationFormFields.length > 0 && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Role Application Details (Required by HR)
                  </div>
                  {applyingJob.applicationFormFields.map((field) => (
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
