import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Upload,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Sparkles,
  Eye,
  Archive,
  SlidersHorizontal,
  Briefcase,
  Tag,
  MessageSquare,
  Plus,
  Trash2,
  Pencil,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import { triggerBlobDownload } from './onboarding/onboardingUtils';
import type {
  CandidateDetail,
  CandidateProjectItem,
  CandidateRecord,
  CompanyUser,
  ImportJob,
  ImportPreviewResponse,
  ImportSummaryResponse,
  ImportUploadResponse,
  JobOpening,
  TalentPool,
  TalentPoolMatchResult,
} from '../types/platform';

interface Props {
  jobs: JobOpening[];
  hasPerm: (code: string) => boolean;
  onRefreshHiring: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const TARGET_FIELDS = [
  { value: '', label: '-- Ignore Column --' },
  { value: 'fullName', label: 'Full Name *' },
  { value: 'email', label: 'Email *' },
  { value: 'phone', label: 'Phone' },
  { value: 'currentCompany', label: 'Current Company' },
  { value: 'currentDesignation', label: 'Current Designation' },
  { value: 'totalExperienceYears', label: 'Total Experience (yrs)' },
  { value: 'skillsSummary', label: 'Skills' },
  { value: 'currentCtc', label: 'Current CTC' },
  { value: 'expectedCtc', label: 'Expected CTC' },
  { value: 'noticePeriod', label: 'Notice Period' },
  { value: 'highestEducation', label: 'Highest Education' },
  { value: 'location', label: 'Location' },
  { value: 'linkedinUrl', label: 'LinkedIn URL' },
  { value: 'portfolioUrl', label: 'Portfolio URL' },
  { value: 'previousCompany', label: 'Previous Company' },
  { value: 'employmentType', label: 'Employment Type' },
];

export const CandidatesSubmodulePanel: React.FC<Props> = ({
  jobs,
  hasPerm,
  onRefreshHiring,
  onNotify,
}) => {
  const [subView, setSubView] = useState<'list' | 'pools' | 'import'>('list');
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [pools, setPools] = useState<TalentPool[]>([]);

  // Filters
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [fDesignation, setFDesignation] = useState('');
  const [fSkills, setFSkills] = useState('');
  const [fCompany, setFCompany] = useState('');
  const [fLocation, setFLocation] = useState('');
  const [fEducation, setFEducation] = useState('');
  const [fNotice, setFNotice] = useState('');
  const [fSource, setFSource] = useState('');
  const [fMinExp, setFMinExp] = useState('');
  const [fMaxExp, setFMaxExp] = useState('');
  const [fMaxExpCtc, setFMaxExpCtc] = useState('');
  const [fPoolId, setFPoolId] = useState('');

  // Column visibility & bulk selection
  const [showColumns, setShowColumns] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>({
    contact: true,
    companyRole: true,
    experience: true,
    skills: true,
    ctc: true,
    notice: true,
    education: false,
    location: true,
    source: true,
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRecruiterId, setBulkRecruiterId] = useState('');

  // Add / Edit Candidate + Resume Parse Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
  const [parsingResume, setParsingResume] = useState(false);
  const emptyForm = {
    fullName: '',
    email: '',
    phone: '',
    currentCompany: '',
    currentDesignation: '',
    totalExperienceYears: '',
    skillsSummary: '',
    currentCtc: '',
    expectedCtc: '',
    noticePeriod: '',
    noticePeriodDays: '',
    highestEducation: '',
    location: '',
    linkedinUrl: '',
    portfolioUrl: '',
    summary: '',
    stagedResumeToken: '',
  };
  const [form, setForm] = useState(emptyForm);
  const [formProjects, setFormProjects] = useState<CandidateProjectItem[]>([]);
  const [formCustomFields, setFormCustomFields] = useState<Array<{ key: string; value: string }>>([]);

  // Candidate Profile Drawer
  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'personal' | 'experience' | 'projects' | 'skills' | 'education' | 'resume' | 'applications' | 'activity'>('overview');
  const [noteText, setNoteText] = useState('');
  const [tagText, setTagText] = useState('');
  const [associateJobId, setAssociateJobId] = useState('');
  const [poolAssignId, setPoolAssignId] = useState('');

  // Talent Pools & AI Match
  const [poolName, setPoolName] = useState('');
  const [poolSpec, setPoolSpec] = useState('');
  const [poolDesc, setPoolDesc] = useState('');
  const [matchJobId, setMatchJobId] = useState('');
  const [matchPoolId, setMatchPoolId] = useState('');
  const [poolMatches, setPoolMatches] = useState<TalentPoolMatchResult[] | null>(null);

  // 5-Step Bulk Import
  const [importStep, setImportStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [importUpload, setImportUpload] = useState<ImportUploadResponse | null>(null);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [importPreview, setImportPreview] = useState<ImportPreviewResponse | null>(null);
  const [importSummary, setImportSummary] = useState<ImportSummaryResponse | null>(null);
  const [importHistory, setImportHistory] = useState<ImportJob[]>([]);

  const loadCandidates = useCallback(async () => {
    try {
      const res = await platformApi.searchCandidates({
        page,
        size: 15,
        sortBy,
        sortDir,
        search: search || undefined,
        designation: fDesignation || undefined,
        skills: fSkills || undefined,
        currentCompany: fCompany || undefined,
        location: fLocation || undefined,
        education: fEducation || undefined,
        noticePeriod: fNotice || undefined,
        source: fSource || undefined,
        minExperience: fMinExp ? Number(fMinExp) : undefined,
        maxExperience: fMaxExp ? Number(fMaxExp) : undefined,
        maxExpectedCtc: fMaxExpCtc ? Number(fMaxExpCtc) : undefined,
        talentPoolId: fPoolId || undefined,
      });
      setCandidates(res.content);
      setTotalElements(res.totalElements);
    } catch {
      onNotify('error', 'Failed to load candidates');
    }
  }, [
    page, sortBy, sortDir, search, fDesignation, fSkills, fCompany, fLocation,
    fEducation, fNotice, fSource, fMinExp, fMaxExp, fMaxExpCtc, fPoolId, onNotify,
  ]);

  const loadAux = useCallback(async () => {
    try {
      const [tp, users, hist] = await Promise.all([
        platformApi.listTalentPools(),
        hasPerm('company.users.view') ? platformApi.listCompanyUsers() : Promise.resolve([]),
        hasPerm('hiring.candidates.import') ? platformApi.listImportHistory() : Promise.resolve([]),
      ]);
      setPools(tp);
      setCompanyUsers(users);
      setImportHistory(hist);
      if (jobs.length > 0 && !associateJobId) setAssociateJobId(jobs[0].id);
      if (jobs.length > 0 && !matchJobId) setMatchJobId(jobs[0].id);
      if (tp.length > 0 && !poolAssignId) setPoolAssignId(tp[0].id);
    } catch {
      // ignore optional perms
    }
  }, [associateJobId, hasPerm, jobs, matchJobId, poolAssignId]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  useEffect(() => {
    void loadAux();
  }, [loadAux]);

  const handleResumeUploadForAdd = async (file: File) => {
    setParsingResume(true);
    try {
      const parsed = await platformApi.parseResumeForCandidate(file);
      setForm({
        fullName: parsed.fullName || '',
        email: parsed.email || '',
        phone: parsed.phone || '',
        currentCompany: parsed.currentCompany || '',
        currentDesignation: parsed.currentDesignation || '',
        totalExperienceYears: parsed.totalExperienceYears != null ? String(parsed.totalExperienceYears) : '',
        skillsSummary: parsed.skillsSummary || '',
        currentCtc: parsed.currentCtc != null ? String(parsed.currentCtc) : '',
        expectedCtc: parsed.expectedCtc != null ? String(parsed.expectedCtc) : '',
        noticePeriod: parsed.noticePeriod || '',
        noticePeriodDays: parsed.noticePeriodDays != null ? String(parsed.noticePeriodDays) : '',
        highestEducation: parsed.highestEducation || '',
        location: parsed.location || '',
        linkedinUrl: parsed.linkedinUrl || '',
        portfolioUrl: parsed.portfolioUrl || '',
        summary: parsed.summary || '',
        stagedResumeToken: parsed.stagedResumeToken,
      });
      setFormProjects(parsed.projects && parsed.projects.length > 0 ? parsed.projects : []);
      onNotify('success', `Parsed resume '${parsed.fileName}'. Review and confirm extracted details.`);
    } catch {
      onNotify('error', 'Failed to parse resume');
    } finally {
      setParsingResume(false);
    }
  };

  const openAddModal = () => {
    setEditingCandidateId(null);
    setForm(emptyForm);
    setFormProjects([]);
    setFormCustomFields([]);
    setShowAddModal(true);
  };

  const openEditModal = (d: CandidateDetail) => {
    const c = d.candidate;
    setEditingCandidateId(c.id);
    setForm({
      fullName: c.fullName || '',
      email: c.email || '',
      phone: c.phone || '',
      currentCompany: c.currentCompany || '',
      currentDesignation: c.currentDesignation || '',
      totalExperienceYears: c.totalExperienceYears != null ? String(c.totalExperienceYears) : '',
      skillsSummary: c.skillsSummary || '',
      currentCtc: c.currentCtc != null ? String(c.currentCtc) : '',
      expectedCtc: c.expectedCtc != null ? String(c.expectedCtc) : '',
      noticePeriod: c.noticePeriod || '',
      noticePeriodDays: c.noticePeriodDays != null ? String(c.noticePeriodDays) : '',
      highestEducation: c.highestEducation || '',
      location: c.location || '',
      linkedinUrl: c.linkedinUrl || '',
      portfolioUrl: c.portfolioUrl || '',
      summary: c.summary || '',
      stagedResumeToken: '',
    });
    setFormProjects(d.projects ? d.projects.map((p) => ({ ...p })) : []);
    setFormCustomFields(
      c.customFields
        ? Object.entries(c.customFields).map(([key, value]) => ({ key, value }))
        : []
    );
    setShowAddModal(true);
  };

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    const customFieldsMap: Record<string, string> = {};
    for (const cf of formCustomFields) {
      if (cf.key.trim()) {
        customFieldsMap[cf.key.trim()] = cf.value.trim();
      }
    }
    const cleanProjects = formProjects
      .filter((p) => p.title.trim())
      .map((p) => ({
        title: p.title.trim(),
        role: p.role?.trim() || undefined,
        techStack: p.techStack?.trim() || undefined,
        duration: p.duration?.trim() || undefined,
        projectUrl: p.projectUrl?.trim() || undefined,
        description: p.description?.trim() || undefined,
      }));
    const payload = {
      fullName: form.fullName,
      email: form.email,
      phone: form.phone || undefined,
      currentCompany: form.currentCompany || undefined,
      currentDesignation: form.currentDesignation || undefined,
      totalExperienceYears: form.totalExperienceYears ? Number(form.totalExperienceYears) : undefined,
      skillsSummary: form.skillsSummary || undefined,
      currentCtc: form.currentCtc ? Number(form.currentCtc) : undefined,
      expectedCtc: form.expectedCtc ? Number(form.expectedCtc) : undefined,
      noticePeriod: form.noticePeriod || undefined,
      noticePeriodDays: form.noticePeriodDays ? Number(form.noticePeriodDays) : undefined,
      highestEducation: form.highestEducation || undefined,
      location: form.location || undefined,
      linkedinUrl: form.linkedinUrl || undefined,
      portfolioUrl: form.portfolioUrl || undefined,
      summary: form.summary || undefined,
      customFields: Object.keys(customFieldsMap).length > 0 ? customFieldsMap : {},
      projects: cleanProjects,
    };
    try {
      if (editingCandidateId) {
        await platformApi.updateCandidateRecord(editingCandidateId, payload);
        onNotify('success', 'Candidate profile updated');
        if (detail && detail.candidate.id === editingCandidateId) {
          await openDetail(editingCandidateId);
        }
      } else {
        await platformApi.createCandidateRecord({
          ...payload,
          source: form.stagedResumeToken ? 'RESUME_UPLOAD' : 'MANUAL',
          stagedResumeToken: form.stagedResumeToken || undefined,
        });
        onNotify('success', 'Candidate added to centralized database');
      }
      setShowAddModal(false);
      setEditingCandidateId(null);
      setForm(emptyForm);
      setFormProjects([]);
      setFormCustomFields([]);
      await loadCandidates();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || (editingCandidateId ? 'Failed to update candidate' : 'Failed to add candidate'));
    }
  };

  const openDetail = async (id: string) => {
    try {
      setDetail(await platformApi.getCandidateDetail(id));
      setDetailTab('overview');
    } catch {
      onNotify('error', 'Failed to load candidate profile');
    }
  };

  const handleAssociateJob = async (candidateId: string, targetJobId: string) => {
    try {
      await platformApi.associateCandidateWithJob(candidateId, targetJobId);
      onNotify('success', 'Candidate associated with job opening in ATS');
      if (detail?.candidate.id === candidateId) {
        await openDetail(candidateId);
      }
      await Promise.all([loadCandidates(), onRefreshHiring()]);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to associate candidate with job');
    }
  };

  // Import handlers
  const handleUploadImport = async (file: File) => {
    try {
      const res = await platformApi.uploadImportFile(file);
      setImportUpload(res);
      setColumnMapping(res.suggestedMapping);
      setImportStep(2);
    } catch {
      onNotify('error', 'Failed to parse import file');
    }
  };

  const handleValidateMapping = async () => {
    if (!importUpload) return;
    try {
      const prev = await platformApi.validateImportMapping(importUpload.importJobId, columnMapping);
      setImportPreview(prev);
      setImportStep(4);
    } catch {
      onNotify('error', 'Validation failed');
    }
  };

  const handleExecuteImport = async () => {
    if (!importUpload) return;
    try {
      const summary = await platformApi.executeImport(importUpload.importJobId);
      setImportSummary(summary);
      setImportStep(5);
      onNotify('success', `Imported ${summary.importedRows} candidate(s)`);
      await Promise.all([loadCandidates(), loadAux()]);
    } catch {
      onNotify('error', 'Bulk import failed');
    }
  };

  return (
    <div className="space-y-4">
      {/* Submodule Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          {[
            { id: 'list', label: `All Candidates (${totalElements})` },
            { id: 'pools', label: `Talent Pools (${pools.length})`, perm: 'hiring.candidates.view' },
            { id: 'import', label: 'Excel / CSV Import', perm: 'hiring.candidates.import' },
          ]
            .filter((t) => !t.perm || hasPerm(t.perm))
            .map((t) => (
              <button
                key={t.id}
                onClick={() => setSubView(t.id as typeof subView)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border ${
                  subView === t.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPerm('hiring.candidates.export') && (
            <button
              onClick={() => void platformApi.exportCandidatesCsv().then((b) => triggerBlobDownload(b, 'candidates_export.csv'))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          )}
          {hasPerm('hiring.candidates.create') && (
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add Candidate
            </button>
          )}
        </div>
      </div>

      {/* 1. ALL CANDIDATES LISTING */}
      {subView === 'list' && (
        <div className="space-y-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                  placeholder="Search name, email, phone, skills..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm w-64"
                />
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
                </button>
                <div className="relative">
                  <button
                    onClick={() => setShowColumns(!showColumns)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Columns
                  </button>
                  {showColumns && (
                    <div className="absolute left-0 mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg p-3 z-20 space-y-1.5 text-xs">
                      {Object.keys(visibleCols).map((k) => (
                        <label key={k} className="flex items-center gap-2 capitalize">
                          <input
                            type="checkbox"
                            checked={visibleCols[k]}
                            onChange={(e) => setVisibleCols({ ...visibleCols, [k]: e.target.checked })}
                          />
                          {k.replace(/([A-Z])/g, ' $1')}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="createdAt">Sort: Created Date</option>
                  <option value="fullName">Sort: Name</option>
                  <option value="totalExperienceYears">Sort: Experience</option>
                  <option value="expectedCtc">Sort: Expected CTC</option>
                </select>
                <select value={sortDir} onChange={(e) => setSortDir(e.target.value as 'asc' | 'desc')} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="desc">Desc</option>
                  <option value="asc">Asc</option>
                </select>
              </div>
            </div>

            {showFilters && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                <input value={fDesignation} onChange={(e) => setFDesignation(e.target.value)} placeholder="Designation" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input value={fSkills} onChange={(e) => setFSkills(e.target.value)} placeholder="Skills (comma sep)" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input value={fCompany} onChange={(e) => setFCompany(e.target.value)} placeholder="Current Company" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input value={fLocation} onChange={(e) => setFLocation(e.target.value)} placeholder="Location" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input value={fEducation} onChange={(e) => setFEducation(e.target.value)} placeholder="Education" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input value={fNotice} onChange={(e) => setFNotice(e.target.value)} placeholder="Notice Period" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input type="number" value={fMinExp} onChange={(e) => setFMinExp(e.target.value)} placeholder="Min Exp (yrs)" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input type="number" value={fMaxExp} onChange={(e) => setFMaxExp(e.target.value)} placeholder="Max Exp (yrs)" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <input type="number" value={fMaxExpCtc} onChange={(e) => setFMaxExpCtc(e.target.value)} placeholder="Max Expected CTC" className="rounded border border-slate-300 px-2.5 py-1.5" />
                <select value={fSource} onChange={(e) => setFSource(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="">All Sources</option>
                  <option value="MANUAL">Manual</option>
                  <option value="RESUME_UPLOAD">Resume Upload</option>
                  <option value="BULK_IMPORT_CSV">CSV Import</option>
                  <option value="BULK_IMPORT_XLSX">Excel Import</option>
                </select>
                <select value={fPoolId} onChange={(e) => setFPoolId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="">All Talent Pools</option>
                  {pools.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <button
                  onClick={() => {
                    setFDesignation(''); setFSkills(''); setFCompany(''); setFLocation('');
                    setFEducation(''); setFNotice(''); setFSource(''); setFMinExp('');
                    setFMaxExp(''); setFMaxExpCtc(''); setFPoolId('');
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-slate-600 hover:bg-slate-50"
                >
                  Clear Filters
                </button>
              </div>
            )}

            {selectedIds.length > 0 && hasPerm('hiring.candidates.assign') && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                <span className="font-semibold text-slate-700">{selectedIds.length} selected</span>
                <select value={bulkRecruiterId} onChange={(e) => setBulkRecruiterId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1 bg-white">
                  <option value="">Assign Recruiter...</option>
                  {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                </select>
                <button
                  disabled={!bulkRecruiterId}
                  onClick={() =>
                    void platformApi.bulkAssignRecruiter(selectedIds, bulkRecruiterId).then(() => {
                      setSelectedIds([]);
                      onNotify('success', 'Recruiter assigned');
                      void loadCandidates();
                    })
                  }
                  className="px-3 py-1 rounded bg-brand-600 text-white font-medium disabled:opacity-50"
                >
                  Apply Bulk Assign
                </button>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={candidates.length > 0 && selectedIds.length === candidates.length}
                      onChange={(e) => setSelectedIds(e.target.checked ? candidates.map((c) => c.id) : [])}
                    />
                  </th>
                  <th className="px-3 py-3">Candidate</th>
                  {visibleCols.contact && <th className="px-3 py-3">Contact</th>}
                  {visibleCols.companyRole && <th className="px-3 py-3">Company & Role</th>}
                  {visibleCols.experience && <th className="px-3 py-3">Exp</th>}
                  {visibleCols.skills && <th className="px-3 py-3">Skills</th>}
                  {visibleCols.ctc && <th className="px-3 py-3">Curr / Exp CTC</th>}
                  {visibleCols.notice && <th className="px-3 py-3">Notice</th>}
                  {visibleCols.education && <th className="px-3 py-3">Education</th>}
                  {visibleCols.location && <th className="px-3 py-3">Location</th>}
                  {visibleCols.source && <th className="px-3 py-3">Source / Added</th>}
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {candidates.length === 0 ? (
                  <tr><td colSpan={12} className="px-4 py-8 text-center text-slate-500 text-sm">No candidates found. Add a candidate or import from Excel/CSV.</td></tr>
                ) : (
                  candidates.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={(e) => setSelectedIds((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 text-sm">{c.fullName}</div>
                        <div className="text-slate-500">{c.applicationCount} job app(s) · {c.hasResume ? 'Resume attached' : 'No resume'}</div>
                      </td>
                      {visibleCols.contact && (
                        <td className="px-3 py-2.5 text-slate-600">
                          <div>{c.email}</div>
                          <div>{c.phone || '—'}</div>
                        </td>
                      )}
                      {visibleCols.companyRole && (
                        <td className="px-3 py-2.5 text-slate-700">
                          <div className="font-medium">{c.currentDesignation || '—'}</div>
                          <div className="text-slate-500">{c.currentCompany || '—'}</div>
                        </td>
                      )}
                      {visibleCols.experience && <td className="px-3 py-2.5">{c.totalExperienceYears != null ? `${c.totalExperienceYears} yrs` : '—'}</td>}
                      {visibleCols.skills && <td className="px-3 py-2.5 max-w-[180px] truncate text-slate-600">{c.skillsSummary || '—'}</td>}
                      {visibleCols.ctc && <td className="px-3 py-2.5">{c.currentCtc ?? '—'} / {c.expectedCtc ?? '—'}</td>}
                      {visibleCols.notice && <td className="px-3 py-2.5">{c.noticePeriod || '—'}</td>}
                      {visibleCols.education && <td className="px-3 py-2.5">{c.highestEducation || '—'}</td>}
                      {visibleCols.location && <td className="px-3 py-2.5">{c.location || '—'}</td>}
                      {visibleCols.source && (
                        <td className="px-3 py-2.5 text-slate-500">
                          <div>{c.source}</div>
                          <div>{new Date(c.createdAt).toLocaleDateString()}</div>
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right space-x-1">
                        <button onClick={() => void openDetail(c.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 font-medium text-slate-700 hover:bg-slate-50">
                          <Eye className="h-3.5 w-3.5" /> Profile
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center text-xs text-slate-600">
            <span>Showing page {page + 1} ({totalElements} total)</span>
            <div className="flex gap-2">
              <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border border-slate-300 disabled:opacity-50">Prev</button>
              <button disabled={(page + 1) * 15 >= totalElements} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-slate-300 disabled:opacity-50">Next</button>
            </div>
          </div>
        </div>
      )}

      {/* 2. TALENT POOLS & AI MATCH */}
      {subView === 'pools' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {hasPerm('hiring.candidates.talent_pools') && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void platformApi.createTalentPool({ name: poolName, specialization: poolSpec, description: poolDesc }).then(() => {
                    setPoolName(''); setPoolSpec(''); setPoolDesc('');
                    onNotify('success', 'Talent pool created');
                    void loadAux();
                  });
                }}
                className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
              >
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <FolderKanban className="h-4 w-4 text-brand-600" /> Create Talent Pool
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <input required value={poolName} onChange={(e) => setPoolName(e.target.value)} placeholder="Pool Name (e.g. Java Developers)" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  <input value={poolSpec} onChange={(e) => setPoolSpec(e.target.value)} placeholder="Specialization" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                </div>
                <input value={poolDesc} onChange={(e) => setPoolDesc(e.target.value)} placeholder="Description" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">Create Pool</button>
              </form>
            )}

            <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-brand-600" /> AI Talent Pool Matching for Job Opening
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <select value={matchJobId} onChange={(e) => setMatchJobId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white">
                  {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
                </select>
                <select value={matchPoolId} onChange={(e) => setMatchPoolId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white">
                  <option value="">All Active Candidates</option>
                  {pools.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.candidateCount})</option>)}
                </select>
              </div>
              <button
                disabled={!matchJobId}
                onClick={() =>
                  void platformApi.analyzeTalentPoolForJob(matchJobId, matchPoolId || undefined).then(setPoolMatches)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> Analyze Talent Pool Compatibility
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {pools.map((p) => (
              <div key={p.id} className="bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="font-semibold text-sm text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500">{p.specialization || 'General'} · {p.candidateCount} candidate(s)</div>
                </div>
                <button
                  onClick={() => { setFPoolId(p.id); setSubView('list'); }}
                  className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  View Members
                </button>
              </div>
            ))}
          </div>

          {poolMatches && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
                Ranked Talent Pool Matches ({poolMatches.length})
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Candidate</th>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5">Matched Skills</th>
                    <th className="px-4 py-2.5">AI Explanation</th>
                    <th className="px-4 py-2.5 text-right">ATS Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {poolMatches.map((pm) => (
                    <tr key={pm.candidateId}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900 text-sm">{pm.fullName}</div>
                        <div className="text-slate-500">{pm.currentDesignation || pm.email}</div>
                      </td>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{pm.overallScore}% ({pm.matchCategory})</td>
                      <td className="px-4 py-2.5 text-emerald-700">{pm.matchedSkills.join(', ') || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-600 max-w-md">{pm.aiExplanation}</td>
                      <td className="px-4 py-2.5 text-right">
                        {pm.alreadyAppliedToJob ? (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">Already in ATS</span>
                        ) : (
                          hasPerm('hiring.candidates.associate_job') && (
                            <button
                              onClick={() => void handleAssociateJob(pm.candidateId, matchJobId).then(() =>
                                platformApi.analyzeTalentPoolForJob(matchJobId, matchPoolId || undefined).then(setPoolMatches)
                              )}
                              className="px-2.5 py-1 rounded bg-brand-600 text-white font-medium"
                            >
                              Associate with Job
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. 5-STEP EXCEL / CSV BULK IMPORT */}
      {subView === 'import' && (
        <div className="space-y-5">
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-brand-600" /> Bulk Candidate Import (Step {importStep} of 5)
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={() => void platformApi.downloadImportTemplate('csv').then((b) => triggerBlobDownload(b, 'candidates_import_template.csv'))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  Download CSV Template
                </button>
                <button
                  onClick={() => void platformApi.downloadImportTemplate('xlsx').then((b) => triggerBlobDownload(b, 'candidates_import_template.xlsx'))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  Download Excel (.xlsx) Template
                </button>
              </div>
            </div>

            {importStep === 1 && (
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3">
                <Upload className="h-8 w-8 text-slate-400 mx-auto" />
                <p className="text-sm text-slate-600">Upload a <strong>.xlsx</strong> or <strong>.csv</strong> file containing candidate rows.</p>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium cursor-pointer">
                  Choose File
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadImport(f);
                    }}
                  />
                </label>
              </div>
            )}

            {importStep === 2 && importUpload && (
              <div className="space-y-3">
                <div className="text-xs text-slate-600">
                  File: <strong>{importUpload.fileName}</strong> ({importUpload.totalRows} rows). Map file columns to Nexora candidate fields:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {importUpload.detectedHeaders.map((h) => (
                    <div key={h} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200">
                      <span className="font-medium text-slate-800">{h}</span>
                      <select
                        value={columnMapping[h] || ''}
                        onChange={(e) => setColumnMapping({ ...columnMapping, [h]: e.target.value })}
                        className="rounded border border-slate-300 px-2 py-1 bg-white"
                      >
                        {TARGET_FIELDS.map((tf) => <option key={tf.value} value={tf.value}>{tf.label}</option>)}
                        <option value={`custom:${h}`}>Custom Field: {h}</option>
                      </select>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setImportStep(1)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Back</button>
                  <button onClick={() => void handleValidateMapping()} className="px-4 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">
                    Validate & Preview
                  </button>
                </div>
              </div>
            )}

            {importStep === 4 && importPreview && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-3 text-xs">
                  <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-medium">Valid: {importPreview.validRows}</span>
                  <span className="px-2.5 py-1 rounded bg-rose-50 text-rose-700 font-medium">Invalid: {importPreview.invalidRows}</span>
                  <span className="px-2.5 py-1 rounded bg-amber-50 text-amber-700 font-medium">Duplicates: {importPreview.duplicateRows}</span>
                </div>
                <div className="max-h-72 overflow-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b">
                      <tr>
                        <th className="p-2">Row</th>
                        <th className="p-2">Status</th>
                        <th className="p-2">Full Name</th>
                        <th className="p-2">Email</th>
                        <th className="p-2">Error</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {importPreview.rows.map((r) => (
                        <tr key={r.rowId}>
                          <td className="p-2">{r.rowNumber}</td>
                          <td className="p-2 font-semibold">{r.rowStatus}</td>
                          <td className="p-2">{r.mappedData.fullName || '—'}</td>
                          <td className="p-2">{r.mappedData.email || '—'}</td>
                          <td className="p-2 text-rose-600">{r.errorMessage || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setImportStep(2)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Back</button>
                  <button
                    disabled={importPreview.validRows === 0}
                    onClick={() => void handleExecuteImport()}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium disabled:opacity-50"
                  >
                    Import {importPreview.validRows} Valid Candidate(s)
                  </button>
                </div>
              </div>
            )}

            {importStep === 5 && importSummary && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                <div className="font-semibold text-emerald-900 text-sm">Import Summary ({importSummary.status})</div>
                <div>Imported: <strong>{importSummary.importedRows}</strong> / {importSummary.totalRows} · Invalid: {importSummary.invalidRows} · Duplicates skipped: {importSummary.duplicateRows}</div>
                <div className="flex gap-2 pt-1">
                  {(importSummary.invalidRows > 0 || importSummary.duplicateRows > 0) && (
                    <button
                      onClick={() => void platformApi.downloadImportErrors(importSummary.importJobId).then((b) => triggerBlobDownload(b, 'import_error_report.csv'))}
                      className="px-3 py-1.5 rounded bg-white border border-emerald-300 text-emerald-800 font-medium"
                    >
                      Download Error Report
                    </button>
                  )}
                  <button onClick={() => { setImportStep(1); setImportUpload(null); setImportPreview(null); setImportSummary(null); }} className="px-3 py-1.5 rounded bg-brand-600 text-white font-medium">
                    New Import
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
            <h4 className="text-sm font-semibold text-slate-900">Import History</h4>
            {importHistory.length === 0 ? (
              <p className="text-xs text-slate-500">No import jobs run yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {importHistory.map((h) => (
                  <div key={h.id} className="flex justify-between items-center border-t border-slate-100 pt-2">
                    <div>
                      <span className="font-medium text-slate-900">{h.fileName}</span> ({h.fileType}) · {h.importedRows}/{h.totalRows} imported · {h.status}
                    </div>
                    <span className="text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT CANDIDATE + RESUME PARSE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleCreateCandidate(e)} className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCandidateId ? 'Edit Candidate Profile' : 'Add Candidate (Manual or Resume Auto-Extract)'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-xs text-slate-500">Close</button>
            </div>

            {!editingCandidateId && hasPerm('hiring.candidates.upload_resume') && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <span>Upload PDF or DOCX resume to auto-extract candidate details for review:</span>
                <label className="px-3 py-1.5 rounded bg-brand-600 text-white font-medium cursor-pointer">
                  {parsingResume ? 'Parsing...' : 'Upload & Parse Resume'}
                  <input type="file" accept=".pdf,.docx,.doc,.txt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleResumeUploadForAdd(f); }} />
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Full Name *" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input required type="email" disabled={Boolean(editingCandidateId)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email *" className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:bg-slate-100" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.currentCompany} onChange={(e) => setForm({ ...form, currentCompany: e.target.value })} placeholder="Current Company" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.currentDesignation} onChange={(e) => setForm({ ...form, currentDesignation: e.target.value })} placeholder="Current Designation" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" step="0.1" value={form.totalExperienceYears} onChange={(e) => setForm({ ...form, totalExperienceYears: e.target.value })} placeholder="Total Experience (years)" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" value={form.currentCtc} onChange={(e) => setForm({ ...form, currentCtc: e.target.value })} placeholder="Current CTC" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" value={form.expectedCtc} onChange={(e) => setForm({ ...form, expectedCtc: e.target.value })} placeholder="Expected CTC" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.noticePeriod} onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })} placeholder="Notice Period (e.g. 30 days)" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.highestEducation} onChange={(e) => setForm({ ...form, highestEducation: e.target.value })} placeholder="Highest Education" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Location" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="LinkedIn URL" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} placeholder="Portfolio / GitHub URL" className="rounded-lg border border-slate-300 px-3 py-1.5 sm:col-span-2" />
            </div>
            <input value={form.skillsSummary} onChange={(e) => setForm({ ...form, skillsSummary: e.target.value })} placeholder="Skills (comma-separated)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} rows={2} placeholder="Profile summary" className="w-full rounded-lg border border-slate-300 p-2 text-sm" />

            {/* Projects Section */}
            <div className="border rounded-lg p-3 space-y-2.5 bg-slate-50/70">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Projects ({formProjects.length})</span>
                <button
                  type="button"
                  onClick={() => setFormProjects([...formProjects, { title: '', role: '', techStack: '', duration: '', projectUrl: '', description: '' }])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Project
                </button>
              </div>
              {formProjects.length === 0 ? (
                <p className="text-[11px] text-slate-500">No projects added yet. Click &ldquo;Add Project&rdquo; to include candidate project details.</p>
              ) : (
                <div className="space-y-2.5">
                  {formProjects.map((proj, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={proj.title}
                          onChange={(e) => {
                            const next = [...formProjects];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setFormProjects(next);
                          }}
                          placeholder="Project Title *"
                          className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setFormProjects(formProjects.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          title="Remove project"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={proj.role || ''}
                          onChange={(e) => {
                            const next = [...formProjects];
                            next[idx] = { ...next[idx], role: e.target.value };
                            setFormProjects(next);
                          }}
                          placeholder="Role (e.g. Lead Developer)"
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                        />
                        <input
                          value={proj.techStack || ''}
                          onChange={(e) => {
                            const next = [...formProjects];
                            next[idx] = { ...next[idx], techStack: e.target.value };
                            setFormProjects(next);
                          }}
                          placeholder="Tech Stack (e.g. React, Java)"
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                        />
                        <input
                          value={proj.duration || ''}
                          onChange={(e) => {
                            const next = [...formProjects];
                            next[idx] = { ...next[idx], duration: e.target.value };
                            setFormProjects(next);
                          }}
                          placeholder="Duration (e.g. 6 months)"
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                        />
                      </div>
                      <input
                        value={proj.projectUrl || ''}
                        onChange={(e) => {
                          const next = [...formProjects];
                          next[idx] = { ...next[idx], projectUrl: e.target.value };
                          setFormProjects(next);
                        }}
                        placeholder="Project / Repository URL"
                        className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={proj.description || ''}
                        onChange={(e) => {
                          const next = [...formProjects];
                          next[idx] = { ...next[idx], description: e.target.value };
                          setFormProjects(next);
                        }}
                        placeholder="Project description & key outcomes"
                        className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Custom Fields Section */}
            <div className="border rounded-lg p-3 space-y-2.5 bg-slate-50/70">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Custom Fields ({formCustomFields.length})</span>
                <button
                  type="button"
                  onClick={() => setFormCustomFields([...formCustomFields, { key: '', value: '' }])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Custom Field
                </button>
              </div>
              {formCustomFields.length === 0 ? (
                <p className="text-[11px] text-slate-500">Need extra information (e.g. Visa Status, Certifications, Referral Name)? Click &ldquo;Add Custom Field&rdquo;.</p>
              ) : (
                <div className="space-y-2">
                  {formCustomFields.map((cf, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        value={cf.key}
                        onChange={(e) => {
                          const next = [...formCustomFields];
                          next[idx] = { ...next[idx], key: e.target.value };
                          setFormCustomFields(next);
                        }}
                        placeholder="Field Name (e.g. Certification)"
                        className="w-1/3 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      />
                      <input
                        value={cf.value}
                        onChange={(e) => {
                          const next = [...formCustomFields];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setFormCustomFields(next);
                        }}
                        placeholder="Field Value"
                        className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setFormCustomFields(formCustomFields.filter((_, i) => i !== idx))}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        title="Remove custom field"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddModal(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">
                {editingCandidateId ? 'Save Changes' : 'Confirm & Save Candidate'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CANDIDATE PROFILE DRAWER */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex justify-end">
          <div className="bg-white w-full max-w-2xl h-full overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between border-b pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{detail.candidate.fullName}</h3>
                <p className="text-xs text-slate-500">{detail.candidate.currentDesignation || 'Candidate'} · {detail.candidate.email} · {detail.candidate.phone || 'No phone'}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {detail.candidate.tags.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded bg-brand-50 text-brand-700 text-[11px]">{t}</span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {hasPerm('hiring.candidates.edit') && (
                  <button
                    onClick={() => openEditModal(detail)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 text-xs hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                )}
                {hasPerm('hiring.candidates.delete') && (
                  <button
                    onClick={() => void platformApi.archiveCandidateRecord(detail.candidate.id).then(() => { setDetail(null); void loadCandidates(); })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-200 text-rose-700 text-xs"
                  >
                    <Archive className="h-3.5 w-3.5" /> Archive
                  </button>
                )}
                <button onClick={() => setDetail(null)} className="text-sm text-slate-500">Close</button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['overview', 'personal', 'experience', 'projects', 'skills', 'education', 'resume', 'applications', 'activity'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setDetailTab(t)}
                  className={`px-2.5 py-1 rounded text-xs font-medium capitalize ${detailTab === t ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
                >
                  {t}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border">
                  <div><strong>Current Company:</strong> {detail.candidate.currentCompany || '—'}</div>
                  <div><strong>Total Experience:</strong> {detail.candidate.totalExperienceYears ?? '—'} yrs</div>
                  <div><strong>Current / Expected CTC:</strong> {detail.candidate.currentCtc ?? '—'} / {detail.candidate.expectedCtc ?? '—'}</div>
                  <div><strong>Notice Period:</strong> {detail.candidate.noticePeriod || '—'}</div>
                  <div><strong>Education:</strong> {detail.candidate.highestEducation || '—'}</div>
                  <div><strong>Location:</strong> {detail.candidate.location || '—'}</div>
                </div>

                {detail.candidate.customFields && Object.keys(detail.candidate.customFields).length > 0 && (
                  <div className="bg-slate-50 p-3.5 rounded-lg border space-y-1.5">
                    <div className="font-semibold text-slate-800">Custom Fields</div>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(detail.candidate.customFields).map(([k, v]) => (
                        <div key={k}><strong>{k}:</strong> {v || '—'}</div>
                      ))}
                    </div>
                  </div>
                )}

                {hasPerm('hiring.candidates.associate_job') && jobs.length > 0 && (
                  <div className="flex gap-2 items-center">
                    <Briefcase className="h-4 w-4 text-slate-500" />
                    <select value={associateJobId} onChange={(e) => setAssociateJobId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1 bg-white flex-1">
                      {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
                    </select>
                    <button onClick={() => void handleAssociateJob(detail.candidate.id, associateJobId)} className="px-3 py-1.5 rounded bg-brand-600 text-white font-medium">
                      Associate with Job
                    </button>
                  </div>
                )}

                {hasPerm('hiring.candidates.talent_pools') && pools.length > 0 && (
                  <div className="flex gap-2 items-center">
                    <FolderKanban className="h-4 w-4 text-slate-500" />
                    <select value={poolAssignId} onChange={(e) => setPoolAssignId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1 bg-white flex-1">
                      {pools.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <button
                      onClick={() => void platformApi.addCandidateToPool(poolAssignId, detail.candidate.id).then(() => { onNotify('success', 'Added to pool'); void openDetail(detail.candidate.id); void loadAux(); })}
                      className="px-3 py-1.5 rounded border border-slate-300 font-medium"
                    >
                      Add to Pool
                    </button>
                  </div>
                )}

                {hasPerm('hiring.candidates.edit') && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Tag className="h-4 w-4 text-slate-500 mt-1" />
                      <input value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="Add tag..." className="rounded border border-slate-300 px-2.5 py-1 flex-1" />
                      <button onClick={() => { if (tagText.trim()) void platformApi.addCandidateTag(detail.candidate.id, tagText.trim()).then(() => { setTagText(''); void openDetail(detail.candidate.id); }); }} className="px-3 py-1 rounded border border-slate-300">Add Tag</button>
                    </div>
                    <div className="flex gap-2">
                      <MessageSquare className="h-4 w-4 text-slate-500 mt-1" />
                      <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal note..." className="rounded border border-slate-300 px-2.5 py-1 flex-1" />
                      <button onClick={() => { if (noteText.trim()) void platformApi.addCandidateNote(detail.candidate.id, noteText.trim()).then(() => { setNoteText(''); void openDetail(detail.candidate.id); }); }} className="px-3 py-1 rounded bg-slate-800 text-white">Save Note</button>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-800">Notes ({detail.notes.length})</div>
                  {detail.notes.map((n) => (
                    <div key={n.id} className="p-2.5 rounded border bg-slate-50">
                      <div>{n.noteText}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{n.createdByName} · {new Date(n.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detailTab === 'personal' && (
              <div className="text-xs space-y-2">
                <div><strong>Email:</strong> {detail.candidate.email}</div>
                <div><strong>Phone:</strong> {detail.candidate.phone || '—'}</div>
                <div><strong>Location:</strong> {detail.candidate.location || '—'}</div>
                <div><strong>LinkedIn:</strong> {detail.candidate.linkedinUrl || '—'}</div>
                <div><strong>Portfolio:</strong> {detail.candidate.portfolioUrl || '—'}</div>
                <div><strong>Summary:</strong> {detail.candidate.summary || '—'}</div>
                {detail.candidate.customFields && Object.keys(detail.candidate.customFields).length > 0 && (
                  <div className="pt-2 border-t space-y-1">
                    <div className="font-semibold text-slate-800">Custom Fields</div>
                    {Object.entries(detail.candidate.customFields).map(([k, v]) => (
                      <div key={k}><strong>{k}:</strong> {v || '—'}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailTab === 'experience' && (
              <div className="text-xs space-y-2">
                {detail.experiences.length === 0 ? <p className="text-slate-500">Current: {detail.candidate.currentDesignation || '—'} at {detail.candidate.currentCompany || '—'}</p> : detail.experiences.map((e) => (
                  <div key={e.id} className="p-2.5 rounded border">
                    <div className="font-semibold">{e.designation} — {e.companyName}</div>
                    <div className="text-slate-500">{e.startDate || '?'} to {e.current ? 'Present' : e.endDate || '?'}</div>
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'projects' && (
              <div className="text-xs space-y-2.5">
                {(!detail.projects || detail.projects.length === 0) ? (
                  <p className="text-slate-500">No projects recorded for this candidate yet. Click &ldquo;Edit&rdquo; above to add projects.</p>
                ) : detail.projects.map((p, idx) => (
                  <div key={p.id || idx} className="p-3 rounded-lg border bg-slate-50/60 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{p.title}</span>
                      {p.duration && <span className="text-[11px] text-slate-500">{p.duration}</span>}
                    </div>
                    {p.role && <div className="text-slate-700"><strong>Role:</strong> {p.role}</div>}
                    {p.techStack && <div className="text-slate-700"><strong>Tech Stack:</strong> {p.techStack}</div>}
                    {p.projectUrl && (
                      <div>
                        <a href={p.projectUrl} target="_blank" rel="noreferrer" className="text-brand-600 underline break-all">
                          {p.projectUrl}
                        </a>
                      </div>
                    )}
                    {p.description && <p className="text-slate-600 whitespace-pre-line pt-1">{p.description}</p>}
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'skills' && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {detail.skills.length === 0 ? <span className="text-slate-500">{detail.candidate.skillsSummary || 'No skills listed'}</span> : detail.skills.map((s) => (
                  <span key={s.id} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">{s.skillName}</span>
                ))}
              </div>
            )}

            {detailTab === 'education' && (
              <div className="text-xs space-y-2">
                {detail.educations.length === 0 ? <p className="text-slate-500">Highest Education: {detail.candidate.highestEducation || '—'}</p> : detail.educations.map((ed) => (
                  <div key={ed.id} className="p-2.5 rounded border">
                    <div className="font-semibold">{ed.degree}</div>
                    <div className="text-slate-500">{ed.institution} {ed.graduationYear ? `(${ed.graduationYear})` : ''}</div>
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'resume' && (
              <div className="space-y-3 text-xs">
                {hasPerm('hiring.candidates.upload_resume') && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-brand-600 text-white cursor-pointer">
                    <Upload className="h-3.5 w-3.5" /> Upload / Replace Resume
                    <input type="file" accept=".pdf,.docx,.doc,.txt" className="hidden" onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void platformApi.uploadCandidateRecordResume(detail.candidate.id, f).then(() => openDetail(detail.candidate.id));
                    }} />
                  </label>
                )}
                {detail.resumes.map((r) => (
                  <div key={r.id} className="flex justify-between items-center p-2.5 rounded border">
                    <div>
                      <div className="font-medium">{r.fileName} {r.primary && <span className="text-emerald-600">(Primary)</span>}</div>
                      <div className="text-slate-400">Uploaded {new Date(r.uploadedAt).toLocaleString()}</div>
                    </div>
                    <button onClick={() => void platformApi.downloadCandidateRecordResume(r.id).then((b) => triggerBlobDownload(b, r.fileName))} className="px-2.5 py-1 rounded border border-slate-300">
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'applications' && (
              <div className="space-y-2 text-xs">
                {detail.applications.length === 0 ? <p className="text-slate-500">Not associated with any job openings yet.</p> : detail.applications.map((a) => (
                  <div key={a.applicationId} className="flex justify-between items-center p-2.5 rounded border">
                    <div>
                      <div className="font-semibold text-slate-900">{a.jobTitle}</div>
                      <div className="text-slate-500">Applied {new Date(a.appliedAt).toLocaleDateString()}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">{a.stage}</span>
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'activity' && (
              <div className="space-y-2 text-xs">
                {detail.activityLogs.map((l) => (
                  <div key={l.id} className="border-l-2 border-slate-200 pl-3 py-1">
                    <div className="font-medium">{l.action}</div>
                    <div className="text-slate-600">{l.details}</div>
                    <div className="text-[10px] text-slate-400">{l.actorEmail} · {new Date(l.createdAt).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
