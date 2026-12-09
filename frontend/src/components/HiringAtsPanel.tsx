import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Mail,
  FileText,
  ArrowRight,
  Search,
  Eye,
  Users,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { platformApi } from '../api/platformApi';
import type {
  ApplicationStage,
  JobApplication,
  JobOpening,
} from '../types/platform';
import { formatCandidateCode, formatJobCode } from '../utils/jobFormatting';

interface HiringAtsPanelProps {
  jobs: JobOpening[];
  applications: JobApplication[];
  canManageApplications?: boolean;
  canManageInterviews?: boolean;
  canSendOffers?: boolean;
  onRefresh?: () => Promise<void>;
  onNotify?: (type: 'success' | 'error', text: string) => void;
  onNavigateToOffer?: (applicationId: string, jobTitle: string) => void;
}

const WORKFLOW_STAGES: { key: ApplicationStage; label: string }[] = [
  { key: 'APPLIED', label: 'Applied' },
  { key: 'SCREENING', label: 'Screening' },
  { key: 'INTERVIEW', label: 'Interview' },
  { key: 'SELECTED', label: 'Selected' },
  { key: 'OFFERED', label: 'Offered' },
  { key: 'HIRED', label: 'Hired' },
];

export const STAGE_BADGE_CLASSES: Record<ApplicationStage, string> = {
  APPLIED: 'bg-slate-100 text-slate-700',
  SCREENING: 'bg-blue-50 text-blue-700 border border-blue-200',
  INTERVIEW: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  SELECTED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  OFFERED: 'bg-amber-50 text-amber-700 border border-amber-200',
  HIRED: 'bg-emerald-600 text-white',
  REJECTED: 'bg-red-50 text-red-700 border border-red-200',
};

