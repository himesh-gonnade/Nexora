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
  Bell,
  ArrowLeft,
  Building2,
  Users,
  Globe,
  KeyRound,
} from 'lucide-react';
import { AppShell, type ToastMessage } from '../components/AppShell';
import { ChangePasswordCard } from '../components/common/ChangePasswordCard';
import { NumericInput } from '../components/common/NumericInput';
import { RichTextContent } from '../components/common/RichTextContent';
import { DEFAULT_PIPELINE_STAGES } from '../components/PipelineBuilder';
import { platformApi } from '../api/platformApi';
import { formatSalaryRangeDisplay } from '../utils/currency';
import {
  validateCandidateEmail,
  validateCandidateName,
  validateCandidateSkills,
  validateGraduationYear,
  validateHttpUrl,
  validateIndianPhone,
  validateIndianPostalCode,
  validateResumeFileClient,
} from '../utils/candidateValidation';
import type {
  CandidateNotification,
  CandidateProfile,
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
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [offers, setOffers] = useState<OfferLetter[]>([]);
  const [notifications, setNotifications] = useState<CandidateNotification[]>([]);
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [savedProfile, setSavedProfile] = useState<CandidateProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [selectedJob, setSelectedJob] = useState<JobOpening | null>(null);
  const [resumePreview, setResumePreview] = useState<{ url: string; filename: string; contentType: string } | null>(null);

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
      const [j, a, i, o, p, n] = await Promise.all([
        platformApi.browsePublishedJobs(),
        platformApi.listCandidateApplications(),
        platformApi.listCandidateInterviews(),
        platformApi.listCandidateOffers(),
        platformApi.getCandidateProfile(),
        platformApi.listCandidateNotifications().catch(() => [] as CandidateNotification[]),
      ]);
      setJobs(j);
      setApplications(a);
      setInterviews(i);
      setOffers(o);
      setProfile(p);
      setSavedProfile(p);
      setNotifications(n);
    } catch {
      setToast({ type: 'error', text: 'Failed to load candidate portal data' });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const profileCompleteness = useMemo(() => {
    if (!profile) {
      return {
        percent: 0,
        complete: false,
        completedSections: [] as string[],
        incompleteSections: [] as string[],
        missingMandatory: ['Full Name', 'Email Address', 'Phone Number', 'Complete Address', 'Skills', 'Education', 'Resume'],
      };
    }
    return {
      percent: profile.profileCompletionPercent ?? 0,
      complete: Boolean(profile.profileComplete),
      completedSections: profile.completedSections ?? [],
      incompleteSections: profile.incompleteSections ?? [],
      missingMandatory: profile.missingMandatoryFields ?? [],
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
    if (applicationResumeFile) {
      const fileErr = validateResumeFileClient(applicationResumeFile);
      if (fileErr) {
        setToast({ type: 'error', text: fileErr });
        return;
      }
    }
    // Field-level validation for application form responses matching candidate fields
    for (const field of applyingJob.applicationFormFields || []) {
      if (isResumeFormField(field)) continue;
      const val = (formResponses[field.key] || '').trim();
      const key = field.key.toLowerCase();
      if (!val && !field.required) continue;
      if (key.includes('full_name') || key.includes('fullname') || key.includes('candidate_name')) {
        const err = validateCandidateName(val, field.required);
        if (err) { setToast({ type: 'error', text: err }); return; }
      } else if (key.includes('email')) {
        const err = validateCandidateEmail(val, field.required);
        if (err) { setToast({ type: 'error', text: err }); return; }
      } else if (key.includes('phone') || key.includes('mobile')) {
        const err = validateIndianPhone(val, field.required);
        if (err) { setToast({ type: 'error', text: err }); return; }
      } else if (key.includes('postal') || key.includes('pin')) {
        const err = validateIndianPostalCode(val);
        if (err) { setToast({ type: 'error', text: err }); return; }
      } else if (key.includes('skill')) {
        const err = validateCandidateSkills(val, field.required);
        if (err) { setToast({ type: 'error', text: err }); return; }
      } else if (key.includes('linkedin') || key.includes('portfolio')) {
        const err = validateHttpUrl(val, field.label);
        if (err) { setToast({ type: 'error', text: err }); return; }
      }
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

  const validateProfileForm = (p: CandidateProfile): Record<string, string> => {
    const errs: Record<string, string> = {};
    const nameErr = validateCandidateName(p.fullName, true, 'Full Name');
    if (nameErr) errs.fullName = nameErr;
    const emailErr = validateCandidateEmail(p.email, true);
    if (emailErr) errs.email = emailErr;
    const phoneErr = validateIndianPhone(p.phone, true);
    if (phoneErr) errs.phone = phoneErr;
    if (!p.address?.trim()) errs.address = 'Complete Address is required.';
    const cityErr = validateCandidateName(p.city, false, 'City');
    if (cityErr) errs.city = cityErr;
    const stateErr = validateCandidateName(p.state, false, 'State');
    if (stateErr) errs.state = stateErr;
    const pinErr = validateIndianPostalCode(p.postalCode);
    if (pinErr) errs.postalCode = pinErr;
    const skillsErr = validateCandidateSkills(p.skills || p.primarySkills, true);
    if (skillsErr) errs.skills = skillsErr;
    if (!p.educationalQualification?.trim()) errs.educationalQualification = 'Education qualification is required.';
    const gradErr = validateGraduationYear(p.graduationYear);
    if (gradErr) errs.graduationYear = gradErr;
    const linkedinErr = validateHttpUrl(p.linkedinUrl, 'LinkedIn URL');
    if (linkedinErr) errs.linkedinUrl = linkedinErr;
    const portfolioErr = validateHttpUrl(p.portfolioUrl, 'Portfolio URL');
    if (portfolioErr) errs.portfolioUrl = portfolioErr;
    if (!p.hasUploadedResume) errs.resume = 'Resume upload is required.';
    return errs;
  };

  const validateSingleProfileField = (field: string, p: CandidateProfile) => {
    const all = validateProfileForm(p);
    setProfileErrors((prev) => {
      const next = { ...prev };
      if (all[field]) next[field] = all[field];
      else delete next[field];
      return next;
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const errs = validateProfileForm(profile);
    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) {
      const firstErr = Object.values(errs)[0];
      setToast({ type: 'error', text: firstErr });
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await platformApi.updateCandidateProfile(profile);
      setProfile(updated);
      setSavedProfile(updated);
      setEditingProfile(false);
      setProfileErrors({});
      setToast({ type: 'success', text: 'Profile updated successfully' });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to update profile' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelEditProfile = () => {
    if (savedProfile) {
      setProfile(savedProfile);
    }
    setProfileErrors({});
    setEditingProfile(false);
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const clientErr = validateResumeFileClient(file);
    if (clientErr) {
      setToast({ type: 'error', text: clientErr });
      e.target.value = '';
      return;
    }
    setUploadingResume(true);
    try {
      const updated = await platformApi.uploadCandidateResume(file);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              hasUploadedResume: updated.hasUploadedResume,
              resumeFilename: updated.resumeFilename,
              resumeContentType: updated.resumeContentType,
              resumeSizeBytes: updated.resumeSizeBytes,
              resumeUploadedAt: updated.resumeUploadedAt,
              profileCompletionPercent: updated.profileCompletionPercent,
              profileComplete: updated.profileComplete,
              completedSections: updated.completedSections,
              incompleteSections: updated.incompleteSections,
              missingMandatoryFields: updated.missingMandatoryFields,
            }
          : updated
      );
      setSavedProfile((prev) =>
        prev
          ? {
              ...prev,
              hasUploadedResume: updated.hasUploadedResume,
              resumeFilename: updated.resumeFilename,
              resumeContentType: updated.resumeContentType,
              resumeSizeBytes: updated.resumeSizeBytes,
              resumeUploadedAt: updated.resumeUploadedAt,
              profileCompletionPercent: updated.profileCompletionPercent,
              profileComplete: updated.profileComplete,
              completedSections: updated.completedSections,
              incompleteSections: updated.incompleteSections,
              missingMandatoryFields: updated.missingMandatoryFields,
            }
          : updated
      );
      setProfileErrors((prev) => {
        const next = { ...prev };
        delete next.resume;
        return next;
      });
      setToast({
        type: 'success',
        text: `Resume "${file.name}" uploaded successfully.`,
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
      setSavedProfile(updated);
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
      const blob = await platformApi.downloadOfferLetter(offer.id, false);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeTitle = offer.positionTitle.replace(/[^a-zA-Z0-9_-]+/g, '_');
      link.download = offer.hasUploadedFile
        ? (offer.fileName || `Offer_Letter_${safeTitle}.pdf`)
        : `Offer_Letter_${safeTitle}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download offer letter' });
    }
  };

  const handleViewOffer = async (offer: OfferLetter) => {
    if (!offer.hasUploadedFile) {
      setExpandedOfferId(expandedOfferId === offer.id ? null : offer.id);
      return;
    }
    try {
      const blob = await platformApi.downloadOfferLetter(offer.id, true);
      const url = URL.createObjectURL(blob);
      const filename = offer.fileName || 'Offer_Letter.pdf';
      setResumePreview((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { url, filename, contentType: offer.fileContentType || 'application/pdf' };
      });
    } catch {
      setToast({ type: 'error', text: 'Failed to preview offer letter PDF' });
    }
  };

  const handleViewProfileResume = async () => {
    try {
      const blob = await platformApi.downloadOwnResume(true);
      const url = URL.createObjectURL(blob);
      const filename = profile?.resumeFilename || 'resume.pdf';
      const contentType = profile?.resumeContentType || blob.type || 'application/pdf';
      if (contentType.includes('pdf') || contentType.startsWith('image/')) {
        setResumePreview((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return { url, filename, contentType };
        });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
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
          id: 'notifications',
          label: notifications.filter((n) => !n.read).length > 0
            ? `Notifications (${notifications.filter((n) => !n.read).length})`
            : 'Notifications',
          icon: <Bell className="h-4 w-4" />,
        },
        {
          id: 'offers',
          label: pendingOffers.length > 0 ? `Offer Letters (${pendingOffers.length})` : 'Offer Letters',
          icon: <Award className="h-4 w-4" />,
        },
        { id: 'profile', label: 'My Profile & Resume', icon: <User className="h-4 w-4" /> },
      ]}
      activeTab={activeTab}
      onTabChange={(tab) => {
        setActiveTab(tab);
        if (tab !== 'jobs') setSelectedJob(null);
      }}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {/* Unread Interview Notification Banner */}
      {notifications.some((n) => !n.read) && activeTab !== 'notifications' && (
        <div className="mb-4 bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-indigo-900">
            <Bell className="h-4 w-4 mt-0.5 text-indigo-600 shrink-0" />
            <div>
              <span className="font-semibold">
                You have {notifications.filter((n) => !n.read).length} unread interview notification(s).
              </span>{' '}
              <span className="text-indigo-800">
                View your interview schedule, meeting link, and reporting instructions.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            View Notifications
          </button>
        </div>
      )}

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
                Missing: {(profileCompleteness.missingMandatory.length > 0
                  ? profileCompleteness.missingMandatory
                  : profileCompleteness.incompleteSections).join(', ')}. HR sees your profile and resume when you apply.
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

      {/* 1. Available Jobs & Dedicated Job Details View */}
      {activeTab === 'jobs' && selectedJob && (() => {
        const existingApp = applications.find((a) => a.jobId === selectedJob.id);
        const deadlinePassed = selectedJob.applicationDeadline
          ? new Date(`${selectedJob.applicationDeadline}T23:59:59`).getTime() < Date.now()
          : false;
        const isClosed = selectedJob.status !== 'PUBLISHED' || deadlinePassed;
        const postedDateStr = selectedJob.publishedAt || selectedJob.createdAt;
        return (
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Available Jobs
            </button>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                      <Building2 className="h-3.5 w-3.5" /> {selectedJob.companyName}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                      {selectedJob.employmentType}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">ID: {selectedJob.id.slice(0, 8).toUpperCase()}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">{selectedJob.title}</h2>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 pt-1">
                    {selectedJob.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" /> {selectedJob.location}
                      </span>
                    )}
                    <span className="font-semibold text-emerald-700">
                      {formatSalaryRangeDisplay(selectedJob)}
                    </span>
                    {selectedJob.vacancies != null && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" /> {selectedJob.vacancies} {selectedJob.vacancies === 1 ? 'Vacancy' : 'Vacancies'}
                      </span>
                    )}
                    {postedDateStr && (
                      <span>Posted: {new Date(postedDateStr).toLocaleDateString()}</span>
                    )}
                    {selectedJob.applicationDeadline && (
                      <span className={deadlinePassed ? 'text-rose-600 font-semibold' : ''}>
                        Deadline: {new Date(selectedJob.applicationDeadline).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  {existingApp ? (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Already Applied ({existingApp.stage})
                    </div>
                  ) : isClosed ? (
                    <div className="space-y-1.5 text-right">
                      <button
                        type="button"
                        disabled
                        className="rounded-xl px-5 py-2.5 text-xs font-semibold bg-slate-200 text-slate-500 cursor-not-allowed"
                      >
                        Applications Closed
                      </button>
                      <p className="text-[11px] text-rose-600">
                        Applications are no longer accepted for this job.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openApplyModal(selectedJob)}
                      className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 shadow-sm"
                    >
                      Apply Now <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Company Information */}
              {(selectedJob.companyIndustry || selectedJob.companySize || selectedJob.companyDomain) && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Company Information
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700">
                    <span><span className="font-semibold">Company:</span> {selectedJob.companyName}</span>
                    {selectedJob.companyIndustry && <span><span className="font-semibold">Industry:</span> {selectedJob.companyIndustry}</span>}
                    {selectedJob.companySize && <span><span className="font-semibold">Size:</span> {selectedJob.companySize}</span>}
                    {selectedJob.companyDomain && (
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3 w-3 text-slate-400" /> {selectedJob.companyDomain}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Key Qualifications & Experience */}
              {(selectedJob.requiredSkills || selectedJob.experienceRequirements || selectedJob.educationalQualifications) && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {selectedJob.requiredSkills && (
                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Required Skills</div>
                      <div className="text-xs text-slate-800">{selectedJob.requiredSkills}</div>
                    </div>
                  )}
                  {selectedJob.experienceRequirements && (
                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Experience Requirements</div>
                      <div className="text-xs text-slate-800">{selectedJob.experienceRequirements}</div>
                    </div>
                  )}
                  {selectedJob.educationalQualifications && (
                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">Educational Qualifications</div>
                      <div className="text-xs text-slate-800">{selectedJob.educationalQualifications}</div>
                    </div>
                  )}
                </div>
              )}

              {/* Rich Text Sections */}
              <div className="space-y-5">
                {selectedJob.description && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Job Description</h3>
                    <div className="rounded-xl bg-slate-50/70 border border-slate-200 p-4">
                      <RichTextContent content={selectedJob.description} className="text-sm text-slate-700" />
                    </div>
                  </div>
                )}

                {selectedJob.responsibilities && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Job Responsibilities</h3>
                    <div className="rounded-xl bg-slate-50/70 border border-slate-200 p-4">
                      <RichTextContent content={selectedJob.responsibilities} className="text-sm text-slate-700" />
                    </div>
                  </div>
                )}

                {selectedJob.requirements && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">Additional Requirements</h3>
                    <div className="rounded-xl bg-slate-50/70 border border-slate-200 p-4">
                      <RichTextContent content={selectedJob.requirements} className="text-sm text-slate-700" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {activeTab === 'jobs' && !selectedJob && (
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
                const postedStr = j.publishedAt || j.createdAt;
                return (
                  <div
                    key={j.id}
                    onClick={() => setSelectedJob(j)}
                    className="bg-white p-5 rounded-xl border border-slate-200 hover:border-brand-300 hover:shadow-sm transition cursor-pointer flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-brand-600">{j.companyName}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium">
                          {j.employmentType}
                        </span>
                      </div>
                      <div className="font-semibold text-base text-slate-900">{j.title}</div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {j.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {j.location}
                          </span>
                        )}
                        {(j.salaryMin != null || j.salaryMax != null || j.salaryRange) && (
                          <span className="font-medium text-emerald-700">{formatSalaryRangeDisplay(j)}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                        {postedStr && <span>Posted: {new Date(postedStr).toLocaleDateString()}</span>}
                        {j.applicationDeadline && (
                          <span>Deadline: {new Date(j.applicationDeadline).toLocaleDateString()}</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 line-clamp-2">
                        {j.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      {existingApp ? (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Applied ({existingApp.stage})
                        </div>
                      ) : (
                        <span className="text-xs font-semibold text-brand-600">View job details to apply</span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedJob(j);
                        }}
                        className="rounded-lg px-4 py-2 text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
                      >
                        View Details
                      </button>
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

      {/* 3b. Notifications */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Interview &amp; Application Notifications</h2>
              <p className="text-xs text-slate-500">
                Automatic alerts when HR schedules, reschedules, or cancels your interviews.
              </p>
            </div>
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await platformApi.markAllCandidateNotificationsRead();
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                    setToast({ type: 'success', text: 'All notifications marked as read' });
                  } catch {
                    setToast({ type: 'error', text: 'Failed to mark notifications as read' });
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Mark All as Read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              You have no notifications yet.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={async () => {
                    if (!n.read) {
                      try {
                        const updated = await platformApi.markCandidateNotificationRead(n.id);
                        setNotifications((prev) => prev.map((item) => (item.id === n.id ? updated : item)));
                      } catch {
                        // ignore
                      }
                    }
                  }}
                  className={`rounded-xl border p-4 transition cursor-pointer ${
                    n.read ? 'bg-white border-slate-200' : 'bg-indigo-50/60 border-indigo-200 shadow-sm'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {!n.read && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                        <span className="text-sm font-bold text-slate-900">{n.title}</span>
                        {n.companyName && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">
                            {n.companyName}
                          </span>
                        )}
                      </div>
                      {n.jobTitle && <div className="text-xs font-semibold text-brand-700">Role: {n.jobTitle}</div>}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 mt-2">{n.message}</p>

                  {n.scheduledAt && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 rounded-lg bg-white/80 border border-slate-200 p-3 text-xs text-slate-700">
                      <div>
                        <span className="font-semibold text-slate-500 block text-[10px] uppercase">Date &amp; Time</span>
                        {new Date(n.scheduledAt).toLocaleDateString()} ·{' '}
                        {new Date(n.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500 block text-[10px] uppercase">Mode / Type</span>
                        {n.interviewMode || 'ONLINE'} {n.interviewType ? `(${n.interviewType})` : ''}
                      </div>
                      {n.interviewerName && (
                        <div>
                          <span className="font-semibold text-slate-500 block text-[10px] uppercase">Interviewer</span>
                          {n.interviewerName}
                        </div>
                      )}
                      {n.contactInfo && (
                        <div>
                          <span className="font-semibold text-slate-500 block text-[10px] uppercase">Contact</span>
                          {n.contactInfo}
                        </div>
                      )}
                      {n.meetingLink && (
                        <div className="sm:col-span-2">
                          <span className="font-semibold text-slate-500 block text-[10px] uppercase">Meeting Link</span>
                          <a
                            href={n.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-brand-600 hover:underline break-all"
                          >
                            {n.meetingLink}
                          </a>
                        </div>
                      )}
                      {n.location && (
                        <div className="sm:col-span-2">
                          <span className="font-semibold text-slate-500 block text-[10px] uppercase">Location</span>
                          {n.location}
                        </div>
                      )}
                      {n.instructions && (
                        <div className="sm:col-span-2 lg:col-span-4">
                          <span className="font-semibold text-slate-500 block text-[10px] uppercase">Additional Instructions</span>
                          {n.instructions}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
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
                      <div className="font-semibold text-base text-slate-900 flex flex-wrap items-center gap-2">
                        <span>{o.positionTitle} at {o.companyName}</span>
                        {o.hasUploadedFile && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                            PDF Offer {o.versionNumber && o.versionNumber > 1 ? `(v${o.versionNumber})` : ''}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                        <span>Salary: {o.salaryOffered}</span>
                        <span>· Start Date: {o.startDate}</span>
                        <span>· Sent: {new Date(o.sentAt).toLocaleDateString()}</span>
                        {o.fileName && <span>· File: {o.fileName}</span>}
                        {o.respondedAt && (
                          <span>· Responded: {new Date(o.respondedAt).toLocaleString()}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleViewOffer(o)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {o.hasUploadedFile
                          ? 'View Offer PDF'
                          : isExpanded
                            ? 'Hide Offer Letter'
                            : 'View Offer Letter'}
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
                        {o.status === 'ACCEPTED' && o.activeAcceptedOffer === false
                          ? 'ACCEPTED (EXITED)'
                          : o.status}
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
                    const blockedByActiveOffer =
                      Boolean(o.blockedByOtherActiveOffer) ||
                      offers.some(
                        (other) => other.status === 'ACCEPTED' && other.activeAcceptedOffer !== false && other.id !== o.id
                      );
                    const activeCompanyLabel =
                      o.activeOfferCompanyName ||
                      offers.find((other) => other.status === 'ACCEPTED' && other.activeAcceptedOffer !== false && other.id !== o.id)?.companyName ||
                      'another company';
                    const multiplePendingSameCompany = offers.filter(
                      (other) => other.companyId === o.companyId && other.status === 'PENDING'
                    ).length > 1;
                    return (
                    <div className="border-t border-slate-100 pt-3 space-y-3">
                      {blockedByActiveOffer && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                          You currently have an active accepted offer or employment with {activeCompanyLabel}. You can accept a new offer once your current offboarding is completed.
                        </div>
                      )}
                      {!blockedByActiveOffer && multiplePendingSameCompany && (
                        <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-xs text-sky-800">
                          You have multiple offers from {o.companyName}. Accepting this offer will automatically close your other pending offer(s) from {o.companyName}.
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy || blockedByActiveOffer}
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

      {/* 5. Full-Page Candidate Profile (Read-Only Default + Explicit Update Mode) */}
      {activeTab === 'profile' && profile && (
        <form onSubmit={handleSaveProfile} noValidate className="w-full space-y-6">
          {/* Top Hero Header & Action Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="h-14 w-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl font-bold shrink-0">
                  {(profile.fullName || 'C').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900 truncate">
                      {profile.fullName || 'Candidate Profile'}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        profileCompleteness.complete
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {profileCompleteness.complete ? 'Profile Complete' : 'Incomplete Mandatory Info'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {profile.headline || profile.currentDesignation || 'Add your professional headline & role'}
                    {profile.email ? ` · ${profile.email}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setChangePasswordOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition"
                >
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  Change Password
                </button>
                {!editingProfile ? (
                  <button
                    type="button"
                    onClick={() => setEditingProfile(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition"
                  >
                    Update Profile
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelEditProfile}
                      className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
                    >
                      {savingProfile ? 'Saving...' : 'Save Changes'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Weighted Profile Completeness Breakdown */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-800">
                  Profile Completeness: <span className="text-indigo-700 text-sm">{profileCompleteness.percent}%</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Weighted across Basic Info (25%), Contact (20%), Summary (10%), Skills (15%), Education (15%), Experience (10%), Resume (5%)
                </div>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    profileCompleteness.complete ? 'bg-emerald-600' : 'bg-indigo-600'
                  }`}
                  style={{ width: `${profileCompleteness.percent}%` }}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
                <div>
                  <div className="text-[11px] font-semibold text-emerald-700 mb-1">
                    Completed Sections ({profileCompleteness.completedSections.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {profileCompleteness.completedSections.length === 0 ? (
                      <span className="text-slate-400">None yet</span>
                    ) : (
                      profileCompleteness.completedSections.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px]">
                          {s}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-600 mb-1">
                    Incomplete Sections ({profileCompleteness.incompleteSections.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {profileCompleteness.incompleteSections.length === 0 ? (
                      <span className="text-emerald-600 font-medium">All sections complete</span>
                    ) : (
                      profileCompleteness.incompleteSections.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[11px]">
                          {s}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-rose-700 mb-1">
                    Missing Mandatory Info ({profileCompleteness.missingMandatory.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {profileCompleteness.missingMandatory.length === 0 ? (
                      <span className="text-emerald-600 font-medium">All mandatory fields provided</span>
                    ) : (
                      profileCompleteness.missingMandatory.map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px]">
                          {m}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 1: Basic & Contact Information */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              Basic &amp; Contact Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                {editingProfile ? (
                  <>
                    <input
                      value={profile.fullName || ''}
                      onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.fullName ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.fullName && <p className="text-rose-600 mt-1">{profileErrors.fullName}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-900 font-medium py-1">{profile.fullName || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                {editingProfile ? (
                  <>
                    <input
                      type="email"
                      value={profile.email || ''}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.email ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.email && <p className="text-rose-600 mt-1">{profileErrors.email}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-900 font-medium py-1">{profile.email || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Phone Number <span className="text-rose-500">*</span>
                </label>
                {editingProfile ? (
                  <>
                    <input
                      type="tel"
                      value={profile.phone || ''}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.phone ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.phone && <p className="text-rose-600 mt-1">{profileErrors.phone}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-900 font-medium py-1">{profile.phone || '—'}</div>
                )}
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">
                  Complete Address <span className="text-rose-500">*</span>
                </label>
                {editingProfile ? (
                  <>
                    <input
                      value={profile.address || ''}
                      onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                      placeholder="House/Flat No., Street, Area, Landmark"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.address ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.address && <p className="text-rose-600 mt-1">{profileErrors.address}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-900 py-1">{profile.address || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">City <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <>
                    <input
                      value={profile.city || ''}
                      onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                      onBlur={() => validateSingleProfileField('city', profile)}
                      placeholder="e.g. Pune"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.city ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.city && <p className="text-rose-600 mt-1">{profileErrors.city}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.city || '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">State <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <>
                    <input
                      value={profile.state || ''}
                      onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                      onBlur={() => validateSingleProfileField('state', profile)}
                      placeholder="e.g. Maharashtra"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.state ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.state && <p className="text-rose-600 mt-1">{profileErrors.state}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.state || '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Country / PIN Code <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={profile.country || ''} onChange={(e) => setProfile({ ...profile, country: e.target.value })} placeholder="Country" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                      <input
                        value={profile.postalCode || ''}
                        onChange={(e) => setProfile({ ...profile, postalCode: e.target.value })}
                        onBlur={() => validateSingleProfileField('postalCode', profile)}
                        placeholder="6-digit PIN"
                        className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.postalCode ? 'border-rose-500' : 'border-slate-300'}`}
                      />
                    </div>
                    {profileErrors.postalCode && <p className="text-rose-600 mt-1">{profileErrors.postalCode}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-800 py-1">{[profile.country, profile.postalCode].filter(Boolean).join(' · ') || '—'}</div>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Skills & Education */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              Skills &amp; Education
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Skills <span className="text-rose-500">*</span>
                </label>
                {editingProfile ? (
                  <>
                    <input
                      value={profile.skills || ''}
                      onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                      placeholder="Java, Spring Boot, React, PostgreSQL"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.skills ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.skills && <p className="text-rose-600 mt-1">{profileErrors.skills}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-900 py-1">{profile.skills || profile.primarySkills || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Education Qualification <span className="text-rose-500">*</span>
                </label>
                {editingProfile ? (
                  <>
                    <input
                      value={profile.educationalQualification || ''}
                      onChange={(e) => setProfile({ ...profile, educationalQualification: e.target.value })}
                      placeholder="e.g. B.Tech in Computer Science"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.educationalQualification ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.educationalQualification && <p className="text-rose-600 mt-1">{profileErrors.educationalQualification}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-900 py-1">{profile.educationalQualification || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Specialization <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <input value={profile.specialization || ''} onChange={(e) => setProfile({ ...profile, specialization: e.target.value })} placeholder="e.g. Software Engineering" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.specialization || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Certifications <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <input value={profile.certifications || ''} onChange={(e) => setProfile({ ...profile, certifications: e.target.value })} placeholder="e.g. AWS Solutions Architect" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.certifications || '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Graduation Year <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <>
                    <NumericInput
                      min={1950}
                      max={new Date().getFullYear() + 6}
                      value={profile.graduationYear}
                      onChangeValue={(num) => setProfile({ ...profile, graduationYear: num })}
                      onBlur={() => validateSingleProfileField('graduationYear', profile)}
                      placeholder="e.g. 2022"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.graduationYear ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.graduationYear && <p className="text-rose-600 mt-1">{profileErrors.graduationYear}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.graduationYear ?? '—'}</div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">LinkedIn URL <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <>
                    <input
                      type="url"
                      value={profile.linkedinUrl || ''}
                      onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                      onBlur={() => validateSingleProfileField('linkedinUrl', profile)}
                      placeholder="https://linkedin.com/in/your-profile"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.linkedinUrl ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.linkedinUrl && <p className="text-rose-600 mt-1">{profileErrors.linkedinUrl}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-800 py-1 break-all">
                    {profile.linkedinUrl ? (
                      <a href={profile.linkedinUrl} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                        {profile.linkedinUrl}
                      </a>
                    ) : '—'}
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Portfolio URL <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <>
                    <input
                      type="url"
                      value={profile.portfolioUrl || ''}
                      onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })}
                      onBlur={() => validateSingleProfileField('portfolioUrl', profile)}
                      placeholder="https://github.com/username or https://yourportfolio.dev"
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${profileErrors.portfolioUrl ? 'border-rose-500' : 'border-slate-300'}`}
                    />
                    {profileErrors.portfolioUrl && <p className="text-rose-600 mt-1">{profileErrors.portfolioUrl}</p>}
                  </>
                ) : (
                  <div className="text-sm text-slate-800 py-1 break-all">
                    {profile.portfolioUrl ? (
                      <a href={profile.portfolioUrl} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                        {profile.portfolioUrl}
                      </a>
                    ) : '—'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Work Experience, Summary & Compensation (INR) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
              Professional Experience &amp; Summary
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Headline <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <input value={profile.headline || ''} onChange={(e) => setProfile({ ...profile, headline: e.target.value })} placeholder="e.g. Senior Java Backend Engineer" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.headline || '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Designation <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <input value={profile.currentDesignation || ''} onChange={(e) => setProfile({ ...profile, currentDesignation: e.target.value })} placeholder="e.g. Backend Developer" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.currentDesignation || '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Company <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <input value={profile.currentCompany || ''} onChange={(e) => setProfile({ ...profile, currentCompany: e.target.value })} placeholder="e.g. Acme Tech" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.currentCompany || '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Total Experience (Years)</label>
                {editingProfile ? (
                  <NumericInput min={0} max={60} value={profile.experienceYears} onChangeValue={(num) => setProfile({ ...profile, experienceYears: num })} placeholder="e.g. 4" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.experienceYears != null ? `${profile.experienceYears} yrs` : '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current CTC (₹ LPA)</label>
                {editingProfile ? (
                  <NumericInput allowDecimal min={0} value={profile.currentCtc} onChangeValue={(num) => setProfile({ ...profile, currentCtc: num })} placeholder="e.g. 12" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.currentCtc != null ? `₹${profile.currentCtc} LPA` : '—'}</div>
                )}
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expected CTC (₹ LPA)</label>
                {editingProfile ? (
                  <NumericInput allowDecimal min={0} value={profile.expectedCtc} onChangeValue={(num) => setProfile({ ...profile, expectedCtc: num })} placeholder="e.g. 16" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 py-1">{profile.expectedCtc != null ? `₹${profile.expectedCtc} LPA` : '—'}</div>
                )}
              </div>
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Professional Summary <span className="text-slate-400 font-normal">(Optional)</span></label>
                {editingProfile ? (
                  <textarea rows={3} value={profile.summary || ''} onChange={(e) => setProfile({ ...profile, summary: e.target.value })} placeholder="Briefly describe your background and key strengths..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                ) : (
                  <div className="text-sm text-slate-800 whitespace-pre-line py-1">{profile.summary || '—'}</div>
                )}
              </div>
            </div>
          </div>

          {/* Section 4: Resume Document (Upload / View / Download / Replace — No Parsing) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-600" />
                  Resume / CV <span className="text-rose-500">*</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supported formats: PDF, DOC, DOCX, JPG, PNG (max 5 MB). Stored as your profile document without altering your profile text.
                </p>
              </div>
            </div>

            {profile.hasUploadedResume ? (
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-emerald-950 truncate">{profile.resumeFilename}</div>
                  <div className="text-xs text-emerald-700 mt-0.5">
                    {formatFileSize(profile.resumeSizeBytes)}
                    {profile.resumeUploadedAt && ` · Uploaded ${new Date(profile.resumeUploadedAt).toLocaleDateString()}`}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleViewProfileResume()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadOwnResume()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </button>
                  {editingProfile && (
                    <>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer">
                        <Upload className="h-3.5 w-3.5" /> {uploadingResume ? 'Uploading...' : 'Replace Resume'}
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
                          disabled={uploadingResume}
                          onChange={handleResumeUpload}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleDeleteResume()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  No resume file uploaded yet. Upload your resume to complete your profile.
                  {profileErrors.resume && <p className="text-rose-600 font-medium mt-1">{profileErrors.resume}</p>}
                </div>
                <label className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold px-4 py-2 cursor-pointer hover:bg-indigo-700 shrink-0">
                  <Upload className="h-4 w-4" />
                  {uploadingResume ? 'Uploading...' : 'Upload Resume'}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
                    disabled={uploadingResume}
                    onChange={handleResumeUpload}
                    className="hidden"
                  />
                </label>
              </div>
            )}
          </div>

          {editingProfile && (
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleCancelEditProfile}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </form>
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
                    if (f) {
                      const err = validateResumeFileClient(f);
                      if (err) {
                        setToast({ type: 'error', text: err });
                        e.target.value = '';
                        return;
                      }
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
      {/* Resume Preview Modal */}
      {resumePreview && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-brand-600" />
                <span>{resumePreview.filename}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium">
                  {resumePreview.contentType}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={resumePreview.url}
                  download={resumePreview.filename}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(resumePreview.url);
                    setResumePreview(null);
                  }}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-4">
              {resumePreview.contentType.startsWith('image/') ? (
                <img
                  src={resumePreview.url}
                  alt={resumePreview.filename}
                  className="max-w-full max-h-full object-contain rounded-lg shadow"
                />
              ) : (
                <iframe
                  src={resumePreview.url}
                  title={resumePreview.filename}
                  className="w-full h-full rounded-lg bg-white border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}
      {changePasswordOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setChangePasswordOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <p className="text-xs text-slate-500">{profile?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setChangePasswordOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ChangePasswordCard
              compact
              onCancel={() => setChangePasswordOpen(false)}
              onSuccess={(msg) => {
                setChangePasswordOpen(false);
                setToast({ type: 'success', text: msg });
              }}
            />
          </div>
        </div>
      )}
    </AppShell>
  );
};
