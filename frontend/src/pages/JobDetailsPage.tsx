import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  MapPin,
  IndianRupee,
  Calendar,
  Clock,
  Users,
  GraduationCap,
  Award,
  CheckCircle2,
  AlertCircle,
  FileText,
  Layers,
  ListChecks,
  Pencil,
  Trash2,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { RichTextContent } from '../components/common/RichTextContent';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import { formatSalaryRangeDisplay } from '../utils/currency';
import { buildHrNavItems } from '../utils/hrNavigation';
import {
  formatDisplayDate,
  formatEmploymentType,
  formatJobCode,
  JOB_STATUS_STYLES,
} from '../utils/jobFormatting';
import type { ApplicationStage, CompanyModule, JobOpening, JobStatus } from '../types/platform';

const STAGE_LABELS: { key: ApplicationStage; label: string; color: string }[] = [
  { key: 'APPLIED', label: 'Applied', color: 'bg-slate-100 text-slate-700' },
  { key: 'SCREENING', label: 'Screening', color: 'bg-blue-50 text-blue-700' },
  { key: 'INTERVIEW', label: 'Interview', color: 'bg-indigo-50 text-indigo-700' },
  { key: 'SELECTED', label: 'Selected', color: 'bg-emerald-50 text-emerald-700' },
  { key: 'OFFERED', label: 'Offered', color: 'bg-amber-50 text-amber-700' },
  { key: 'HIRED', label: 'Hired', color: 'bg-emerald-600 text-white' },
  { key: 'REJECTED', label: 'Rejected', color: 'bg-red-50 text-red-700' },
];