export const HiringAtsPanel: React.FC<HiringAtsPanelProps> = ({
  jobs,
  applications,
  canManageApplications = false,
  onRefresh,
  onNotify,
}) => {
  const navigate = useNavigate();
  const roleScrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<ApplicationStage | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<JobApplication | null>(null);
  const [deleting, setDeleting] = useState(false);

  const scrollRoles = (direction: 'left' | 'right') => {
    if (!roleScrollRef.current) return;
    roleScrollRef.current.scrollBy({
      left: direction === 'left' ? -300 : 300,
      behavior: 'smooth',
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await platformApi.deleteApplication(deleteTarget.id);
      onNotify?.('success', `Deleted application for ${deleteTarget.candidateName}`);
      setDeleteTarget(null);
      if (onRefresh) {
        await onRefresh();
      }
    } catch {
      onNotify?.('error', 'Failed to delete candidate application');
    } finally {
      setDeleting(false);
    }
  };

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
      const candidateCode = formatCandidateCode(a.id).toLowerCase();
      const jobCode = formatJobCode(a.jobId).toLowerCase();
      return (
        candidateCode.includes(q) ||
        a.id.toLowerCase().includes(q) ||
        jobCode.includes(q) ||
        a.candidateName.toLowerCase().includes(q) ||
        a.candidateEmail.toLowerCase().includes(q) ||
        (a.candidateSkills || '').toLowerCase().includes(q) ||
        (a.candidateHeadline || '').toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q)
      );
    });
  }, [applicationsForRole, stageFilter, searchQuery]);

  return (
    <div className="space-y-4">
      {/* 1. Applications Received Per Role (Single-Row Horizontal Scroll) */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-brand-600" /> Applications Received by Role
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 hidden sm:inline">
              {jobs.length} roles · {applications.length} total applications
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollRoles('left')}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                title="Scroll left"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => scrollRoles('right')}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition"
                title="Scroll right"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={roleScrollRef}
          className="flex flex-nowrap gap-3 overflow-x-auto pb-2"
        >
          <button
            type="button"
            onClick={() => {
              setSelectedJobId('ALL');
              setStageFilter('ALL');
            }}
            className={`min-w-[240px] max-w-[260px] shrink-0 text-left p-3.5 rounded-xl border transition ${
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
            <div className="mt-1 font-semibold text-sm text-slate-900 truncate">All Open & Closed Roles</div>
            <div className="mt-2 text-xs text-slate-500 truncate">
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
                className={`min-w-[240px] max-w-[260px] shrink-0 text-left p-3.5 rounded-xl border transition ${
                  selectedJobId === job.id
                    ? 'border-brand-600 bg-brand-50/50 ring-1 ring-brand-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {formatJobCode(job.id)}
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

          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Candidate ID, name, email, or job..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
          </div>
        </div>
      </div>

      {/* 3. Candidate Horizontal Rows */}
      {filteredApplications.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-900">No applications found</div>
          <p className="text-xs text-slate-500">
            No applications match the selected role, workflow stage, or search query.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Desktop Column Header */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <div className="col-span-2">Candidate ID</div>
            <div className="col-span-2">Candidate Name</div>
            <div className="col-span-3">Email Address</div>
            <div className="col-span-2">Applied Job</div>
            <div className="col-span-2">Application Status</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          {filteredApplications.map((app) => (
            <div
              key={app.id}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/dashboard/hr/applications/${app.id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(`/dashboard/hr/applications/${app.id}`);
                }
              }}
              className="bg-white rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-slate-50/40 transition px-4 py-3.5 sm:px-5 cursor-pointer"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 lg:gap-4 items-center">
                {/* Unique Candidate ID */}
                <div className="lg:col-span-2 flex items-center gap-2 min-w-0">
                  <span
                    title={app.id}
                    className="font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded border border-slate-200/80 truncate"
                  >
                    {formatCandidateCode(app.id)}
                  </span>
                  <span
                    className={`lg:hidden px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STAGE_BADGE_CLASSES[app.stage]}`}
                  >
                    {app.stage}
                  </span>
                </div>

                {/* Candidate Name */}
                <div className="lg:col-span-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-sm text-slate-900 truncate" title={app.candidateName}>
                      {app.candidateName}
                    </span>
                    {(app.hasUploadedResume || app.resumeSnapshotUrl) && (
                      <FileText
                        className="h-3.5 w-3.5 text-brand-600 shrink-0"
                        aria-label="Resume attached"
                      />
                    )}
                  </div>
                  {app.candidateHeadline && (
                    <div className="text-xs text-slate-500 truncate mt-0.5">{app.candidateHeadline}</div>
                  )}
                </div>

                {/* Email Address */}
                <div className="lg:col-span-3 flex items-center gap-1.5 text-xs text-slate-600 min-w-0">
                  <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate" title={app.candidateEmail}>
                    {app.candidateEmail}
                  </span>
                </div>

                {/* Applied Job Title + Job ID */}
                <div className="lg:col-span-2 min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate" title={app.jobTitle}>
                    {app.jobTitle}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400 truncate">
                    {formatJobCode(app.jobId)}
                  </div>
                </div>

                {/* Application Status */}
                <div className="lg:col-span-2 hidden lg:flex items-center">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STAGE_BADGE_CLASSES[app.stage]}`}
                  >
                    {app.stage}
                  </span>
                </div>

                {/* View & Delete Buttons aligned to extreme right */}
                <div className="lg:col-span-1 sm:col-span-2 flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/dashboard/hr/applications/${app.id}`);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-brand-50 hover:border-brand-300 hover:text-brand-700 text-xs font-semibold text-slate-700 transition"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                  {canManageApplications && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(app);
                      }}
                      title="Delete candidate application"
                      className="inline-flex items-center justify-center p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Candidate Application"
        message={
          deleteTarget
            ? `Are you sure you really want to delete ${deleteTarget.candidateName} (${formatCandidateCode(deleteTarget.id)})? This will remove the application and any linked interviews.`
            : ''
        }
        confirmLabel="Delete Candidate"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
