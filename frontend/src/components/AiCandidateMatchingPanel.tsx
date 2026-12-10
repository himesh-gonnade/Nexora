import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Play,
  RefreshCw,
  Eye,
  GitCompare,
  History,
  SlidersHorizontal,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import type {
  ApplicationStage,
  CandidateMatch,
  CompanyUser,
  JobMatchingOverview,
  MatchingRun,
  MatchingRunResults,
  MatchingWeights,
} from '../types/platform';

interface Props {
  hasPerm: (code: string) => boolean;
  onRefreshHiring: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const DEFAULT_WEIGHTS: MatchingWeights = {
  technicalSkills: 35,
  relevantExperience: 20,
  education: 10,
  projects: 15,
  responsibilities: 10,
  preferredSkills: 5,
  noticePeriod: 5,
};

function getMatchBadge(cat: string): string {
  switch (cat) {
    case 'STRONG_MATCH':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'GOOD_MATCH':
      return 'bg-sky-50 text-sky-700 border border-sky-200';
    case 'PARTIAL_MATCH':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    default:
      return 'bg-rose-50 text-rose-700 border border-rose-200';
  }
}

export const AiCandidateMatchingPanel: React.FC<Props> = ({
  hasPerm,
  onRefreshHiring,
  onNavigateTab,
  onNotify,
}) => {
  const [view, setView] = useState<'jobs' | 'results' | 'history'>('jobs');
  const [jobs, setJobs] = useState<JobMatchingOverview[]>([]);
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [selectedJob, setSelectedJob] = useState<JobMatchingOverview | null>(null);
  const [runResults, setRunResults] = useState<MatchingRunResults | null>(null);
  const [historyRuns, setHistoryRuns] = useState<MatchingRun[]>([]);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  // Configurable weights modal
  const [weightsModalJob, setWeightsModalJob] = useState<JobMatchingOverview | null>(null);
  const [weights, setWeights] = useState<MatchingWeights>(DEFAULT_WEIGHTS);
  const [customCriteriaText, setCustomCriteriaText] = useState('');
  const [forceReanalyze, setForceReanalyze] = useState(false);

  // Filters & Sorting on Results
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [salaryFilter, setSalaryFilter] = useState('');
  const [noticeFilter, setNoticeFilter] = useState('');
  const [sortBy, setSortBy] = useState<'highest' | 'lowest' | 'experience'>('highest');

  // Detail & Compare
  const [selectedMatch, setSelectedMatch] = useState<CandidateMatch | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparedMatches, setComparedMatches] = useState<CandidateMatch[] | null>(null);

  // HR Actions state
  const [actionStage, setActionStage] = useState<ApplicationStage>('SCREENING');
  const [recruiterId, setRecruiterId] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [overrideDecision, setOverrideDecision] = useState('SHORTLIST');
  const [overrideReason, setOverrideReason] = useState('');

