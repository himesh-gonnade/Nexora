import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  MapPin,
  Briefcase,
  IndianRupee,
  Eye,
  AlertCircle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { ScrollableTableWrapper } from './common/ScrollableTableWrapper';
import { platformApi } from '../api/platformApi';
import type { JobOpening, JobStatus } from '../types/platform';
import { formatSalaryRangeDisplay } from '../utils/currency';
import {
  formatEmploymentType,
  formatJobCode,
  JOB_STATUS_STYLES,
} from '../utils/jobFormatting';

interface JobOpeningsListProps {
  jobs: JobOpening[];
  loading: boolean;
  error: string | null;
  canCreate: boolean;
  canDelete?: boolean;
  onRetry: () => Promise<void>;
  onNotify?: (type: 'success' | 'error', text: string) => void;
}

type StatusFilter = 'ALL' | JobStatus;

export const JobOpeningsList: React.FC<JobOpeningsListProps> = ({
  jobs,
  loading,
  error,
  canCreate,
  canDelete = false,
  onRetry,
  onNotify,
}) => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [jobToDelete, setJobToDelete] = useState<JobOpening | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!jobToDelete) return;
    setDeleting(true);
    try {
      await platformApi.deleteJob(jobToDelete.id);
      onNotify?.('success', `Job opening "${jobToDelete.title}" deleted`);
      setJobToDelete(null);
      await onRetry();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify?.('error', msg || 'Failed to delete job opening');
    } finally {
      setDeleting(false);
    }
  };

  const statusCounts = useMemo(() => {
    return {
      ALL: jobs.length,
      PUBLISHED: jobs.filter((j) => j.status === 'PUBLISHED').length,
      DRAFT: jobs.filter((j) => j.status === 'DRAFT').length,
      CLOSED: jobs.filter((j) => j.status === 'CLOSED').length,
    };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'ALL' && job.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const jobCode = formatJobCode(job.id).toLowerCase();
      return (
        jobCode.includes(q) ||
        job.id.toLowerCase().includes(q) ||
        job.title.toLowerCase().includes(q) ||
        (job.location || '').toLowerCase().includes(q) ||
        formatEmploymentType(job.employmentType).toLowerCase().includes(q)
      );
    });
  }, [jobs, statusFilter, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Top Header with + Create Job Opening Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:px-5 rounded-xl border border-slate-200">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Job Openings</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage active requisitions, review job details, and configure candidate application forms.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr/jobs/new')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            Create Job Opening
          </button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 sm:px-5 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'ALL', label: 'All' },
              { key: 'PUBLISHED', label: 'Published' },
              { key: 'DRAFT', label: 'Draft' },
              { key: 'CLOSED', label: 'Closed' },
            ] as { key: StatusFilter; label: string }[]
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label} ({statusCounts[tab.key]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Job ID, title, or location..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          />
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white rounded-xl border border-slate-200 px-5 py-4 animate-pulse flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 flex-1">
                <div className="h-5 w-24 bg-slate-200 rounded" />
                <div className="h-5 w-48 bg-slate-200 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded hidden sm:block" />
                <div className="h-4 w-24 bg-slate-100 rounded hidden md:block" />
              </div>
              <div className="h-8 w-20 bg-slate-200 rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="bg-white rounded-xl border border-red-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">Unable to load job openings</div>
              <div className="text-xs text-red-600 mt-0.5">{error}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onRetry()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredJobs.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Briefcase className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              {jobs.length === 0 ? 'No job openings created yet' : 'No job openings match your filters'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {jobs.length === 0
                ? 'Create your first job opening to start collecting candidate applications.'
                : 'Try adjusting your status filter or search query.'}
            </p>
          </div>
          {jobs.length === 0 && canCreate && (
            <button
              type="button"
              onClick={() => navigate('/dashboard/hr/jobs/new')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-4 py-2 transition"
            >
              <Plus className="h-4 w-4" />
              Create Job Opening
            </button>
          )}
        </div>
      )}

      {/* Job Openings Table */}
      {!loading && !error && filteredJobs.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <ScrollableTableWrapper>
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 w-[120px] whitespace-nowrap">Job ID</th>
                  <th className="px-4 py-3 min-w-[220px]">Job Title</th>
                  <th className="px-4 py-3 min-w-[140px]">Location</th>
                  <th className="px-4 py-3 w-[130px] whitespace-nowrap">Employment Type</th>
                  <th className="px-4 py-3 min-w-[160px] whitespace-nowrap">Salary</th>
                  <th className="px-4 py-3 w-[125px] text-center whitespace-nowrap">Total Applicants</th>
                  <th className="px-4 py-3 w-[120px] text-center whitespace-nowrap">New</th>
                  <th className="px-4 py-3 w-[130px] text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70 transition align-middle">
                    {/* Job ID */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        title={job.id}
                        className="inline-block font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded border border-slate-200/80"
                      >
                        {formatJobCode(job.id)}
                      </span>
                    </td>

                    {/* Job Title */}
                    <td className="px-4 py-3.5 max-w-[280px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-sm text-slate-900 truncate" title={job.title}>
                          {job.title}
                        </span>
                        <span
                          className={`inline-flex shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${JOB_STATUS_STYLES[job.status]}`}
                        >
                          {job.status}
                        </span>
                      </div>
                      {job.departmentName && (
                        <div className="text-xs text-slate-500 truncate mt-0.5">{job.departmentName}</div>
                      )}
                    </td>

                    {/* Location */}
                    <td className="px-4 py-3.5 max-w-[180px]">
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 min-w-0">
                        <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate" title={job.location || 'Not specified'}>
                          {job.location || 'Not specified'}
                        </span>
                      </div>
                    </td>

                    {/* Employment Type */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs font-medium text-slate-700">
                      {formatEmploymentType(job.employmentType)}
                    </td>

                    {/* Salary / Compensation */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                        <IndianRupee className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>{formatSalaryRangeDisplay(job)}</span>
                      </div>
                    </td>

                    {/* Total Applicants (Clickable -> ATS) */}
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/hr?tab=hiring.applications&jobId=${job.id}`)}
                        title="View all applicants for this job in ATS"
                        className="inline-flex items-center justify-center min-w-[40px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-800 hover:text-indigo-700 border border-slate-200 hover:border-indigo-300 text-xs font-bold transition"
                      >
                        {job.applicationCount ?? 0}
                      </button>
                    </td>

                    {/* New Unreviewed Applicants (Clickable -> ATS + APPLIED) */}
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/hr?tab=hiring.applications&jobId=${job.id}&stages=APPLIED`)}
                        title="View unreviewed (New) applicants for this job in ATS"
                        className={`inline-flex items-center justify-center min-w-[40px] px-2.5 py-1 rounded-lg border text-xs font-bold transition ${
                          (job.newApplications ?? job.newApplicationsToday ?? 0) > 0
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {job.newApplications ?? job.newApplicationsToday ?? 0}
                      </button>
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/dashboard/hr/jobs/${job.id}`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-brand-50 hover:border-brand-300 hover:text-brand-700 text-xs font-semibold text-slate-700 transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            title="Delete job opening"
                            aria-label={`Delete ${job.title}`}
                            onClick={() => setJobToDelete(job)}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableWrapper>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(jobToDelete)}
        title="Delete Job Opening"
        message={
          jobToDelete
            ? `Are you sure you want to delete "${jobToDelete.title}" (${formatJobCode(jobToDelete.id)})? Associated job applications for this requisition will be removed, while centralized candidate records remain intact.`
            : ''
        }
        confirmLabel="Delete Job"
        busy={deleting}
        onCancel={() => !deleting && setJobToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