export const JobDetailsPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [job, setJob] = useState<JobOpening | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  const loadJobDetails = useCallback(async () => {
    if (!jobId) return;
    setLoading(true);
    setError(null);
    try {
      const [mods, jobData] = await Promise.all([
        platformApi.listOwnCompanyModules(),
        platformApi.getCompanyJob(jobId),
      ]);
      setCompanyModules(mods);
      setJob(jobData);
    } catch {
      setError('Unable to load job details. The job opening may not exist or you may lack permission.');
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    void loadJobDetails();
  }, [loadJobDetails]);

  const handleStatusChange = async (nextStatus: JobStatus) => {
    if (!job) return;
    setUpdatingStatus(true);
    try {
      await platformApi.updateJobStatus(job.id, nextStatus);
      setToast({
        type: 'success',
        text: nextStatus === 'PUBLISHED' && job.status === 'CLOSED' ? 'Job opening reopened' : `Job opening marked as ${nextStatus}`,
      });
      await loadJobDetails();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to update job status' });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteJob = async () => {
    if (!job) return;
    setDeleting(true);
    try {
      await platformApi.deleteJob(job.id);
      navigate('/dashboard/hr?tab=hiring.jobs', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to delete job opening' });
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleNavChange = (tabId: string) => {
    if (tabId === 'dashboard') {
      navigate('/dashboard/hr');
    } else {
      navigate(`/dashboard/hr?tab=${encodeURIComponent(tabId)}`);
    }
  };

  const skillList = useMemo(() => {
    if (!job?.requiredSkills) return [];
    return job.requiredSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [job]);

  return (
    <AppShell
      title="Job Opening Details"
      subtitle={`Role: ${user?.roles.join(', ') || 'Member'} · Hiring & Recruitment`}
      navItems={navItems}
      activeTab="hiring.jobs"
      onTabChange={handleNavChange}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Back Navigation */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=hiring.jobs')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Job Openings
          </button>

          {job && (hasPerm('hiring.jobs.update') || hasPerm('hiring.jobs.delete')) && (
            <div className="flex items-center gap-2">
              {hasPerm('hiring.jobs.update') && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/hr/jobs/${job.id}/edit`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Update
                  </button>
                  {job.status !== 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange('PUBLISHED')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 transition"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {job.status === 'CLOSED' ? 'Reopen Job' : 'Publish Job'}
                    </button>
                  )}
                  {job.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => void handleStatusChange('CLOSED')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold disabled:opacity-50 transition"
                    >
                      Close Job
                    </button>
                  )}
                </>
              )}
              {hasPerm('hiring.jobs.delete') && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-xs font-semibold transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-4 animate-pulse">
            <div className="h-6 w-32 bg-slate-200 rounded" />
            <div className="h-8 w-72 bg-slate-200 rounded" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
              <div className="h-14 bg-slate-100 rounded-lg" />
              <div className="h-14 bg-slate-100 rounded-lg" />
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
              <div className="text-sm font-semibold">Failed to load job opening</div>
              <div className="text-xs text-red-600 mt-1">{error}</div>
            </div>
          </div>
        )}

        {/* Job Details Content */}
        {!loading && !error && job && (
          <>
            {/* Header Summary Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      title={job.id}
                      className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded border border-slate-200"
                    >
                      {formatJobCode(job.id)}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${JOB_STATUS_STYLES[job.status]}`}
                    >
                      {job.status}
                    </span>
                    {job.departmentName && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-50 text-brand-700 border border-brand-100">
                        {job.departmentName}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{job.title}</h2>
                  <p className="text-xs text-slate-500">
                    Full System Job ID: <span className="font-mono">{job.id}</span>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/hr?tab=hiring.applications&jobId=${job.id}`)}
                    className="group text-left bg-brand-50/70 hover:bg-brand-100/80 border border-brand-200 rounded-xl px-4 py-3 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-brand-700 group-hover:underline">
                      Total Applicants →
                    </div>
                    <div className="text-2xl font-bold text-brand-900 mt-0.5">
                      {job.applicationCount ?? 0}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/hr?tab=hiring.applications&jobId=${job.id}&stages=APPLIED`)}
                    className="group text-left bg-emerald-50/70 hover:bg-emerald-100/80 border border-emerald-200 rounded-xl px-4 py-3 transition cursor-pointer"
                  >
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 group-hover:underline">
                      New Applications →
                    </div>
                    <div className="text-2xl font-bold text-emerald-900 mt-0.5">
                      {job.newApplications ?? job.newApplicationsToday ?? 0}
                    </div>
                  </button>
                </div>
              </div>

              {/* Key Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Location</div>
                    <div className="font-medium text-slate-800">{job.location || 'Not specified'}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <Briefcase className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Employment Type</div>
                    <div className="font-medium text-slate-800">{formatEmploymentType(job.employmentType)}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <IndianRupee className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Salary / Compensation</div>
                    <div className="font-medium text-slate-800">{formatSalaryRangeDisplay(job)}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <Calendar className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Date of Posting</div>
                    <div className="font-medium text-slate-800">
                      {formatDisplayDate(job.publishedAt || job.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <Clock className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Application Deadline</div>
                    <div className="font-medium text-slate-800">
                      {formatDisplayDate(job.applicationDeadline)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <Users className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-400">Vacancies</div>
                    <div className="font-medium text-slate-800">
                      {job.vacancies ?? 1} {(job.vacancies ?? 1) === 1 ? 'position' : 'positions'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Job Description & Responsibilities */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-600" /> Job Description & Responsibilities
              </h3>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-700">Description</div>
                <RichTextContent content={job.description} />
              </div>

              {job.responsibilities && (
                <div className="space-y-1.5 border-t border-slate-100 pt-4">
                  <div className="text-xs font-semibold text-slate-700">Key Responsibilities</div>
                  <RichTextContent content={job.responsibilities} />
                </div>
              )}
            </div>

            {/* Requirements & Qualifications */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                <Award className="h-4 w-4 text-brand-600" /> Requirements & Qualifications
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-slate-400" /> Educational Qualifications
                  </div>
                  <div className="text-sm text-slate-800">
                    {job.educationalQualifications || 'Not specified'}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" /> Experience Requirements
                  </div>
                  <div className="text-sm text-slate-800">
                    {job.experienceRequirements || 'Not specified'}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700">Required Skills</div>
                {skillList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {skillList.map((skill, index) => (
                      <span
                        key={`${skill}-${index}`}
                        className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-100 text-xs font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-slate-500">Not specified</div>
                )}
              </div>

              {job.requirements && (
                <div className="space-y-1.5 border-t border-slate-100 pt-4">
                  <div className="text-xs font-semibold text-slate-700">Additional Requirements</div>
                  <RichTextContent content={job.requirements} />
                </div>
              )}
            </div>

            {/* Application Statistics */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-brand-600" /> Application Statistics
                </h3>
                {hasPerm('hiring.applications.view') && (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/hr?tab=hiring.applications')}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline"
                  >
                    Open in Application Tracking (ATS) →
                  </button>
                )}
              </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {STAGE_LABELS.map((stage) => (
                  <div
                    key={stage.key}
                    className="rounded-lg border border-slate-200 p-3 text-center space-y-1"
                  >
                    <div className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${stage.color}`}>
                      {stage.label}
                    </div>
                    <div className="text-lg font-bold text-slate-900">
                      {job.stageCounts?.[stage.key] ?? 0}
                    </div>
                  </div>
                ))}
              </div>

              {job.pipelineStages && job.pipelineStages.length > 0 && (
                <div className="border-t border-slate-100 pt-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase">
                    Configured Selection Process Pipeline
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {job.pipelineStages.map((st, idx) => (
                      <React.Fragment key={st.key}>
                        {idx > 0 && <span className="text-slate-300 text-xs">→</span>}
                        <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                          {st.label}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Candidate Application Form Configuration */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-brand-600" /> Candidate Application Form Configuration
                </h3>
                <span className="text-xs text-slate-500">
                  {job.applicationFormFields?.length || 0} configured{' '}
                  {(job.applicationFormFields?.length || 0) === 1 ? 'field' : 'fields'}
                </span>
              </div>

              {!job.applicationFormFields || job.applicationFormFields.length === 0 ? (
                <div className="text-sm text-slate-500 bg-slate-50 p-4 rounded-lg border border-slate-100">
                  Standard candidate profile and cover letter only (no custom application fields configured).
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {job.applicationFormFields.map((field) => (
                    <div
                      key={field.key}
                      className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">{field.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[10px] font-semibold uppercase">
                            {field.type}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              field.required
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {field.required ? 'Required' : 'Optional'}
                          </span>
                        </div>
                      </div>
                      {field.description && (
                        <p className="text-xs text-slate-600">{field.description}</p>
                      )}
                      {field.placeholder && (
                        <p className="text-xs text-slate-400">Hint: {field.placeholder}</p>
                      )}
                      {field.options && field.options.length > 0 && (
                        <div className="text-xs text-slate-600 pt-1">
                          Options: {field.options.join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmDeleteModal
        open={confirmDeleteOpen}
        title="Delete Job Opening"
        message={
          job
            ? `Are you sure you want to delete "${job.title}" (${formatJobCode(job.id)})? Associated job applications for this requisition will be removed, while centralized candidate records remain intact.`
            : ''
        }
        confirmLabel="Delete Job"
        busy={deleting}
        onCancel={() => !deleting && setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDeleteJob()}
      />
    </AppShell>
  );
};