  const loadJobs = useCallback(async () => {
    try {
      const [j, u] = await Promise.all([
        platformApi.listJobsForMatching(),
        hasPerm('company.users.view') ? platformApi.listCompanyUsers() : Promise.resolve([]),
      ]);
      setJobs(j);
      setCompanyUsers(u);
    } catch {
      onNotify('error', 'Failed to load jobs for AI Candidate Matching');
    }
  }, [hasPerm, onNotify]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const handleAnalyze = async (
    job: JobMatchingOverview,
    opts?: { customWeights?: MatchingWeights; force?: boolean; customCriteria?: string[] }
  ) => {
    setBusyJobId(job.jobId);
    try {
      const res = await platformApi.analyzeJobCandidates(job.jobId, {
        weights: opts?.customWeights || weights,
        forceReanalyze: opts?.force ?? (job.analysisStatus !== 'NOT_ANALYZED'),
        customCriteria: opts?.customCriteria,
      });
      setSelectedJob(job);
      setRunResults(res);
      setCompareIds([]);
      setView('results');
      onNotify('success', `Analyzed ${res.matches.length} candidate(s) for ${job.jobTitle} (v${res.run.runVersion})`);
      await loadJobs();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to run AI candidate matching');
    } finally {
      setBusyJobId(null);
      setWeightsModalJob(null);
    }
  };

  const handleOpenResults = async (job: JobMatchingOverview) => {
    try {
      const res = await platformApi.getLatestMatchingResults(job.jobId);
      setSelectedJob(job);
      setRunResults(res);
      setCompareIds([]);
      setView('results');
    } catch {
      onNotify('error', 'No analysis found yet. Run Analyze Candidates first.');
    }
  };

  const handleOpenHistory = async (job: JobMatchingOverview) => {
    try {
      const runs = await platformApi.listMatchingHistory(job.jobId);
      setSelectedJob(job);
      setHistoryRuns(runs);
      setView('history');
    } catch {
      onNotify('error', 'Failed to load analysis history');
    }
  };

  const handleLoadHistoricalRun = async (runId: string) => {
    try {
      const res = await platformApi.getMatchingRunResults(runId);
      setRunResults(res);
      setCompareIds([]);
      setView('results');
    } catch {
      onNotify('error', 'Failed to load historical run');
    }
  };

  const openDetail = (m: CandidateMatch) => {
    setSelectedMatch(m);
    setActionStage(m.currentAtsStage);
    setRecruiterId(m.assignedRecruiterId || '');
    setInternalNotes(m.internalNotes || '');
    setOverrideDecision(m.overrideDecision || 'SHORTLIST');
    setOverrideReason(m.overrideReason || '');
  };

  const handleCompare = async () => {
    if (compareIds.length < 2) {
      onNotify('error', 'Select at least 2 candidates to compare');
      return;
    }
    try {
      setComparedMatches(await platformApi.compareMatchedCandidates(compareIds));
    } catch {
      onNotify('error', 'Failed to compare candidates');
    }
  };

  const handleHrAction = async () => {
    if (!selectedMatch) return;
    try {
      const updated = await platformApi.performMatchingHrAction(selectedMatch.id, {
        targetStage: actionStage,
        assignedRecruiterId: recruiterId || undefined,
        internalNotes,
      });
      setSelectedMatch(updated);
      setRunResults((prev) =>
        prev ? { ...prev, matches: prev.matches.map((x) => (x.id === updated.id ? updated : x)) } : prev
      );
      onNotify('success', 'HR action saved and ATS updated');
      await onRefreshHiring();
    } catch {
      onNotify('error', 'Failed to save HR action');
    }
  };

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMatch) return;
    if (!overrideReason.trim()) {
      onNotify('error', 'A mandatory reason is required to override an AI recommendation');
      return;
    }
    try {
      const updated = await platformApi.overrideMatchingRecommendation(selectedMatch.id, {
        overrideDecision,
        overrideReason: overrideReason.trim(),
      });
      setSelectedMatch(updated);
      setRunResults((prev) =>
        prev ? { ...prev, matches: prev.matches.map((x) => (x.id === updated.id ? updated : x)) } : prev
      );
      onNotify('success', 'AI recommendation overridden');
    } catch {
      onNotify('error', 'Failed to override recommendation');
    }
  };

  const filteredMatches = useMemo(() => {
    if (!runResults) return [];
    return runResults.matches
      .filter((m) => {
        const q = search.toLowerCase();
        const matchQ =
          !q ||
          m.candidateName.toLowerCase().includes(q) ||
          (m.designation || '').toLowerCase().includes(q) ||
          m.matchedSkills.some((s) => s.toLowerCase().includes(q));
        const matchCat = !categoryFilter || m.matchCategory === categoryFilter;
        const matchSal = !salaryFilter || m.salaryCompatibility === salaryFilter;
        const matchNotice = !noticeFilter || m.noticePeriodCompatibility === noticeFilter;
        return matchQ && matchCat && matchSal && matchNotice;
      })
      .sort((a, b) => {
        if (sortBy === 'lowest') return a.overallScore - b.overallScore;
        if (sortBy === 'experience') return (b.experienceYears ?? -1) - (a.experienceYears ?? -1);
        return b.overallScore - a.overallScore;
      });
  }, [runResults, search, categoryFilter, salaryFilter, noticeFilter, sortBy]);

  return (
    <div className="space-y-5">
      {/* Job Selection View */}
      {view === 'jobs' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-600" /> AI Candidate Matching — Job Selection
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select a job opening to analyze applicants against job requirements using weighted semantic scoring.
              </p>
            </div>
          </div>

          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Job Title</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Applicants</th>
                <th className="px-4 py-3">Analyzed</th>
                <th className="px-4 py-3">Last Analysis</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No job openings available. Create a job opening first.
                  </td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.jobId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{j.jobTitle}</div>
                      <div className="text-xs text-slate-500">{j.jobStatus}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{j.departmentName}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{j.applicantCount}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {j.analyzedCount} {j.latestRunVersion ? `(v${j.latestRunVersion})` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {j.lastAnalysisDate ? new Date(j.lastAnalysisDate).toLocaleString() : 'Never'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${
                          j.analysisStatus === 'ANALYZED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : j.analysisStatus === 'OUTDATED'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {j.analysisStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      {j.latestRunId && (
                        <>
                          <button
                            onClick={() => void handleOpenResults(j)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" /> Results
                          </button>
                          <button
                            onClick={() => void handleOpenHistory(j)}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
                            title="Analysis History"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {hasPerm('hiring.matching.run') && (
                        <>
                          <button
                            onClick={() => {
                              setWeightsModalJob(j);
                              setForceReanalyze(j.analysisStatus !== 'NOT_ANALYZED');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
                            title="Configure Weights & Criteria"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                          </button>
                          <button
                            disabled={busyJobId === j.jobId || j.applicantCount === 0}
                            onClick={() => void handleAnalyze(j)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700 disabled:opacity-50"
                          >
                            {j.analysisStatus === 'NOT_ANALYZED' ? (
                              <Play className="h-3.5 w-3.5" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                            {busyJobId === j.jobId
                              ? 'Analyzing...'
                              : j.analysisStatus === 'NOT_ANALYZED'
                              ? 'Analyze Candidates'
                              : 'Re-analyze'}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Candidate Results View */}
      {view === 'results' && runResults && selectedJob && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setView('jobs')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Jobs
              </button>
              <div>
                <div className="font-semibold text-sm text-slate-900">
                  {runResults.run.jobTitle} — Ranked Candidates (Run v{runResults.run.runVersion})
                </div>
                <div className="text-xs text-slate-500">
                  Engine: {runResults.run.engineVersion} · Analyzed: {runResults.run.analyzedCount} ·{' '}
                  {new Date(runResults.run.createdAt).toLocaleString()}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => void handleOpenHistory(selectedJob)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <History className="h-3.5 w-3.5" /> History
              </button>
              {compareIds.length >= 2 && (
                <button
                  onClick={() => void handleCompare()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                >
                  <GitCompare className="h-3.5 w-3.5" /> Compare ({compareIds.length})
                </button>
              )}
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-2.5 items-center">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, role, skill..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-56"
            />
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
              <option value="">All Match Categories</option>
              <option value="STRONG_MATCH">Strong Match (80%+)</option>
              <option value="GOOD_MATCH">Good Match (65-79%)</option>
              <option value="PARTIAL_MATCH">Partial Match (45-64%)</option>
              <option value="LOW_MATCH">Low Match (&lt;45%)</option>
            </select>
            <select value={salaryFilter} onChange={(e) => setSalaryFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
              <option value="">All Salary Compatibility</option>
              <option value="COMPATIBLE">Compatible</option>
              <option value="NEGOTIABLE">Negotiable</option>
              <option value="ABOVE_BUDGET">Above Budget</option>
              <option value="UNSPECIFIED">Unspecified</option>
            </select>
            <select value={noticeFilter} onChange={(e) => setNoticeFilter(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
              <option value="">All Notice Periods</option>
              <option value="IMMEDIATE_OR_SHORT">Immediate / Short (&le;30d)</option>
              <option value="MODERATE">Moderate (31-60d)</option>
              <option value="LONG">Long (&gt;60d)</option>
              <option value="UNSPECIFIED">Unspecified</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white">
              <option value="highest">Sort: Highest Match</option>
              <option value="lowest">Sort: Lowest Match</option>
              <option value="experience">Sort: Most Experience</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-3 w-8">Cmp</th>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Exp</th>
                  <th className="px-4 py-3">Key Matched Skills</th>
                  <th className="px-4 py-3">Match Score</th>
                  <th className="px-4 py-3">Salary / Notice</th>
                  <th className="px-4 py-3">ATS Stage</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMatches.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">No candidates match the selected filters.</td>
                  </tr>
                ) : (
                  filteredMatches.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={compareIds.includes(m.id)}
                          onChange={(e) =>
                            setCompareIds((prev) =>
                              e.target.checked ? [...prev, m.id] : prev.filter((id) => id !== m.id)
                            )
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{m.candidateName}</div>
                        <div className="text-xs text-slate-500">{m.designation || m.candidateEmail}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {m.experienceYears != null ? `${m.experienceYears} yrs` : 'Unspecified'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {m.matchedSkills.slice(0, 4).map((s) => (
                            <span key={s} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px]">{s}</span>
                          ))}
                          {m.matchedSkills.length === 0 && <span className="text-xs text-slate-400">No direct matches</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{m.overallScore}%</span>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${getMatchBadge(m.matchCategory)}`}>
                            {m.matchCategory.replace('_', ' ')}
                          </span>
                        </div>
                        {m.scoreDelta != null && (
                          <div className={`text-[11px] ${m.scoreDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {m.scoreDelta >= 0 ? `+${m.scoreDelta}` : m.scoreDelta}% vs prev run
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>Sal: <strong>{m.salaryCompatibility}</strong></div>
                        <div>Notice: {m.noticePeriod || m.noticePeriodCompatibility}</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">{m.currentAtsStage}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => openDetail(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700"
                        >
                          <Eye className="h-3.5 w-3.5" /> Detailed Analysis
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Analysis History View */}
      {view === 'history' && selectedJob && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button onClick={() => setView('jobs')} className="px-2.5 py-1 rounded border border-slate-300 text-xs">Back</button>
              <h3 className="text-base font-semibold text-slate-900">Analysis History — {selectedJob.jobTitle}</h3>
            </div>
          </div>
          <div className="space-y-2.5">
            {historyRuns.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between p-3.5 rounded-lg border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    Run v{r.runVersion} · {r.analyzedCount}/{r.totalApplicants} applicants · Engine {r.engineVersion}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Weights: Tech {r.weights.technicalSkills}%, Exp {r.weights.relevantExperience}%, Edu {r.weights.education}%, Proj {r.weights.projects}%, Resp {r.weights.responsibilities}%, Pref {r.weights.preferredSkills}%, Notice {r.weights.noticePeriod}%
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    Triggered by {r.triggeredByName || 'HR'} on {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  onClick={() => void handleLoadHistoricalRun(r.id)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  Open Run Results
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Configurable Weights Modal */}
      {weightsModalJob && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Configure Matching Criteria — {weightsModalJob.jobTitle}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {(
                [
                  ['technicalSkills', 'Technical Skills (%)'],
                  ['relevantExperience', 'Relevant Experience (%)'],
                  ['education', 'Education (%)'],
                  ['projects', 'Projects (%)'],
                  ['responsibilities', 'Responsibilities (%)'],
                  ['preferredSkills', 'Preferred Skills (%)'],
                  ['noticePeriod', 'Notice Period (%)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-slate-600 mb-1">{label}</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={weights[key]}
                    onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Additional Job-Specific Criteria (comma-separated)</label>
              <input
                value={customCriteriaText}
                onChange={(e) => setCustomCriteriaText(e.target.value)}
                placeholder="e.g. Kubernetes, GraphQL, FinTech"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={forceReanalyze} onChange={(e) => setForceReanalyze(e.target.checked)} />
              Force new analysis run even if requirements are unchanged
            </label>
            <div className="flex justify-end gap-2">
              <button onClick={() => setWeightsModalJob(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Cancel</button>
              <button
                onClick={() =>
                  void handleAnalyze(weightsModalJob, {
                    customWeights: weights,
                    force: forceReanalyze,
                    customCriteria: customCriteriaText.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="px-4 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium"
              >
                Run Analysis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detailed Candidate Analysis Drawer */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-2xl h-full overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedMatch.candidateName}</h3>
                <p className="text-xs text-slate-500">
                  {selectedMatch.designation || 'Candidate'} · {selectedMatch.candidateEmail} · ATS Stage: {selectedMatch.currentAtsStage}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 items-center">
                  <span className="text-lg font-bold text-brand-700">{selectedMatch.overallScore}%</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getMatchBadge(selectedMatch.matchCategory)}`}>
                    {selectedMatch.matchCategory.replace('_', ' ')}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs">
                    Suggested: {selectedMatch.suggestedNextAction?.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
              <button onClick={() => setSelectedMatch(null)} className="text-sm text-slate-500 hover:text-slate-800">Close</button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">AI Advisory Explanation</div>
              <p>{selectedMatch.aiExplanation}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {[
                ['Tech Skills', selectedMatch.technicalSkillsScore],
                ['Experience', selectedMatch.experienceScore],
                ['Education', selectedMatch.educationScore],
                ['Projects', selectedMatch.projectsScore],
                ['Responsibilities', selectedMatch.responsibilitiesScore],
                ['Preferred', selectedMatch.preferredSkillsScore],
                ['Notice Period', selectedMatch.noticePeriodScore],
              ].map(([label, score]) => (
                <div key={String(label)} className="p-2.5 rounded-lg border border-slate-200">
                  <div className="text-slate-500">{label}</div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{score}%</div>
                </div>
              ))}
              <div className="p-2.5 rounded-lg border border-slate-200">
                <div className="text-slate-500">Salary Compat.</div>
                <div className="text-xs font-bold text-slate-900 mt-0.5">{selectedMatch.salaryCompatibility}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/40 space-y-1">
                <div className="font-semibold text-emerald-800">Matched Skills</div>
                {selectedMatch.matchedSkills.length === 0 ? <div className="text-slate-500">None</div> : selectedMatch.matchedSkills.map((s) => <div key={s}>• {s}</div>)}
              </div>
              <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/40 space-y-1">
                <div className="font-semibold text-amber-800">Partial / Semantic</div>
                {selectedMatch.partiallyMatchedSkills.length === 0 ? <div className="text-slate-500">None</div> : selectedMatch.partiallyMatchedSkills.map((s) => <div key={s}>• {s}</div>)}
              </div>
              <div className="p-3 rounded-lg border border-rose-200 bg-rose-50/40 space-y-1">
                <div className="font-semibold text-rose-800">Missing Mandatory</div>
                {selectedMatch.missingMandatorySkills.length === 0 ? <div className="text-slate-500">None</div> : selectedMatch.missingMandatorySkills.map((s) => <div key={s}>• {s}</div>)}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div><strong>Experience Alignment:</strong> {selectedMatch.experienceAlignment}</div>
              <div><strong>Education Alignment:</strong> {selectedMatch.educationAlignment}</div>
              <div><strong>Responsibility Alignment:</strong> {selectedMatch.responsibilityAlignment}</div>
              {selectedMatch.relevantProjects.length > 0 && (
                <div>
                  <strong>Relevant Projects & Evidence:</strong>
                  <ul className="list-disc ml-4 mt-1 space-y-0.5 text-slate-600">
                    {selectedMatch.relevantProjects.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900">Traceable Resume & Profile Evidence</div>
              {selectedMatch.resumeEvidence.map((ev, idx) => (
                <div key={idx} className="p-2 rounded border border-slate-200 bg-white flex justify-between gap-2">
                  <span><strong>{ev.criterion}:</strong> {ev.snippet}</span>
                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600">{ev.source}</span>
                </div>
              ))}
            </div>

            {hasPerm('hiring.matching.manage') && (
              <div className="border-t border-slate-200 pt-4 space-y-4">
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <UserPlus className="h-4 w-4 text-brand-600" /> HR Actions & ATS Workflow
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <select value={actionStage} onChange={(e) => setActionStage(e.target.value as ApplicationStage)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                      <option value="APPLIED">APPLIED</option>
                      <option value="SCREENING">SCREENING (Shortlisted)</option>
                      <option value="INTERVIEW">INTERVIEW</option>
                      <option value="SELECTED">SELECTED</option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                    <select value={recruiterId} onChange={(e) => setRecruiterId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                      <option value="">Assign Recruiter...</option>
                      {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                    </select>
                  </div>
                  <textarea value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} rows={2} placeholder="Internal HR notes..." className="w-full rounded-lg border border-slate-300 p-2 text-xs" />
                  <div className="flex gap-2">
                    <button onClick={() => void handleHrAction()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Save HR Action & Update ATS
                    </button>
                    <button onClick={() => onNavigateTab('hiring.interviews')} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium">
                      Go to Interviews
                    </button>
                  </div>
                </div>

                <form onSubmit={(e) => void handleOverride(e)} className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2 text-xs">
                  <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert className="h-4 w-4 text-amber-600" /> Override AI Recommendation (Mandatory Reason)
                  </div>
                  <select value={overrideDecision} onChange={(e) => setOverrideDecision(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                    <option value="SHORTLIST">Override: Shortlist Candidate</option>
                    <option value="PROCEED_TO_INTERVIEW">Override: Proceed to Interview</option>
                    <option value="HOLD">Override: Put On Hold</option>
                    <option value="DO_NOT_PROCEED">Override: Do Not Proceed</option>
                  </select>
                  <input required value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Mandatory reason for overriding AI recommendation..." className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium">
                    <AlertTriangle className="h-3.5 w-3.5" /> Save Override
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Candidate Comparison Modal */}
      {comparedMatches && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[85vh] overflow-auto p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold text-slate-900">Side-by-Side Candidate Comparison</h3>
              <button onClick={() => setComparedMatches(null)} className="text-xs text-slate-500">Close</button>
            </div>
            <table className="w-full text-left text-xs border border-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-2.5 border-b">Criterion</th>
                  {comparedMatches.map((m) => (
                    <th key={m.id} className="p-2.5 border-b font-semibold text-slate-900">{m.candidateName}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr><td className="p-2.5 font-medium">Overall Score</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5 font-bold">{m.overallScore}% ({m.matchCategory})</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Tech Skills Score</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5">{m.technicalSkillsScore}%</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Experience</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5">{m.experienceYears ?? 'N/A'} yrs ({m.experienceScore}%)</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Education</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5">{m.educationAlignment}</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Projects</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5">{m.projectsScore}% ({m.relevantProjects.length} hits)</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Salary Expectation</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5">{m.expectedCtc ?? 'N/A'} ({m.salaryCompatibility})</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Notice Period</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5">{m.noticePeriod || m.noticePeriodCompatibility}</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Matched Skills</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5 text-emerald-700">{m.matchedSkills.join(', ') || 'None'}</td>)}</tr>
                <tr><td className="p-2.5 font-medium">Gaps / Missing</td>{comparedMatches.map((m) => <td key={m.id} className="p-2.5 text-rose-700">{m.missingMandatorySkills.join(', ') || 'None'}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
