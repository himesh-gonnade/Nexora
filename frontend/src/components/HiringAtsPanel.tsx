import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AtsFilterPanel, countActiveFilters, type FilterChip } from './AtsFilterPanel';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { platformApi } from '../api/platformApi';
import type {
  ApplicationFilterParams,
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
  const [searchParams, setSearchParams] = useSearchParams();
  const roleScrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string>(() => searchParams.get('jobId') || 'ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<ApplicationFilterParams>(() => {
    const ad = searchParams.get('appliedDate');
    const st = searchParams.get('stages');
    const stages = st ? (st.split(',').filter(Boolean) as ApplicationStage[]) : undefined;
    if (ad === 'today') return { today: true, ...(stages?.length ? { stages } : {}) };
    if (ad) return { appliedDate: ad, ...(stages?.length ? { stages } : {}) };
    return stages?.length ? { stages } : {};
  });
  const [appliedFilters, setAppliedFilters] = useState<ApplicationFilterParams>(() => {
    const ad = searchParams.get('appliedDate');
    const st = searchParams.get('stages');
    const stages = st ? (st.split(',').filter(Boolean) as ApplicationStage[]) : undefined;
    if (ad === 'today') return { today: true, ...(stages?.length ? { stages } : {}) };
    if (ad) return { appliedDate: ad, ...(stages?.length ? { stages } : {}) };
    return stages?.length ? { stages } : {};
  });

  useEffect(() => {
    const paramJobId = searchParams.get('jobId');
    const paramAppliedDate = searchParams.get('appliedDate');
    const paramStages = searchParams.get('stages');
    const stages = paramStages ? (paramStages.split(',').filter(Boolean) as ApplicationStage[]) : undefined;
    if (paramJobId) {
      setSelectedJobId(paramJobId);
      setPage(0);
    }
    if (paramAppliedDate === 'today') {
      setAppliedFilters((prev) => ({ ...prev, today: true, appliedDate: undefined, appliedFrom: undefined, appliedTo: undefined, ...(stages?.length ? { stages } : {}) }));
      setDraftFilters((prev) => ({ ...prev, today: true, appliedDate: undefined, appliedFrom: undefined, appliedTo: undefined, ...(stages?.length ? { stages } : {}) }));
      setPage(0);
    } else if (paramAppliedDate) {
      setAppliedFilters((prev) => ({ ...prev, appliedDate: paramAppliedDate, today: undefined, ...(stages?.length ? { stages } : {}) }));
      setDraftFilters((prev) => ({ ...prev, appliedDate: paramAppliedDate, today: undefined, ...(stages?.length ? { stages } : {}) }));
      setPage(0);
    } else if (stages?.length) {
      setAppliedFilters((prev) => ({ ...prev, stages, today: undefined, appliedDate: undefined }));
      setDraftFilters((prev) => ({ ...prev, stages, today: undefined, appliedDate: undefined }));
      setPage(0);
    } else if (paramJobId) {
      setAppliedFilters((prev) => ({ ...prev, today: undefined, appliedDate: undefined }));
      setDraftFilters((prev) => ({ ...prev, today: undefined, appliedDate: undefined }));
    }
  }, [searchParams]);
  const [page, setPage] = useState(0);
  const pageSize = 15;
  const [pagedApps, setPagedApps] = useState<JobApplication[]>(applications);
  const [totalElements, setTotalElements] = useState(applications.length);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JobApplication | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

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

  const selectedJob = useMemo(
    () => (selectedJobId === 'ALL' ? null : jobs.find((j) => j.id === selectedJobId) || null),
    [jobs, selectedJobId]
  );

  const activeWorkflowTabs = useMemo(() => {
    if (selectedJob && selectedJob.pipelineStages && selectedJob.pipelineStages.length > 0) {
      return selectedJob.pipelineStages.map((s) => ({
        filterKey: s.key,
        label: s.label,
        mappedStage: s.mappedStage,
        isCustomKey: true,
      }));
    }
    return WORKFLOW_STAGES.map((s) => ({
      filterKey: s.key,
      label: s.label,
      mappedStage: s.key,
      isCustomKey: false,
    }));
  }, [selectedJob]);

  const applicationsForRole = useMemo(() => {
    if (selectedJobId === 'ALL') return applications;
    return applications.filter((a) => a.jobId === selectedJobId);
  }, [applications, selectedJobId]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: applicationsForRole.length, REJECTED: 0 };
    for (const tab of activeWorkflowTabs) {
      counts[tab.filterKey] = 0;
    }
    for (const app of applicationsForRole) {
      if (app.stage === 'REJECTED') {
        counts.REJECTED = (counts.REJECTED || 0) + 1;
        continue;
      }
      if (selectedJob && selectedJob.pipelineStages && selectedJob.pipelineStages.length > 0) {
        const key =
          app.currentStageKey && activeWorkflowTabs.some((t) => t.filterKey === app.currentStageKey)
            ? app.currentStageKey
            : activeWorkflowTabs.find((t) => t.mappedStage === app.stage)?.filterKey;
        if (key) {
          counts[key] = (counts[key] || 0) + 1;
        }
      } else {
        counts[app.stage] = (counts[app.stage] || 0) + 1;
      }
    }
    return counts;
  }, [applicationsForRole, activeWorkflowTabs, selectedJob]);

  const fetchFilteredApplications = useCallback(async () => {
    setLoadingApps(true);
    setAppsError(null);
    try {
      const params: ApplicationFilterParams = {
        ...appliedFilters,
        page,
        size: pageSize,
        search: debouncedSearch.trim() || undefined,
      };
      if (selectedJobId !== 'ALL') {
        params.jobId = selectedJobId;
      }
      if (stageFilter !== 'ALL') {
        if (stageFilter === 'REJECTED') {
          params.stages = ['REJECTED'];
        } else if (selectedJob && selectedJob.pipelineStages && selectedJob.pipelineStages.length > 0) {
          params.pipelineStageKey = stageFilter;
        } else {
          params.stages = [stageFilter as ApplicationStage];
        }
      }
      const res = await platformApi.searchCompanyApplications(params);
      setPagedApps(res.content);
      setTotalElements(res.totalElements);
      setTotalPages(res.totalPages);
    } catch {
      setAppsError('Unable to load candidate applications. Please retry.');
      onNotify?.('error', 'Failed to filter candidate applications');
    } finally {
      setLoadingApps(false);
    }
  }, [appliedFilters, page, pageSize, debouncedSearch, selectedJobId, stageFilter, selectedJob, onNotify]);

  useEffect(() => {
    void fetchFilteredApplications();
  }, [fetchFilteredApplications, applications]);

  const activeFilterCount = useMemo(() => countActiveFilters(appliedFilters), [appliedFilters]);

  const filterChips: FilterChip[] = useMemo(() => {
    const chips: FilterChip[] = [];
    const updateApplied = (patch: Partial<ApplicationFilterParams>) => {
      const next = { ...appliedFilters, ...patch };
      setAppliedFilters(next);
      setDraftFilters(next);
      setPage(0);
    };

    appliedFilters.designations?.forEach((d) =>
      chips.push({
        key: `desig-${d}`,
        label: `Role: ${d}`,
        onRemove: () =>
          updateApplied({ designations: appliedFilters.designations?.filter((x) => x !== d) }),
      })
    );
    if (appliedFilters.preferredRole) {
      chips.push({
        key: 'prefRole',
        label: `Preferred: ${appliedFilters.preferredRole}`,
        onRemove: () => updateApplied({ preferredRole: undefined }),
      });
    }
    if (appliedFilters.currentCompany) {
      chips.push({
        key: 'currCo',
        label: `Company: ${appliedFilters.currentCompany}`,
        onRemove: () => updateApplied({ currentCompany: undefined }),
      });
    }
    if (appliedFilters.minExperience !== undefined || appliedFilters.maxExperience !== undefined) {
      chips.push({
        key: 'exp',
        label: `Exp: ${appliedFilters.minExperience ?? 0}–${appliedFilters.maxExperience ?? '∞'} yrs`,
        onRemove: () => updateApplied({ minExperience: undefined, maxExperience: undefined }),
      });
    }
    if (
      appliedFilters.minRelevantExperience !== undefined ||
      appliedFilters.maxRelevantExperience !== undefined
    ) {
      chips.push({
        key: 'relExp',
        label: `Rel Exp: ${appliedFilters.minRelevantExperience ?? 0}–${appliedFilters.maxRelevantExperience ?? '∞'} yrs`,
        onRemove: () =>
          updateApplied({ minRelevantExperience: undefined, maxRelevantExperience: undefined }),
      });
    }
    if (appliedFilters.employmentTypePreference) {
      chips.push({
        key: 'empType',
        label: `Type: ${appliedFilters.employmentTypePreference}`,
        onRemove: () => updateApplied({ employmentTypePreference: undefined }),
      });
    }
    if (appliedFilters.minCurrentCtc !== undefined || appliedFilters.maxCurrentCtc !== undefined) {
      chips.push({
        key: 'currCtc',
        label: `Current CTC: ${appliedFilters.minCurrentCtc ?? 0}–${appliedFilters.maxCurrentCtc ?? '∞'}`,
        onRemove: () => updateApplied({ minCurrentCtc: undefined, maxCurrentCtc: undefined }),
      });
    }
    if (appliedFilters.minExpectedCtc !== undefined || appliedFilters.maxExpectedCtc !== undefined) {
      chips.push({
        key: 'expCtc',
        label: `Expected CTC: ${appliedFilters.minExpectedCtc ?? 0}–${appliedFilters.maxExpectedCtc ?? '∞'}`,
        onRemove: () => updateApplied({ minExpectedCtc: undefined, maxExpectedCtc: undefined }),
      });
    }
    if (appliedFilters.ctcNegotiable !== undefined) {
      chips.push({
        key: 'ctcNeg',
        label: appliedFilters.ctcNegotiable ? 'CTC: Negotiable' : 'CTC: Non-negotiable',
        onRemove: () => updateApplied({ ctcNegotiable: undefined }),
      });
    }
    appliedFilters.noticePeriods?.forEach((np) =>
      chips.push({
        key: `np-${np}`,
        label: `Notice: ${np.replace(/_/g, ' ')}`,
        onRemove: () =>
          updateApplied({ noticePeriods: appliedFilters.noticePeriods?.filter((x) => x !== np) }),
      })
    );
    if (appliedFilters.earliestJoiningBefore) {
      chips.push({
        key: 'joining',
        label: `Join before: ${appliedFilters.earliestJoiningBefore}`,
        onRemove: () => updateApplied({ earliestJoiningBefore: undefined }),
      });
    }
    if (appliedFilters.servingNoticePeriod !== undefined) {
      chips.push({
        key: 'serving',
        label: `Serving Notice: ${appliedFilters.servingNoticePeriod ? 'Yes' : 'No'}`,
        onRemove: () => updateApplied({ servingNoticePeriod: undefined }),
      });
    }
    appliedFilters.skills?.forEach((s) =>
      chips.push({
        key: `skill-${s}`,
        label: `Skill: ${s}`,
        onRemove: () => updateApplied({ skills: appliedFilters.skills?.filter((x) => x !== s) }),
      })
    );
    appliedFilters.primarySkills?.forEach((s) =>
      chips.push({
        key: `pskill-${s}`,
        label: `Primary: ${s}`,
        onRemove: () =>
          updateApplied({ primarySkills: appliedFilters.primarySkills?.filter((x) => x !== s) }),
      })
    );
    if (appliedFilters.educationalQualification) {
      chips.push({
        key: 'edu',
        label: `Edu: ${appliedFilters.educationalQualification}`,
        onRemove: () => updateApplied({ educationalQualification: undefined }),
      });
    }
    if (appliedFilters.specialization) {
      chips.push({
        key: 'spec',
        label: `Spec: ${appliedFilters.specialization}`,
        onRemove: () => updateApplied({ specialization: undefined }),
      });
    }
    if (appliedFilters.certifications) {
      chips.push({
        key: 'cert',
        label: `Cert: ${appliedFilters.certifications}`,
        onRemove: () => updateApplied({ certifications: undefined }),
      });
    }
    if (appliedFilters.jobTitle) {
      chips.push({
        key: 'jTitle',
        label: `Job: ${appliedFilters.jobTitle}`,
        onRemove: () => updateApplied({ jobTitle: undefined }),
      });
    }
    if (appliedFilters.jobCode) {
      chips.push({
        key: 'jCode',
        label: `Job Code: ${appliedFilters.jobCode}`,
        onRemove: () => updateApplied({ jobCode: undefined }),
      });
    }
    appliedFilters.stages?.forEach((st) =>
      chips.push({
        key: `st-${st}`,
        label: `Status: ${st}`,
        onRemove: () => updateApplied({ stages: appliedFilters.stages?.filter((x) => x !== st) }),
      })
    );
    if (appliedFilters.pipelineStageKey) {
      chips.push({
        key: 'pStage',
        label: `Stage Key: ${appliedFilters.pipelineStageKey}`,
        onRemove: () => updateApplied({ pipelineStageKey: undefined }),
      });
    }
    if (selectedJobId !== 'ALL') {
      chips.push({
        key: 'selectedJob',
        label: selectedJob
          ? `Job: ${formatJobCode(selectedJob.id)} · ${selectedJob.title}`
          : `Job: ${formatJobCode(selectedJobId)}`,
        onRemove: () => {
          setSelectedJobId('ALL');
          setPage(0);
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('jobId');
          setSearchParams(nextParams, { replace: true });
        },
      });
    }
    if (appliedFilters.today) {
      chips.push({
        key: 'today',
        label: 'Submitted: Today',
        onRemove: () => {
          updateApplied({ today: undefined });
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('appliedDate');
          setSearchParams(nextParams, { replace: true });
        },
      });
    }
    if (appliedFilters.appliedDate) {
      chips.push({
        key: 'appliedDate',
        label: `Submitted: ${appliedFilters.appliedDate}`,
        onRemove: () => {
          updateApplied({ appliedDate: undefined });
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete('appliedDate');
          setSearchParams(nextParams, { replace: true });
        },
      });
    }
    if (appliedFilters.appliedFrom || appliedFilters.appliedTo) {
      chips.push({
        key: 'dateRange',
        label: `Applied: ${appliedFilters.appliedFrom || '...'} → ${appliedFilters.appliedTo || '...'}`,
        onRemove: () => updateApplied({ appliedFrom: undefined, appliedTo: undefined }),
      });
    }
    if (appliedFilters.customFields) {
      Object.entries(appliedFilters.customFields).forEach(([cfKey, cfVal]) => {
        if (!cfVal || !cfVal.trim()) return;
        chips.push({
          key: `cf-${cfKey}`,
          label: `${cfKey.replace(/_/g, ' ')}: ${cfVal}`,
          onRemove: () => {
            const nextCf = { ...(appliedFilters.customFields || {}) };
            delete nextCf[cfKey];
            updateApplied({ customFields: Object.keys(nextCf).length > 0 ? nextCf : undefined });
          },
        });
      });
    }
    return chips;
  }, [appliedFilters, selectedJobId, selectedJob, searchParams, setSearchParams]);

  const handleClearAllFilters = () => {
    setDraftFilters({});
    setAppliedFilters({});
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedJobId('ALL');
    setStageFilter('ALL');
    setPage(0);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('jobId');
    nextParams.delete('appliedDate');
    setSearchParams(nextParams, { replace: true });
  };

  const filteredApplications = pagedApps;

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
            {activeWorkflowTabs.map((st, idx) => (
              <React.Fragment key={st.filterKey}>
                {idx > 0 && <ArrowRight className="h-3 w-3 text-slate-300 hidden sm:inline" />}
                <button
                  type="button"
                  onClick={() => setStageFilter(st.filterKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    stageFilter === st.filterKey
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st.label} ({stageCounts[st.filterKey] || 0})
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

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Candidate ID, name, email, skills, or job..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setFilterOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition shrink-0 ${
                filterOpen || activeFilterCount > 0
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>

        {/* Active Filter Chips */}
        {filterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mr-1">
              Active Filters:
            </span>
            {filterChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-medium"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.onRemove}
                  className="hover:text-brand-900"
                  aria-label={`Remove ${chip.label}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="text-xs font-semibold text-red-600 hover:underline ml-1"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Collapsible Advanced Filter Panel */}
        <AtsFilterPanel
          open={filterOpen}
          jobs={jobs}
          draft={draftFilters}
          onDraftChange={setDraftFilters}
          onApply={(flushed) => {
            const next = flushed || draftFilters;
            setDraftFilters(next);
            setAppliedFilters(next);
            setPage(0);
            setFilterOpen(false);
          }}
          onClearAll={handleClearAllFilters}
          onClose={() => setFilterOpen(false)}
        />
      </div>

      {/* 3. Candidate Horizontal Rows */}
      {appsError ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center space-y-3">
          <div className="text-sm font-semibold text-red-800">{appsError}</div>
          <button
            type="button"
            onClick={() => void fetchFilteredApplications()}
            className="px-4 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      ) : loadingApps && filteredApplications.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
          Loading matching candidates...
        </div>
      ) : filteredApplications.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-slate-900">No candidates match your criteria</div>
          <p className="text-xs text-slate-500">
            Try adjusting or clearing your active search and filter criteria.
          </p>
          {(activeFilterCount > 0 || searchQuery || stageFilter !== 'ALL' || selectedJobId !== 'ALL') && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="px-4 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Desktop Column Header */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <div className="col-span-2">Candidate ID</div>
            <div className="col-span-2">Candidate Name</div>
            <div className="col-span-2">Email Address</div>
            <div className="col-span-2">Applied Job</div>
            <div className="col-span-2">Application Status</div>
            <div className="col-span-2 text-right">Action</div>
          </div>

          {filteredApplications.map((app) => {
            const customStageLabel =
              app.stage === 'REJECTED'
                ? 'REJECTED'
                : app.pipelineStages?.find((s) => s.key === app.currentStageKey)?.label || app.stage;
            return (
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
                    {customStageLabel}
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
                <div className="lg:col-span-2 flex items-center gap-1.5 text-xs text-slate-600 min-w-0">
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
                    {customStageLabel}
                  </span>
                </div>

                {/* View & Delete Buttons aligned to extreme right */}
                <div className="lg:col-span-2 sm:col-span-2 flex items-center justify-end gap-2 whitespace-nowrap">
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
            );
          })}

          {/* Pagination Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-slate-200 text-xs text-slate-600">
            <div>
              Showing <span className="font-semibold text-slate-900">{filteredApplications.length}</span> of{' '}
              <span className="font-semibold text-slate-900">{totalElements}</span> matching candidates
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 0 || loadingApps}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-medium">
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages || loadingApps}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </div>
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
