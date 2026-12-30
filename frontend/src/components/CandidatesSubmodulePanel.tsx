import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Mail,
  Phone,
  MapPin,
  Building2,
  Clock,
  GraduationCap,
  ExternalLink,
  FileText,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  Columns3,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import { ScrollableTableWrapper } from './common/ScrollableTableWrapper';
import {
  CustomizeTableModal,
  DEFAULT_CANDIDATE_COLUMNS,
  mergeCandidateTableColumns,
} from './candidates/CustomizeTableModal';
import { DynamicCustomFieldsInputs } from './candidates/DynamicCustomFieldsInputs';
import { CANDIDATE_SOURCE_OPTIONS, CandidateSourceSelect } from './candidates/CandidateSourceSelect';
import { triggerBlobDownload } from './onboarding/onboardingUtils';
import type {
  CandidateDetail,
  CandidateFieldDefinition,
  CandidateProjectItem,
  CandidateRecord,
  CandidateTableColumnConfig,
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
  const navigate = useNavigate();
  const savedListState = (() => {
    try {
      const raw = sessionStorage.getItem('nexora_candidates_list_state');
      return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  })();

  const [subView, setSubView] = useState<'list' | 'pools' | 'import'>('list');
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState<number>(typeof savedListState?.page === 'number' ? savedListState.page : 0);
  const [sortBy, setSortBy] = useState<string>(typeof savedListState?.sortBy === 'string' ? savedListState.sortBy : 'createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(savedListState?.sortDir === 'asc' ? 'asc' : 'desc');
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [pools, setPools] = useState<TalentPool[]>([]);

  // Filters
  const [search, setSearch] = useState<string>(typeof savedListState?.search === 'string' ? savedListState.search : '');
  const [showFilters, setShowFilters] = useState(Boolean(savedListState?.showFilters));
  const [fDesignation, setFDesignation] = useState<string>(typeof savedListState?.fDesignation === 'string' ? savedListState.fDesignation : '');
  const [fSkills, setFSkills] = useState<string>(typeof savedListState?.fSkills === 'string' ? savedListState.fSkills : '');
  const [fCompany, setFCompany] = useState<string>(typeof savedListState?.fCompany === 'string' ? savedListState.fCompany : '');
  const [fLocation, setFLocation] = useState<string>(typeof savedListState?.fLocation === 'string' ? savedListState.fLocation : '');
  const [fEducation, setFEducation] = useState<string>(typeof savedListState?.fEducation === 'string' ? savedListState.fEducation : '');
  const [fNotice, setFNotice] = useState<string>(typeof savedListState?.fNotice === 'string' ? savedListState.fNotice : '');
  const [fSource, setFSource] = useState<string>(typeof savedListState?.fSource === 'string' ? savedListState.fSource : '');
  const [fMinExp, setFMinExp] = useState<string>(typeof savedListState?.fMinExp === 'string' ? savedListState.fMinExp : '');
  const [fMaxExp, setFMaxExp] = useState<string>(typeof savedListState?.fMaxExp === 'string' ? savedListState.fMaxExp : '');
  const [fMaxExpCtc, setFMaxExpCtc] = useState<string>(typeof savedListState?.fMaxExpCtc === 'string' ? savedListState.fMaxExpCtc : '');
  const [fPoolId, setFPoolId] = useState<string>(typeof savedListState?.fPoolId === 'string' ? savedListState.fPoolId : '');

  useEffect(() => {
    try {
      sessionStorage.setItem(
        'nexora_candidates_list_state',
        JSON.stringify({
          page,
          sortBy,
          sortDir,
          search,
          showFilters,
          fDesignation,
          fSkills,
          fCompany,
          fLocation,
          fEducation,
          fNotice,
          fSource,
          fMinExp,
          fMaxExp,
          fMaxExpCtc,
          fPoolId,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [page, sortBy, sortDir, search, showFilters, fDesignation, fSkills, fCompany, fLocation, fEducation, fNotice, fSource, fMinExp, fMaxExp, fMaxExpCtc, fPoolId]);

  // Column customization & dynamic fields
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [fieldDefinitions, setFieldDefinitions] = useState<CandidateFieldDefinition[]>([]);
  const [tableColumns, setTableColumns] = useState<CandidateTableColumnConfig[]>(DEFAULT_CANDIDATE_COLUMNS);
  const [editingStatusRowId, setEditingStatusRowId] = useState<string | null>(null);
  const [rowStatusInput, setRowStatusInput] = useState('');
  const [savingRowStatus, setSavingRowStatus] = useState(false);
  const [expandedRemarksCandidate, setExpandedRemarksCandidate] = useState<CandidateRecord | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRecruiterId, setBulkRecruiterId] = useState('');

  // Add / Edit Candidate + Resume Parse Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
  const emptyForm = {
    fullName: '',
    email: '',
    phone: '',
    currentCompany: '',
    currentDesignation: '',
    totalExperienceYears: '',
    relevantExperienceYears: '',
    skillsSummary: '',
    currentCtc: '',
    expectedCtc: '',
    noticePeriod: '',
    noticePeriodDays: '',
    highestEducation: '',
    location: '',
    nativeLocation: '',
    source: '',
    applicationDate: '',
    recruitmentStatus: '',
    linkedinUrl: '',
    portfolioUrl: '',
    resumeUrl: '',
    summary: '',
    screeningRemarks: '',
    stagedResumeToken: '',
  };
  const [form, setForm] = useState(emptyForm);
  const [formProjects, setFormProjects] = useState<CandidateProjectItem[]>([]);
  const [formCustomFields, setFormCustomFields] = useState<Array<{ key: string; value: string }>>([]);
  const [formDefinedFieldValues, setFormDefinedFieldValues] = useState<Record<string, string>>({});
  const [formResumeFile, setFormResumeFile] = useState<File | null>(null);

  // Candidate Profile Drawer & Resume Preview
  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'personal' | 'experience' | 'projects' | 'skills' | 'education' | 'resume' | 'applications' | 'activity'>('overview');
  const [noteText, setNoteText] = useState('');
  const [tagText, setTagText] = useState('');
  const [associateJobId, setAssociateJobId] = useState('');
  const [poolAssignId, setPoolAssignId] = useState('');
  const [resumePreview, setResumePreview] = useState<{
    fileName: string;
    url: string;
    kind: 'pdf' | 'text' | 'unsupported';
    textContent?: string;
    resumeId: string;
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(100);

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
      const [tp, users, hist, fieldDefs, savedCols] = await Promise.all([
        platformApi.listTalentPools(),
        hasPerm('company.users.view') ? platformApi.listCompanyUsers() : Promise.resolve([]),
        hasPerm('hiring.candidates.import') ? platformApi.listImportHistory() : Promise.resolve([]),
        platformApi.listCandidateFieldDefinitions().catch(() => [] as CandidateFieldDefinition[]),
        platformApi.getCandidateTableConfig().catch(() => [] as CandidateTableColumnConfig[]),
      ]);
      setPools(tp);
      setCompanyUsers(users);
      setImportHistory(hist);
      setFieldDefinitions(fieldDefs);
      setTableColumns(mergeCandidateTableColumns(savedCols, fieldDefs));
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

  const openAddModal = () => {
    setEditingCandidateId(null);
    setForm({
      ...emptyForm,
      applicationDate: new Date().toISOString().slice(0, 10),
    });
    setFormProjects([]);
    setFormCustomFields([]);
    const defaults: Record<string, string> = {};
    fieldDefinitions.forEach((d) => {
      if (d.defaultValue) defaults[d.fieldName] = d.defaultValue;
    });
    setFormDefinedFieldValues(defaults);
    setFormResumeFile(null);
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
      relevantExperienceYears: c.relevantExperienceYears != null ? String(c.relevantExperienceYears) : '',
      skillsSummary: c.skillsSummary || '',
      currentCtc: c.currentCtc != null ? String(c.currentCtc) : '',
      expectedCtc: c.expectedCtc != null ? String(c.expectedCtc) : '',
      noticePeriod: c.noticePeriod || '',
      noticePeriodDays: c.noticePeriodDays != null ? String(c.noticePeriodDays) : '',
      highestEducation: c.highestEducation || '',
      location: c.location || '',
      nativeLocation: c.nativeLocation || '',
      source: c.source || '',
      applicationDate: (c.applicationDate || c.createdAt || '').slice(0, 10),
      recruitmentStatus: c.recruitmentStatus || 'New',
      linkedinUrl: c.linkedinUrl || '',
      portfolioUrl: c.portfolioUrl || '',
      resumeUrl: c.resumeUrl || '',
      summary: c.summary || '',
      screeningRemarks: c.screeningRemarks || '',
      stagedResumeToken: '',
    });
    setFormResumeFile(null);
    setFormProjects(d.projects ? d.projects.map((p) => ({ ...p })) : []);
    const definedKeys = new Set(fieldDefinitions.map((def) => def.fieldName));
    const definedVals: Record<string, string> = {};
    fieldDefinitions.forEach((def) => {
      const v = c.customFields?.[def.fieldName] ?? c.customFields?.[def.displayLabel];
      if (v != null) definedVals[def.fieldName] = v;
    });
    setFormDefinedFieldValues(definedVals);
    setFormCustomFields(
      c.customFields
        ? Object.entries(c.customFields)
          .filter(([key]) => !definedKeys.has(key))
          .map(([key, value]) => ({ key, value }))
        : []
    );
    setShowAddModal(true);
  };

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    const customFieldsMap: Record<string, string> = {};
    for (const def of fieldDefinitions) {
      const val = (formDefinedFieldValues[def.fieldName] ?? def.defaultValue ?? '').trim();
      if (def.required && !val) {
        onNotify('error', `${def.displayLabel} is required.`);
        return;
      }
      if (val) {
        customFieldsMap[def.fieldName] = val;
      }
    }
    for (const cf of formCustomFields) {
      const k = cf.key.trim();
      const v = cf.value.trim();
      if (!k && v) {
        onNotify('error', 'Please enter a Custom Field Name for every Field Information entry.');
        return;
      }
      if (k) {
        if (Object.prototype.hasOwnProperty.call(customFieldsMap, k)) {
          onNotify('error', `Duplicate custom field name "${k}". Field names must be unique.`);
          return;
        }
        customFieldsMap[k] = v;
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
    if (form.resumeUrl.trim()) {
      const lowerUrl = form.resumeUrl.trim().toLowerCase();
      if (!lowerUrl.startsWith('http://') && !lowerUrl.startsWith('https://')) {
        onNotify('error', 'Resume Link must be a valid URL starting with http:// or https://');
        return;
      }
    }
    if (!form.source.trim()) {
      onNotify('error', 'Please select a candidate Source.');
      return;
    }
    const payload = {
      fullName: form.fullName,
      email: form.email,
      phone: form.phone || undefined,
      currentCompany: form.currentCompany || undefined,
      currentDesignation: form.currentDesignation || undefined,
      totalExperienceYears: form.totalExperienceYears ? Number(form.totalExperienceYears) : undefined,
      relevantExperienceYears: form.relevantExperienceYears ? Number(form.relevantExperienceYears) : undefined,
      skillsSummary: form.skillsSummary || undefined,
      currentCtc: form.currentCtc ? Number(form.currentCtc) : undefined,
      expectedCtc: form.expectedCtc ? Number(form.expectedCtc) : undefined,
      noticePeriod: form.noticePeriod || undefined,
      noticePeriodDays: form.noticePeriodDays ? Number(form.noticePeriodDays) : undefined,
      highestEducation: form.highestEducation || undefined,
      location: form.location || undefined,
      nativeLocation: form.nativeLocation || undefined,
      source: form.source.trim(),
      applicationDate: form.applicationDate || undefined,
      recruitmentStatus: form.recruitmentStatus.trim() || 'New',
      linkedinUrl: form.linkedinUrl || undefined,
      portfolioUrl: form.portfolioUrl || undefined,
      resumeUrl: form.resumeUrl.trim() || undefined,
      summary: form.summary || undefined,
      screeningRemarks: form.screeningRemarks || undefined,
      customFields: customFieldsMap,
      projects: cleanProjects,
    };
    try {
      let savedCandidateId = editingCandidateId;
      if (editingCandidateId) {
        await platformApi.updateCandidateRecord(editingCandidateId, payload);
        if (formResumeFile) {
          await platformApi.uploadCandidateRecordResume(editingCandidateId, formResumeFile);
        }
        onNotify('success', 'Candidate profile updated');
        if (detail && detail.candidate.id === editingCandidateId) {
          await openDetail(editingCandidateId);
        }
      } else {
        const created = await platformApi.createCandidateRecord({
          ...payload,
          source: form.source.trim(),
          stagedResumeToken: form.stagedResumeToken || undefined,
        });
        savedCandidateId = created.id;
        if (formResumeFile && savedCandidateId) {
          await platformApi.uploadCandidateRecordResume(savedCandidateId, formResumeFile);
        }
        onNotify('success', 'Candidate added to centralized database');
      }
      setShowAddModal(false);
      setEditingCandidateId(null);
      setForm(emptyForm);
      setFormProjects([]);
      setFormCustomFields([]);
      setFormResumeFile(null);
      await loadCandidates();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || (editingCandidateId ? 'Failed to update candidate' : 'Failed to add candidate'));
    }
  };

  const closeResumePreview = useCallback(() => {
    setResumePreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setPreviewZoom(100);
  }, []);

  const handleViewResume = async (resumeId: string, fileName: string, contentType?: string) => {
    setPreviewLoading(true);
    try {
      const blob = await platformApi.viewCandidateRecordResume(resumeId);
      const lowerName = (fileName || '').toLowerCase();
      const mime = (contentType || blob.type || '').toLowerCase();
      const isPdf = mime.includes('pdf') || lowerName.endsWith('.pdf');
      const isText = mime.startsWith('text/') || lowerName.endsWith('.txt');

      if (resumePreview?.url) {
        URL.revokeObjectURL(resumePreview.url);
      }

      if (isPdf) {
        const pdfBlob = new Blob([blob], { type: 'application/pdf' });
        const url = URL.createObjectURL(pdfBlob);
        setPreviewZoom(100);
        setResumePreview({ fileName, url, kind: 'pdf', resumeId });
      } else if (isText) {
        const textContent = await blob.text();
        setResumePreview({ fileName, url: '', kind: 'text', textContent, resumeId });
      } else {
        setResumePreview({ fileName, url: '', kind: 'unsupported', resumeId });
      }
    } catch {
      onNotify('error', 'Unable to load resume preview. The file may be missing or unavailable.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleExportCsv = async () => {
    if (selectedIds.length === 0 && totalElements === 0) {
      onNotify('error', 'No candidates available to export');
      return;
    }
    try {
      const params: Record<string, string | number | undefined> =
        selectedIds.length > 0
          ? { candidateIds: selectedIds.join(','), sortBy, sortDir }
          : {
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
          };
      const blob = await platformApi.exportCandidatesCsv(params);
      const filename = selectedIds.length > 0 ? 'candidates_selected_export.csv' : 'candidates_export.csv';
      triggerBlobDownload(blob, filename);
      onNotify(
        'success',
        selectedIds.length > 0
          ? `Exported ${selectedIds.length} selected candidate(s)`
          : `Exported ${totalElements} candidate(s)`
      );
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to export candidates');
    }
  };

  const openDetail = (id: string) => {
    closeResumePreview();
    navigate(`/dashboard/hr/candidates/${id}`);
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
            { id: 'list', label: `All Candidates${fPoolId ? '' : ` (${totalElements})`}` },
            { id: 'pools', label: `Talent Pools (${pools.length})`, perm: 'hiring.candidates.view' },
            { id: 'import', label: 'Excel / CSV Import', perm: 'hiring.candidates.import' },
          ]
            .filter((t) => !t.perm || hasPerm(t.perm))
            .map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  if (t.id === 'list') {
                    setFPoolId('');
                    setPage(0);
                  }
                  setSubView(t.id as typeof subView);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border ${subView === t.id && !(t.id === 'list' && fPoolId)
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
              >
                {t.label}
              </button>
            ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasPerm('hiring.candidates.import') && (
            <button
              type="button"
              onClick={() =>
                void platformApi
                  .downloadImportTemplate('csv')
                  .then((b) => triggerBlobDownload(b, 'candidates_sample_template.csv'))
                  .catch(() => onNotify('error', 'Failed to download sample CSV'))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Download Sample CSV
            </button>
          )}
          {hasPerm('hiring.candidates.export') && (
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              {selectedIds.length > 0 ? `Export CSV (${selectedIds.length} selected)` : 'Export CSV'}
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
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Columns3 className="h-3.5 w-3.5" /> Customize Table
                </button>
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
                  {CANDIDATE_SOURCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                  <option value="MANUAL">Manual</option>
                  <option value="RESUME_UPLOAD">Resume Upload</option>
                  <option value="BULK_IMPORT_CSV">CSV Import</option>
                  <option value="BULK_IMPORT_XLSX">Excel Import</option>
                </select>
                <select
                  value={fPoolId}
                  onChange={(e) => {
                    setFPoolId(e.target.value);
                    setPage(0);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 bg-white"
                >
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

            {fPoolId && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-brand-50 border border-brand-200 text-xs text-brand-800">
                <span>
                  Viewing Talent Pool:{' '}
                  <strong>{pools.find((p) => p.id === fPoolId)?.name || 'Selected Pool'}</strong> ({totalElements} candidate{totalElements === 1 ? '' : 's'})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFPoolId('');
                    setPage(0);
                  }}
                  className="font-semibold text-brand-700 hover:text-brand-900 underline"
                >
                  Show All Candidates
                </button>
              </div>
            )}

            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-700">{selectedIds.length} candidate(s) selected</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-slate-500 hover:text-slate-700 underline"
                  >
                    Clear selection
                  </button>
                </div>
                {hasPerm('hiring.candidates.assign') && (
                  <div className="flex flex-wrap items-center gap-2">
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
            )}
          </div>

          {(() => {
            const activeColumns = tableColumns.filter((col) => col.visible);
            return (
              <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
                <table className="w-full min-w-[1150px] text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-[11px] font-semibold tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-3 w-8">
                        <input
                          type="checkbox"
                          aria-label="Select all candidates on this page"
                          checked={candidates.length > 0 && candidates.every((c) => selectedIds.includes(c.id))}
                          onChange={(e) => {
                            const pageIds = candidates.map((c) => c.id);
                            if (e.target.checked) {
                              setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                            } else {
                              setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                            }
                          }}
                        />
                      </th>
                      {activeColumns.map((col) => (
                        <th key={col.key} className="px-3 py-3 whitespace-nowrap">
                          {col.label}
                        </th>
                      ))}
                      <th className="px-3 py-3 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {candidates.length === 0 ? (
                      <tr>
                        <td colSpan={activeColumns.length + 2} className="px-4 py-8 text-center text-slate-500 text-sm">
                          No candidates found. Add a candidate or import from Excel/CSV.
                        </td>
                      </tr>
                    ) : (
                      candidates.map((c) => {
                        const formatNotice = (np?: string, days?: number) => {
                          if (np && np.trim()) {
                            const lower = np.trim().toLowerCase();
                            if (lower.includes('immediate')) return 'Immediate';
                            return np.trim().replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
                          }
                          if (days != null) return days === 0 ? 'Immediate' : `${days} Days`;
                          return '—';
                        };
                        const formatSource = (src?: string) => {
                          if (!src) return 'Other';
                          const map: Record<string, string> = {
                            NAUKRI: 'Naukri',
                            INDEED: 'Indeed',
                            LINKEDIN: 'LinkedIn',
                            REFERRAL: 'Referral',
                            COMPANY_WEBSITE: 'Company Website',
                            CAREER_PORTAL: 'Company Website',
                            RESUME_UPLOAD: 'Resume Upload',
                            MANUAL: 'Manual Entry',
                            EXCEL_IMPORT: 'Excel Import',
                            OTHER: 'Other',
                          };
                          const key = src.trim().toUpperCase();
                          return map[key] || src;
                        };
                        const appDate = c.applicationDate || c.createdAt;
                        const formattedAppDate = appDate
                          ? new Date(appDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                          : '—';
                        const recStatus = c.recruitmentStatus || 'New';
                        const statusLower = recStatus.toLowerCase();
                        const statusStyle =
                          statusLower === 'hired' || statusLower === 'selected' || statusLower === 'offer accepted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : statusLower === 'offer released' || statusLower === 'interview scheduled' || statusLower === 'interview completed'
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : statusLower === 'screening' || statusLower === 'shortlisted' || statusLower === 'under review'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : statusLower === 'rejected'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : statusLower === 'on hold'
                                    ? 'bg-slate-100 text-slate-700 border-slate-300'
                                    : 'bg-sky-50 text-sky-700 border-sky-200';
                        const remarks = c.screeningRemarks?.trim() || '';

                        const renderCell = (col: CandidateTableColumnConfig) => {
                          if (col.key === 'candidateName') {
                            return (
                              <td key={col.key} className="px-3 py-3 min-w-[165px]">
                                <div className="font-semibold text-slate-900 text-sm">{c.fullName}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {c.currentDesignation || 'Candidate'} · {c.applicationCount} app(s)
                                </div>
                              </td>
                            );
                          }
                          if (col.key === 'contact') {
                            return (
                              <td key={col.key} className="px-3 py-3 text-slate-600 min-w-[200px]">
                                <div className="truncate max-w-[220px]" title={c.email}>
                                  <span className="text-slate-400 font-medium">Email:</span> {c.email}
                                </div>
                                <div className="mt-0.5 whitespace-nowrap">
                                  <span className="text-slate-400 font-medium">Mobile:</span> {c.phone || '—'}
                                </div>
                              </td>
                            );
                          }
                          if (col.key === 'location') {
                            return (
                              <td key={col.key} className="px-3 py-3 text-slate-600 min-w-[175px]">
                                <div className="truncate max-w-[200px]" title={c.location || ''}>
                                  <span className="text-slate-400 font-medium">Current:</span> {c.location || '—'}
                                </div>
                                <div className="mt-0.5 truncate max-w-[200px]" title={c.nativeLocation || ''}>
                                  <span className="text-slate-400 font-medium">Native:</span> {c.nativeLocation || '—'}
                                </div>
                              </td>
                            );
                          }
                          if (col.key === 'experience') {
                            return (
                              <td key={col.key} className="px-3 py-3 text-slate-700 whitespace-nowrap">
                                <div>
                                  <span className="text-slate-400 font-medium">Total:</span>{' '}
                                  {c.totalExperienceYears != null ? `${c.totalExperienceYears} Years` : '—'}
                                </div>
                                <div className="mt-0.5">
                                  <span className="text-slate-400 font-medium">Relevant:</span>{' '}
                                  {c.relevantExperienceYears != null ? `${c.relevantExperienceYears} Years` : '—'}
                                </div>
                              </td>
                            );
                          }
                          if (col.key === 'notice') {
                            return (
                              <td key={col.key} className="px-3 py-3 whitespace-nowrap font-medium text-slate-700">
                                {formatNotice(c.noticePeriod, c.noticePeriodDays)}
                              </td>
                            );
                          }
                          if (col.key === 'applicationDate') {
                            return (
                              <td key={col.key} className="px-3 py-3 whitespace-nowrap text-slate-600">
                                {formattedAppDate}
                              </td>
                            );
                          }
                          if (col.key === 'source') {
                            return (
                              <td key={col.key} className="px-3 py-3 whitespace-nowrap text-slate-700 font-medium">
                                {formatSource(c.source)}
                              </td>
                            );
                          }
                          if (col.key === 'status') {
                            return (
                              <td key={col.key} className="px-3 py-3 whitespace-nowrap">
                                {editingStatusRowId === c.id ? (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      setSavingRowStatus(true);
                                      void platformApi
                                        .updateCandidateStatus(c.id, rowStatusInput.trim() || 'New')
                                        .then(() => {
                                          setEditingStatusRowId(null);
                                          onNotify('success', 'Candidate status updated');
                                          void loadCandidates();
                                        })
                                        .catch(() => onNotify('error', 'Failed to update status'))
                                        .finally(() => setSavingRowStatus(false));
                                    }}
                                    className="inline-flex items-center gap-1"
                                  >
                                    <input
                                      autoFocus
                                      value={rowStatusInput}
                                      onChange={(e) => setRowStatusInput(e.target.value)}
                                      className="w-28 rounded border border-indigo-300 px-2 py-0.5 text-[11px]"
                                    />
                                    <button
                                      type="submit"
                                      disabled={savingRowStatus}
                                      className="px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-semibold"
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingStatusRowId(null)}
                                      className="px-1.5 py-0.5 rounded border border-slate-300 text-[10px]"
                                    >
                                      ×
                                    </button>
                                  </form>
                                ) : (
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusStyle}`}>
                                    {recStatus}
                                    {hasPerm('hiring.candidates.edit') && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingStatusRowId(c.id);
                                          setRowStatusInput(recStatus);
                                        }}
                                        title="Edit Status"
                                        className="opacity-60 hover:opacity-100"
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </button>
                                    )}
                                  </span>
                                )}
                              </td>
                            );
                          }
                          if (col.key === 'remark') {
                            return (
                              <td key={col.key} className="px-3 py-3 min-w-[170px] max-w-[220px] text-slate-600">
                                {remarks ? (
                                  <div className="space-y-1">
                                    <p className="line-clamp-2" title={remarks}>{remarks}</p>
                                    {remarks.length > 60 && (
                                      <button
                                        type="button"
                                        onClick={() => setExpandedRemarksCandidate(c)}
                                        className="text-[11px] font-semibold text-brand-600 hover:underline"
                                      >
                                        View full remark
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            );
                          }
                          if (col.key.startsWith('custom:')) {
                            const fieldKey = col.key.slice('custom:'.length);
                            const def = fieldDefinitions.find((d) => d.fieldName === fieldKey);
                            const val =
                              c.customFields?.[fieldKey] ??
                              (def ? c.customFields?.[def.displayLabel] : undefined) ??
                              c.customFields?.[col.label];
                            return (
                              <td key={col.key} className="px-3 py-3 text-slate-700 max-w-[180px] truncate" title={val || ''}>
                                {val && val.trim() ? val : '—'}
                              </td>
                            );
                          }
                          return <td key={col.key} className="px-3 py-3 text-slate-400">—</td>;
                        };

                        return (
                          <tr key={c.id} className="hover:bg-slate-50/70 align-top">
                            <td className="px-3 py-3">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(c.id)}
                                onChange={(e) => setSelectedIds((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))}
                              />
                            </td>
                            {activeColumns.map(renderCell)}
                            {/* Actions */}
                            <td className="px-3 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void openDetail(c.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View
                                </button>
                                {hasPerm('hiring.candidates.edit') && (
                                  <button
                                    type="button"
                                    onClick={() => void platformApi.getCandidateDetail(c.id).then(openEditModal)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    <Pencil className="h-3.5 w-3.5" /> Edit
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </ScrollableTableWrapper>
            );
          })()}

          {expandedRemarksCandidate && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setExpandedRemarksCandidate(null)}>
              <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b pb-2.5">
                  <h4 className="text-sm font-bold text-slate-900">
                    Remark — {expandedRemarksCandidate.fullName}
                  </h4>
                  <button type="button" onClick={() => setExpandedRemarksCandidate(null)} className="text-xs text-slate-500 hover:text-slate-700">
                    Close
                  </button>
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {expandedRemarksCandidate.screeningRemarks}
                </p>
              </div>
            </div>
          )}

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
                  onClick={() => { setFPoolId(p.id); setPage(0); setSubView('list'); }}
                  className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium hover:bg-slate-50"
                >
                  View Members
                </button>
              </div>
            ))}
          </div>

          {poolMatches && (
            <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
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
            </ScrollableTableWrapper>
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
                {editingCandidateId ? 'Edit Candidate Profile' : 'Add Candidate'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-xs text-slate-500">Close</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Full Name *" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input required type="email" disabled={Boolean(editingCandidateId)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email *" className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:bg-slate-100" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone / Mobile Number" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.currentCompany} onChange={(e) => setForm({ ...form, currentCompany: e.target.value })} placeholder="Current Company" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.currentDesignation} onChange={(e) => setForm({ ...form, currentDesignation: e.target.value })} placeholder="Current Designation" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" step="0.1" value={form.totalExperienceYears} onChange={(e) => setForm({ ...form, totalExperienceYears: e.target.value })} placeholder="Total Experience (years)" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" step="0.1" value={form.relevantExperienceYears} onChange={(e) => setForm({ ...form, relevantExperienceYears: e.target.value })} placeholder="Relevant Experience (years)" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" value={form.currentCtc} onChange={(e) => setForm({ ...form, currentCtc: e.target.value })} placeholder="Current CTC" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input type="number" value={form.expectedCtc} onChange={(e) => setForm({ ...form, expectedCtc: e.target.value })} placeholder="Expected CTC" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.noticePeriod} onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })} placeholder="Notice Period (e.g. Immediate, 30 Days)" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.highestEducation} onChange={(e) => setForm({ ...form, highestEducation: e.target.value })} placeholder="Highest Education" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Current Location" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Native Location</label>
                <input value={form.nativeLocation} onChange={(e) => setForm({ ...form, nativeLocation: e.target.value })} placeholder="Native Location" className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Source *</label>
                <CandidateSourceSelect
                  value={form.source}
                  onChange={(nextSource) => setForm({ ...form, source: nextSource })}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Date of Application</label>
                <input
                  type="date"
                  value={form.applicationDate}
                  onChange={(e) => setForm({ ...form, applicationDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Candidate Status</label>
                <input
                  value={form.recruitmentStatus}
                  onChange={(e) => setForm({ ...form, recruitmentStatus: e.target.value })}
                  placeholder="e.g. New, Screening, Shortlisted"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="LinkedIn URL" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} placeholder="Portfolio / GitHub URL" className="rounded-lg border border-slate-300 px-3 py-1.5 sm:col-span-2" />
            </div>

            {/* Resume Upload & Resume Link Section */}
            <div className="border rounded-lg p-3.5 space-y-3 bg-slate-50/70">
              <div className="text-xs font-semibold text-slate-800">Resume (Upload File and/or Paste Link)</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <label className="block font-medium text-slate-600">Option 1 — Upload Resume (PDF, DOC, DOCX · Max 10 MB)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer font-medium text-slate-700">
                      <Upload className="h-3.5 w-3.5" />
                      {formResumeFile ? 'Replace File' : 'Choose Resume File'}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const ext = file.name.toLowerCase();
                          if (!ext.endsWith('.pdf') && !ext.endsWith('.doc') && !ext.endsWith('.docx')) {
                            onNotify('error', 'Unsupported resume format. Please upload PDF, DOC, or DOCX.');
                            return;
                          }
                          if (file.size > 10 * 1024 * 1024) {
                            onNotify('error', 'Resume file size must be 10 MB or smaller.');
                            return;
                          }
                          setFormResumeFile(file);
                        }}
                      />
                    </label>
                    {formResumeFile && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 max-w-full">
                        <span className="truncate max-w-[160px]" title={formResumeFile.name}>{formResumeFile.name}</span>
                        <button
                          type="button"
                          onClick={() => setFormResumeFile(null)}
                          className="text-rose-600 hover:text-rose-800 font-bold"
                          title="Remove selected file"
                        >
                          ×
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block font-medium text-slate-600">Option 2 — Resume Link (Google Drive, OneDrive, etc.)</label>
                  <input
                    type="url"
                    value={form.resumeUrl}
                    onChange={(e) => setForm({ ...form, resumeUrl: e.target.value })}
                    placeholder="https://drive.google.com/..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                  />
                </div>
              </div>
            </div>
            <input value={form.skillsSummary} onChange={(e) => setForm({ ...form, skillsSummary: e.target.value })} placeholder="Skills (comma-separated)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} rows={2} placeholder="Profile summary" className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
            <textarea value={form.screeningRemarks} onChange={(e) => setForm({ ...form, screeningRemarks: e.target.value })} rows={2} placeholder="Screening Remarks (HR screening comments)" className="w-full rounded-lg border border-slate-300 p-2 text-sm" />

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

            {/* Configured Dynamic Custom Fields */}
            {fieldDefinitions.length > 0 && (
              <div className="border rounded-lg p-3.5 space-y-2.5 bg-indigo-50/40">
                <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Columns3 className="h-3.5 w-3.5 text-brand-600" /> Configured Candidate Fields
                </div>
                <DynamicCustomFieldsInputs
                  definitions={fieldDefinitions}
                  values={formDefinedFieldValues}
                  onChange={setFormDefinedFieldValues}
                />
              </div>
            )}

            {/* Custom Fields Section */}
            <div className="border rounded-lg p-3 space-y-2.5 bg-slate-50/70">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-800">Additional Custom Fields ({formCustomFields.length})</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Add extra details such as Courses, Certifications, Visa Availability, Languages Known, Hobbies, or Notice Period.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormCustomFields([...formCustomFields, { key: '', value: '' }])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Custom Field
                </button>
              </div>
              {formCustomFields.length === 0 ? (
                <p className="text-[11px] text-slate-500">Click &ldquo;Add Custom Field&rdquo; to record additional candidate details.</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 px-0.5">
                    <span className="w-1/3">Custom Field Name</span>
                    <span className="flex-1">Field Information of Candidate</span>
                    <span className="w-7" />
                  </div>
                  {formCustomFields.map((cf, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        value={cf.key}
                        onChange={(e) => {
                          const next = [...formCustomFields];
                          next[idx] = { ...next[idx], key: e.target.value };
                          setFormCustomFields(next);
                        }}
                        placeholder="e.g. Courses, Certifications, Visa Availability"
                        className="w-1/3 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      />
                      <input
                        value={cf.value}
                        onChange={(e) => {
                          const next = [...formCustomFields];
                          next[idx] = { ...next[idx], value: e.target.value };
                          setFormCustomFields(next);
                        }}
                        placeholder="Enter the relevant information of candidate"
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex justify-end">
          <div className="bg-white w-full max-w-3xl h-full flex flex-col shadow-2xl border-l border-slate-200">
            {/* Drawer Header */}
            <div className="px-6 py-5 border-b border-slate-200 bg-slate-50/70 shrink-0">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-xl bg-brand-600 text-white font-bold text-base flex items-center justify-center shrink-0 shadow-sm">
                    {detail.candidate.fullName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase())
                      .join('') || 'C'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900 truncate">{detail.candidate.fullName}</h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${detail.candidate.status === 'ARCHIVED'
                            ? 'bg-slate-100 text-slate-600 border-slate-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                      >
                        {detail.candidate.status}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-600 mt-0.5 truncate">
                      {detail.candidate.currentDesignation || 'Role not specified'}
                      {detail.candidate.currentCompany ? ` at ${detail.candidate.currentCompany}` : ''}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {detail.candidate.email}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {detail.candidate.phone || 'Not provided'}
                      </span>
                      {detail.candidate.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {detail.candidate.location}
                        </span>
                      )}
                    </div>
                    {detail.candidate.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {detail.candidate.tags.map((t) => (
                          <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-100 text-[11px] font-medium">
                            <Tag className="h-2.5 w-2.5" /> {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {hasPerm('hiring.candidates.edit') && (
                    <button
                      type="button"
                      onClick={() => openEditModal(detail)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                  )}
                  {hasPerm('hiring.candidates.delete') && detail.candidate.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      onClick={() =>
                        void platformApi.archiveCandidateRecord(detail.candidate.id).then(() => {
                          onNotify('success', 'Candidate archived');
                          setDetail(null);
                          void loadCandidates();
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 text-xs font-semibold hover:bg-rose-50 transition"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Close candidate details"
                    onClick={() => {
                      closeResumePreview();
                      setDetail(null);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="px-6 border-b border-slate-200 bg-white overflow-x-auto shrink-0">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'overview', label: 'Overview' },
                    { id: 'personal', label: 'Personal' },
                    { id: 'experience', label: `Experience (${detail.experiences.length})` },
                    { id: 'projects', label: `Projects (${detail.projects?.length || 0})` },
                    { id: 'skills', label: 'Skills' },
                    { id: 'education', label: `Education (${detail.educations.length})` },
                    { id: 'resume', label: `Resume (${detail.resumes.length})` },
                    { id: 'applications', label: `Applications (${detail.applications.length})` },
                    { id: 'activity', label: 'Activity' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDetailTab(t.id)}
                    className={`px-3 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition ${detailTab === t.id
                        ? 'border-brand-600 text-brand-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                      }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/40">
              {detailTab === 'overview' && (
                <div className="space-y-5 text-xs">
                  {/* Key Snapshot Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" /> Current Company
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {detail.candidate.currentCompany || <span className="text-slate-400 font-normal">Not specified</span>}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                        <Briefcase className="h-3.5 w-3.5 text-slate-400" /> Total Experience
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1">
                        {detail.candidate.totalExperienceYears != null ? `${detail.candidate.totalExperienceYears} years` : <span className="text-slate-400 font-normal">Not specified</span>}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="text-[11px] font-medium text-slate-500">Current / Expected CTC</div>
                      <div className="text-sm font-semibold text-slate-900 mt-1">
                        {detail.candidate.currentCtc != null || detail.candidate.expectedCtc != null
                          ? `${detail.candidate.currentCtc ?? '—'} / ${detail.candidate.expectedCtc ?? '—'}`
                          : <span className="text-slate-400 font-normal">Not specified</span>}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" /> Notice Period
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1">
                        {detail.candidate.noticePeriod || <span className="text-slate-400 font-normal">Not specified</span>}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5 text-slate-400" /> Highest Education
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {detail.candidate.highestEducation || <span className="text-slate-400 font-normal">Not specified</span>}
                      </div>
                    </div>
                    <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                      <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" /> Location
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
                        {detail.candidate.location || <span className="text-slate-400 font-normal">Not specified</span>}
                      </div>
                    </div>
                  </div>

                  {detail.candidate.summary && (
                    <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5">
                      <div className="text-xs font-semibold text-slate-800">Profile Summary</div>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{detail.candidate.summary}</p>
                    </div>
                  )}

                  {detail.candidate.customFields && Object.keys(detail.candidate.customFields).length > 0 && (
                    <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                      <div className="text-xs font-semibold text-slate-800">Additional Information</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {Object.entries(detail.candidate.customFields).map(([k, v]) => (
                          <div key={k} className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{k}</div>
                            <div className="text-xs font-medium text-slate-800 mt-0.5">{v || '—'}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Actions Card */}
                  {(hasPerm('hiring.candidates.associate_job') || hasPerm('hiring.candidates.talent_pools') || hasPerm('hiring.candidates.edit')) && (
                    <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                      <div className="text-xs font-semibold text-slate-800">Recruitment Actions</div>
                      {hasPerm('hiring.candidates.associate_job') && jobs.length > 0 && (
                        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                          <div className="flex items-center gap-2 flex-1">
                            <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
                            <select value={associateJobId} onChange={(e) => setAssociateJobId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white flex-1 text-xs">
                              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
                            </select>
                          </div>
                          <button type="button" onClick={() => void handleAssociateJob(detail.candidate.id, associateJobId)} className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold shrink-0 transition">
                            Associate with Job
                          </button>
                        </div>
                      )}

                      {hasPerm('hiring.candidates.talent_pools') && pools.length > 0 && (
                        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                          <div className="flex items-center gap-2 flex-1">
                            <FolderKanban className="h-4 w-4 text-slate-400 shrink-0" />
                            <select value={poolAssignId} onChange={(e) => setPoolAssignId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white flex-1 text-xs">
                              {pools.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => void platformApi.addCandidateToPool(poolAssignId, detail.candidate.id).then(() => { onNotify('success', 'Added to pool'); void openDetail(detail.candidate.id); void loadAux(); })}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 shrink-0 transition"
                          >
                            Add to Pool
                          </button>
                        </div>
                      )}

                      {hasPerm('hiring.candidates.edit') && (
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <div className="flex gap-2">
                            <Tag className="h-4 w-4 text-slate-400 mt-1.5 shrink-0" />
                            <input value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="Add tag (e.g. Strong Backend)..." className="rounded-lg border border-slate-300 px-2.5 py-1.5 flex-1 text-xs" />
                            <button type="button" onClick={() => { if (tagText.trim()) void platformApi.addCandidateTag(detail.candidate.id, tagText.trim()).then(() => { setTagText(''); void openDetail(detail.candidate.id); }); }} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700">Add Tag</button>
                          </div>
                          <div className="flex gap-2">
                            <MessageSquare className="h-4 w-4 text-slate-400 mt-1.5 shrink-0" />
                            <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal HR note..." className="rounded-lg border border-slate-300 px-2.5 py-1.5 flex-1 text-xs" />
                            <button type="button" onClick={() => { if (noteText.trim()) void platformApi.addCandidateNote(detail.candidate.id, noteText.trim()).then(() => { setNoteText(''); void openDetail(detail.candidate.id); }); }} className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold">Save Note</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Internal Notes */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                    <div className="font-semibold text-slate-800">Internal Notes ({detail.notes.length})</div>
                    {detail.notes.length === 0 ? (
                      <p className="text-slate-400 italic">No internal notes recorded yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {detail.notes.map((n) => (
                          <div key={n.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70">
                            <div className="text-slate-800">{n.noteText}</div>
                            <div className="text-[10px] text-slate-400 mt-1">{n.createdByName} · {new Date(n.createdAt).toLocaleString()}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {detailTab === 'personal' && (
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4 text-xs">
                  <div className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">Contact & Personal Details</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 uppercase">Email Address</div>
                      <div className="font-medium text-slate-900 mt-0.5">{detail.candidate.email}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 uppercase">Phone Number</div>
                      <div className="font-medium text-slate-900 mt-0.5">{detail.candidate.phone || <span className="text-slate-400 font-normal">Not provided</span>}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 uppercase">Location</div>
                      <div className="font-medium text-slate-900 mt-0.5">{detail.candidate.location || <span className="text-slate-400 font-normal">Not provided</span>}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 uppercase">Source</div>
                      <div className="font-medium text-slate-900 mt-0.5">{detail.candidate.source}</div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 uppercase">LinkedIn Profile</div>
                      <div className="mt-0.5">
                        {detail.candidate.linkedinUrl ? (
                          <a href={detail.candidate.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline break-all">
                            {detail.candidate.linkedinUrl} <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-slate-400 uppercase">Portfolio / GitHub</div>
                      <div className="mt-0.5">
                        {detail.candidate.portfolioUrl ? (
                          <a href={detail.candidate.portfolioUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline break-all">
                            {detail.candidate.portfolioUrl} <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-100">
                    <div className="text-[11px] font-medium text-slate-400 uppercase mb-1">Summary</div>
                    <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                      {detail.candidate.summary || <span className="text-slate-400 italic">No summary provided.</span>}
                    </p>
                  </div>
                  {detail.candidate.customFields && Object.keys(detail.candidate.customFields).length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="font-semibold text-slate-800">Custom Fields</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {Object.entries(detail.candidate.customFields).map(([k, v]) => (
                          <div key={k} className="bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                            <span className="text-slate-500">{k}:</span> <span className="font-medium text-slate-900">{v || '—'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'experience' && (
                <div className="space-y-3 text-xs">
                  {detail.experiences.length === 0 ? (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-1.5">
                      <div className="font-semibold text-slate-800">Current Role</div>
                      {detail.candidate.currentDesignation || detail.candidate.currentCompany ? (
                        <p className="text-slate-600">
                          {detail.candidate.currentDesignation || 'Role not specified'} at {detail.candidate.currentCompany || 'Company not specified'}
                        </p>
                      ) : (
                        <p className="text-slate-400 italic">No work experience entries recorded yet.</p>
                      )}
                    </div>
                  ) : (
                    detail.experiences.map((e) => (
                      <div key={e.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-sm text-slate-900">{e.designation}</div>
                          <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                            {e.startDate || '?'} – {e.current ? 'Present' : e.endDate || '?'}
                          </span>
                        </div>
                        <div className="text-slate-600 font-medium">{e.companyName}</div>
                        {e.description && <p className="text-slate-600 pt-1 whitespace-pre-line">{e.description}</p>}
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'projects' && (
                <div className="space-y-3 text-xs">
                  {!detail.projects || detail.projects.length === 0 ? (
                    <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-500">
                      No projects recorded for this candidate yet. Click &ldquo;Edit&rdquo; above to add project details.
                    </div>
                  ) : (
                    detail.projects.map((p, idx) => (
                      <div key={p.id || idx} className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-slate-900">{p.title}</span>
                          {p.duration && <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{p.duration}</span>}
                        </div>
                        {p.role && <div className="text-slate-700"><span className="text-slate-400">Role:</span> <span className="font-medium">{p.role}</span></div>}
                        {p.techStack && <div className="text-slate-700"><span className="text-slate-400">Tech Stack:</span> <span className="font-medium">{p.techStack}</span></div>}
                        {p.projectUrl && (
                          <div>
                            <a href={p.projectUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline break-all">
                              {p.projectUrl} <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          </div>
                        )}
                        {p.description && <p className="text-slate-600 whitespace-pre-line pt-1 leading-relaxed">{p.description}</p>}
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'skills' && (
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 text-xs">
                  <div className="font-semibold text-slate-800">Skills & Competencies</div>
                  {detail.skills.length === 0 ? (
                    detail.candidate.skillsSummary ? (
                      <div className="flex flex-wrap gap-1.5">
                        {detail.candidate.skillsSummary.split(',').map((sk) => sk.trim()).filter(Boolean).map((sk) => (
                          <span key={sk} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-medium border border-slate-200/70">
                            {sk}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 italic">No skills listed for this candidate.</p>
                    )
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {detail.skills.map((s) => (
                        <span key={s.id} className="px-2.5 py-1 rounded-full bg-brand-50 text-brand-800 font-medium border border-brand-100">
                          {s.skillName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'education' && (
                <div className="space-y-3 text-xs">
                  {detail.educations.length === 0 ? (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-1">
                      <div className="font-semibold text-slate-800">Highest Education</div>
                      <p className="text-slate-600">
                        {detail.candidate.highestEducation || <span className="text-slate-400 italic">No education details provided.</span>}
                      </p>
                    </div>
                  ) : (
                    detail.educations.map((ed) => (
                      <div key={ed.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-1">
                        <div className="font-semibold text-sm text-slate-900">{ed.degree}</div>
                        <div className="text-slate-600">
                          {ed.institution || 'Institution not specified'} {ed.graduationYear ? `· Class of ${ed.graduationYear}` : ''}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'resume' && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-xl border border-slate-200">
                    <div>
                      <div className="font-semibold text-slate-900">Candidate Resumes</div>
                      <div className="text-slate-500 mt-0.5">Preview PDF resumes directly in your browser or download the original file.</div>
                    </div>
                    {hasPerm('hiring.candidates.upload_resume') && (
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold cursor-pointer transition">
                        <Upload className="h-3.5 w-3.5" /> Upload / Replace Resume
                        <input
                          type="file"
                          accept=".pdf,.docx,.doc,.txt"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void platformApi.uploadCandidateRecordResume(detail.candidate.id, f).then(() => openDetail(detail.candidate.id));
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {detail.resumes.length === 0 ? (
                    <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-500">
                      No resume has been uploaded for this candidate yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {detail.resumes.map((r) => (
                        <div key={r.id} className="bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate flex items-center gap-2">
                                <span className="truncate">{r.fileName}</span>
                                {r.primary && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold shrink-0">
                                    Primary
                                  </span>
                                )}
                              </div>
                              <div className="text-slate-400 mt-0.5">Uploaded {new Date(r.uploadedAt).toLocaleString()}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={previewLoading}
                              onClick={() => void handleViewResume(r.id, r.fileName, r.contentType)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-50 border border-brand-200 text-brand-700 hover:bg-brand-100 font-semibold transition disabled:opacity-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              {previewLoading ? 'Loading...' : 'View'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void platformApi.downloadCandidateRecordResume(r.id).then((b) => triggerBlobDownload(b, r.fileName))}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline Resume Preview Panel */}
                  {resumePreview && (
                    <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="h-4 w-4 text-slate-300 shrink-0" />
                          <span className="text-xs font-semibold truncate">{resumePreview.fileName}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {resumePreview.kind === 'pdf' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setPreviewZoom((z) => Math.max(50, z - 25))}
                                title="Zoom out"
                                className="p-1 rounded hover:bg-slate-700 text-slate-200"
                              >
                                <ZoomOut className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-[11px] font-mono px-1.5 text-slate-200">{previewZoom}%</span>
                              <button
                                type="button"
                                onClick={() => setPreviewZoom((z) => Math.min(200, z + 25))}
                                title="Zoom in"
                                className="p-1 rounded hover:bg-slate-700 text-slate-200"
                              >
                                <ZoomIn className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewZoom(100)}
                                title="Reset zoom"
                                className="p-1 rounded hover:bg-slate-700 text-slate-200"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void platformApi
                                .downloadCandidateRecordResume(resumePreview.resumeId)
                                .then((b) => triggerBlobDownload(b, resumePreview.fileName))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-medium ml-1"
                          >
                            <Download className="h-3 w-3" /> Download
                          </button>
                          <button
                            type="button"
                            onClick={closeResumePreview}
                            title="Close preview"
                            className="p-1 rounded hover:bg-slate-700 text-slate-300 ml-1"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {resumePreview.kind === 'pdf' && (
                        <div className="bg-slate-100 overflow-auto max-h-[540px] p-2">
                          <div style={{ width: `${previewZoom}%`, minWidth: '100%' }}>
                            <iframe
                              title={`Resume Preview - ${resumePreview.fileName}`}
                              src={`${resumePreview.url}#toolbar=1&navpanes=0`}
                              className="w-full h-[500px] rounded border border-slate-200 bg-white"
                            />
                          </div>
                        </div>
                      )}

                      {resumePreview.kind === 'text' && (
                        <pre className="p-4 text-xs text-slate-800 whitespace-pre-wrap font-mono max-h-[420px] overflow-auto bg-slate-50">
                          {resumePreview.textContent || 'Empty file.'}
                        </pre>
                      )}

                      {resumePreview.kind === 'unsupported' && (
                        <div className="p-6 text-center space-y-2 bg-slate-50">
                          <p className="text-xs text-slate-600">
                            Inline browser preview is available for PDF and plain-text resumes. This file format requires downloading to view locally.
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              void platformApi
                                .downloadCandidateRecordResume(resumePreview.resumeId)
                                .then((b) => triggerBlobDownload(b, resumePreview.fileName))
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                          >
                            <Download className="h-3.5 w-3.5" /> Download {resumePreview.fileName}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'applications' && (
                <div className="space-y-2.5 text-xs">
                  {detail.applications.length === 0 ? (
                    <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-slate-500">
                      Not associated with any job openings yet.
                    </div>
                  ) : (
                    detail.applications.map((a) => (
                      <div key={a.applicationId} className="bg-white flex justify-between items-center p-4 rounded-xl border border-slate-200">
                        <div>
                          <div className="font-semibold text-sm text-slate-900">{a.jobTitle}</div>
                          <div className="text-slate-500 mt-0.5">Applied {new Date(a.appliedAt).toLocaleDateString()}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-semibold">{a.stage}</span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'activity' && (
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 text-xs">
                  {detail.activityLogs.length === 0 ? (
                    <p className="text-slate-400 italic">No activity logged yet.</p>
                  ) : (
                    detail.activityLogs.map((l) => (
                      <div key={l.id} className="border-l-2 border-brand-200 pl-3.5 py-1">
                        <div className="font-semibold text-slate-900">{l.action}</div>
                        <div className="text-slate-600 mt-0.5">{l.details}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{l.actorEmail} · {new Date(l.createdAt).toLocaleString()}</div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <CustomizeTableModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        columns={tableColumns}
        fieldDefinitions={fieldDefinitions}
        canEditFields={hasPerm('hiring.candidates.edit')}
        onSaved={(cols, defs) => {
          setTableColumns(mergeCandidateTableColumns(cols, defs));
          setFieldDefinitions(defs);
        }}
        onNotify={onNotify}
      />
    </div>
  );
};
