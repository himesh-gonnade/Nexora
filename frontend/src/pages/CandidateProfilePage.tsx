import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderGit2,
  GraduationCap,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  Columns3,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { platformApi } from '../api/platformApi';
import { DynamicCustomFieldsInputs } from '../components/candidates/DynamicCustomFieldsInputs';
import { CandidateSourceSelect } from '../components/candidates/CandidateSourceSelect';
import { HrWorkspaceShell } from '../components/HrWorkspaceShell';
import { useAuth } from '../context/AuthContext';
import { CandidateDetail, CandidateFieldDefinition, CandidateProjectItem, JobOpening } from '../types/platform';

const DOC_ACCEPT =
  '.pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png';

const formatFileSize = (bytes?: number) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const CandidateProfilePage: React.FC = () => {
  const { candidateId } = useParams<{ candidateId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const perms = user?.permissions || [];
  const hasPerm = (p: string) => perms.includes(p);

  const [detail, setDetail] = useState<CandidateDetail | null>(null);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [fieldDefinitions, setFieldDefinitions] = useState<CandidateFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Delete & Inline Status Edit
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingCandidate, setDeletingCandidate] = useState(false);
  const [editingStatus, setEditingStatus] = useState(false);
  const [statusInput, setStatusInput] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Resume preview
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState('');
  const [previewName, setPreviewName] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Actions
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [tagText, setTagText] = useState('');
  const [associateJobId, setAssociateJobId] = useState('');

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    currentDesignation: '',
    currentCompany: '',
    totalExperienceYears: '',
    relevantExperienceYears: '',
    skillsSummary: '',
    highestEducation: '',
    location: '',
    nativeLocation: '',
    source: '',
    applicationDate: '',
    recruitmentStatus: 'New',
    noticePeriod: '',
    currentCtc: '',
    expectedCtc: '',
    linkedinUrl: '',
    portfolioUrl: '',
    resumeUrl: '',
    summary: '',
    screeningRemarks: '',
  });
  const [editCustomFields, setEditCustomFields] = useState<Array<{ key: string; value: string }>>([]);
  const [editDefinedFieldValues, setEditDefinedFieldValues] = useState<Record<string, string>>({});
  const [editProjects, setEditProjects] = useState<CandidateProjectItem[]>([]);
  const [editResumeFile, setEditResumeFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    if (!candidateId) return;
    setLoading(true);
    setError(null);
    try {
      const [candDetail, jobList, fieldDefs] = await Promise.all([
        platformApi.getCandidateDetail(candidateId),
        platformApi.listCompanyJobs().catch(() => [] as JobOpening[]),
        platformApi.listCandidateFieldDefinitions().catch(() => [] as CandidateFieldDefinition[]),
      ]);
      setDetail(candDetail);
      setJobs(jobList);
      setFieldDefinitions(fieldDefs);
    } catch {
      setError('Failed to load candidate profile.');
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewMime('');
    setPreviewName('');
  };

  const handleBack = () => {
    navigate('/dashboard/hr?tab=hiring.candidates');
  };

  const handleDeleteCandidate = async () => {
    if (!detail) return;
    setDeletingCandidate(true);
    try {
      await platformApi.deleteCandidateRecord(detail.candidate.id);
      navigate('/dashboard/hr?tab=hiring.candidates', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to delete candidate' });
      setDeleteConfirmOpen(false);
    } finally {
      setDeletingCandidate(false);
    }
  };

  const handleSaveInlineStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSavingStatus(true);
    try {
      await platformApi.updateCandidateStatus(detail.candidate.id, statusInput.trim() || 'New');
      setEditingStatus(false);
      setToast({ type: 'success', text: 'Candidate status updated' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to update status' });
    } finally {
      setSavingStatus(false);
    }
  };

  const openEditModal = () => {
    if (!detail) return;
    const c = detail.candidate;
    setEditForm({
      fullName: c.fullName || '',
      email: c.email || '',
      phone: c.phone || '',
      currentDesignation: c.currentDesignation || '',
      currentCompany: c.currentCompany || '',
      totalExperienceYears: c.totalExperienceYears != null ? String(c.totalExperienceYears) : '',
      relevantExperienceYears: c.relevantExperienceYears != null ? String(c.relevantExperienceYears) : '',
      skillsSummary: c.skillsSummary || '',
      highestEducation: c.highestEducation || '',
      location: c.location || '',
      nativeLocation: c.nativeLocation || '',
      source: c.source || '',
      applicationDate: (c.applicationDate || c.createdAt || '').slice(0, 10),
      recruitmentStatus: c.recruitmentStatus || 'New',
      noticePeriod: c.noticePeriod || '',
      currentCtc: c.currentCtc != null ? String(c.currentCtc) : '',
      expectedCtc: c.expectedCtc != null ? String(c.expectedCtc) : '',
      linkedinUrl: c.linkedinUrl || '',
      portfolioUrl: c.portfolioUrl || '',
      resumeUrl: c.resumeUrl || '',
      summary: c.summary || '',
      screeningRemarks: c.screeningRemarks || '',
    });
    const definedKeys = new Set(fieldDefinitions.map((d) => d.fieldName));
    const definedVals: Record<string, string> = {};
    fieldDefinitions.forEach((d) => {
      const existing = c.customFields?.[d.fieldName] ?? c.customFields?.[d.displayLabel];
      if (existing != null) definedVals[d.fieldName] = existing;
    });
    setEditDefinedFieldValues(definedVals);
    setEditCustomFields(
      c.customFields
        ? Object.entries(c.customFields)
            .filter(([key]) => !definedKeys.has(key))
            .map(([key, value]) => ({ key, value }))
        : []
    );
    setEditProjects(detail.projects ? detail.projects.map((p) => ({ ...p })) : []);
    setEditResumeFile(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (editForm.resumeUrl.trim()) {
      const lowerUrl = editForm.resumeUrl.trim().toLowerCase();
      if (!lowerUrl.startsWith('http://') && !lowerUrl.startsWith('https://')) {
        setToast({ type: 'error', text: 'Resume Link must start with http:// or https://' });
        return;
      }
    }
    const customFieldsMap: Record<string, string> = {};
    for (const def of fieldDefinitions) {
      const val = (editDefinedFieldValues[def.fieldName] ?? def.defaultValue ?? '').trim();
      if (def.required && !val) {
        setToast({ type: 'error', text: `${def.displayLabel} is required.` });
        return;
      }
      if (val) {
        customFieldsMap[def.fieldName] = val;
      }
    }
    for (const cf of editCustomFields) {
      const k = cf.key.trim();
      const v = cf.value.trim();
      if (!k && v) {
        setToast({ type: 'error', text: 'Please enter a Custom Field Name for every Field Information entry.' });
        return;
      }
      if (k) {
        if (Object.prototype.hasOwnProperty.call(customFieldsMap, k)) {
          setToast({ type: 'error', text: `Duplicate custom field name "${k}". Field names must be unique.` });
          return;
        }
        customFieldsMap[k] = v;
      }
    }
    setSavingEdit(true);
    try {
      await platformApi.updateCandidateRecord(detail.candidate.id, {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim() || undefined,
        currentDesignation: editForm.currentDesignation.trim() || undefined,
        currentCompany: editForm.currentCompany.trim() || undefined,
        totalExperienceYears: editForm.totalExperienceYears ? Number(editForm.totalExperienceYears) : undefined,
        relevantExperienceYears: editForm.relevantExperienceYears ? Number(editForm.relevantExperienceYears) : undefined,
        skillsSummary: editForm.skillsSummary.trim() || undefined,
        highestEducation: editForm.highestEducation.trim() || undefined,
        location: editForm.location.trim() || undefined,
        nativeLocation: editForm.nativeLocation.trim() || undefined,
        source: editForm.source.trim() || undefined,
        applicationDate: editForm.applicationDate || undefined,
        recruitmentStatus: editForm.recruitmentStatus.trim() || 'New',
        noticePeriod: editForm.noticePeriod.trim() || undefined,
        currentCtc: editForm.currentCtc ? Number(editForm.currentCtc) : undefined,
        expectedCtc: editForm.expectedCtc ? Number(editForm.expectedCtc) : undefined,
        linkedinUrl: editForm.linkedinUrl.trim() || undefined,
        portfolioUrl: editForm.portfolioUrl.trim() || undefined,
        resumeUrl: editForm.resumeUrl.trim() || undefined,
        summary: editForm.summary.trim() || undefined,
        screeningRemarks: editForm.screeningRemarks.trim() || undefined,
        customFields: customFieldsMap,
        projects: editProjects
          .filter((p) => p.title && p.title.trim())
          .map((p) => ({
            id: p.id,
            title: p.title.trim(),
            role: p.role?.trim() || undefined,
            techStack: p.techStack?.trim() || undefined,
            duration: p.duration?.trim() || undefined,
            projectUrl: p.projectUrl?.trim() || undefined,
            description: p.description?.trim() || undefined,
          })),
      });
      if (editResumeFile) {
        await platformApi.uploadCandidateRecordResume(detail.candidate.id, editResumeFile);
      }
      setToast({ type: 'success', text: 'Candidate profile updated' });
      setEditResumeFile(null);
      setEditOpen(false);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to update candidate profile' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDownloadResume = async (resumeId: string, fileName: string) => {
    try {
      const blob = await platformApi.downloadCandidateRecordResume(resumeId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'candidate_document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', text: 'Failed to download document' });
    }
  };

  const handlePreviewResume = async (resumeId: string, fileName: string, contentType?: string) => {
    closePreview();
    setLoadingPreview(true);
    try {
      const rawBlob = await platformApi.downloadCandidateRecordResume(resumeId);
      const lower = (fileName || '').toLowerCase();
      const mime = lower.endsWith('.pdf')
        ? 'application/pdf'
        : lower.endsWith('.png')
          ? 'image/png'
          : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
            ? 'image/jpeg'
            : contentType || rawBlob.type || 'application/octet-stream';
      const typed = new Blob([rawBlob], { type: mime });
      setPreviewMime(mime);
      setPreviewName(fileName);
      setPreviewUrl(URL.createObjectURL(typed));
    } catch {
      setToast({ type: 'error', text: 'Failed to load document preview' });
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !detail) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: 'error', text: 'File size must not exceed 5 MB' });
      return;
    }
    setUploadingDoc(true);
    try {
      await platformApi.uploadCandidateRecordResume(detail.candidate.id, file);
      setToast({ type: 'success', text: `Uploaded "${file.name}"` });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Unsupported format. Allowed: PDF, JPG, JPEG, PNG, DOC, DOCX (max 5 MB).' });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !noteText.trim()) return;
    try {
      await platformApi.addCandidateNote(detail.candidate.id, noteText.trim());
      setNoteText('');
      setToast({ type: 'success', text: 'Note added' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to add note' });
    }
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !tagText.trim()) return;
    try {
      await platformApi.addCandidateTag(detail.candidate.id, tagText.trim());
      setTagText('');
      setToast({ type: 'success', text: 'Tag added' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to add tag' });
    }
  };

  const handleAssociateJob = async () => {
    if (!detail || !associateJobId) return;
    try {
      await platformApi.associateCandidateWithJob(detail.candidate.id, associateJobId);
      setAssociateJobId('');
      setToast({ type: 'success', text: 'Candidate associated with job opening' });
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to associate with job' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Loading candidate profile...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex flex-col items-center justify-center gap-4">
        <p className="text-sm text-red-600">{error || 'Candidate not found.'}</p>
        <button
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Candidates
        </button>
      </div>
    );
  }

  const c = detail.candidate;
  const primaryResume = detail.resumes.find((r) => r.primary) || detail.resumes[0];
  const latestApp = detail.applications[0];
  const initials =
    c.fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'C';

  const isPdfPreview = previewMime === 'application/pdf' || previewName.toLowerCase().endsWith('.pdf');
  const isImagePreview = previewMime.startsWith('image/') || /\.(png|jpe?g)$/i.test(previewName);

  return (
    <HrWorkspaceShell
      title={c.fullName}
      subtitle="Hiring & Recruitment · Candidate Profile"
      activeTab="hiring.candidates"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-brand-600 transition"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Candidates
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {primaryResume && (
              <button
                type="button"
                onClick={() => void handleDownloadResume(primaryResume.id, primaryResume.fileName)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Download Resume
              </button>
            )}
            {hasPerm('hiring.candidates.edit') && (
              <button
                type="button"
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit Profile
              </button>
            )}
            {hasPerm('hiring.candidates.delete') && (
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete Candidate
              </button>
            )}
          </div>
        </div>

        {/* A. Candidate Header */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-2xl bg-brand-600 text-white font-bold text-xl flex items-center justify-center shrink-0 shadow-sm">
                {initials}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-slate-900">{c.fullName}</h1>
                  {editingStatus ? (
                    <form onSubmit={(e) => void handleSaveInlineStatus(e)} className="inline-flex items-center gap-1.5">
                      <input
                        autoFocus
                        value={statusInput}
                        onChange={(e) => setStatusInput(e.target.value)}
                        placeholder="Recruitment status..."
                        className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-medium"
                      />
                      <button
                        type="submit"
                        disabled={savingStatus}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {savingStatus ? '...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingStatus(false)}
                        className="px-2 py-1 rounded-lg border border-slate-300 text-xs text-slate-600"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {c.recruitmentStatus || 'New'}
                      {hasPerm('hiring.candidates.edit') && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusInput(c.recruitmentStatus || 'New');
                            setEditingStatus(true);
                          }}
                          title="Edit Recruitment Status"
                          className="text-indigo-500 hover:text-indigo-800"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  )}
                  {latestApp && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
                      {latestApp.jobTitle} · {latestApp.stage}
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium text-slate-700">
                  {c.currentDesignation || 'Designation not specified'}
                  {c.currentCompany ? ` at ${c.currentCompany}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-slate-400" /> {c.email}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400" /> {c.phone || 'Not provided'}
                  </span>
                  {c.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" /> {c.location}
                    </span>
                  )}
                </div>
                {c.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {c.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                      >
                        <Tag className="h-3 w-3 text-slate-500" /> {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-3 shrink-0">
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Experience</div>
                <div className="text-sm font-bold text-slate-900">
                  {c.totalExperienceYears != null ? `${c.totalExperienceYears} yrs` : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Notice Period</div>
                <div className="text-sm font-bold text-slate-900">{c.noticePeriod || '—'}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Current / Exp. CTC</div>
                <div className="text-sm font-bold text-slate-900">
                  {c.currentCtc ?? '—'} / {c.expectedCtc ?? '—'}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                <div className="text-[11px] text-slate-500">Applications</div>
                <div className="text-sm font-bold text-slate-900">{detail.applications.length}</div>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            {/* B. Personal Information */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <User className="h-4 w-4 text-brand-600" /> Personal Information
              </h2>
              {c.summary && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed">
                  {c.summary}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Full Name</div>
                  <div className="font-medium text-slate-900">{c.fullName}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Email</div>
                  <div className="font-medium text-slate-900">{c.email}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Phone</div>
                  <div className="font-medium text-slate-900">{c.phone || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Current Location</div>
                  <div className="font-medium text-slate-900">{c.location || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Native Location</div>
                  <div className="font-medium text-slate-900">{c.nativeLocation || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Source</div>
                  <div className="font-medium text-slate-900">{c.source || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Relevant Experience</div>
                  <div className="font-medium text-slate-900">
                    {c.relevantExperienceYears != null ? `${c.relevantExperienceYears} years` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Experience</div>
                  <div className="font-medium text-slate-900">
                    {c.totalExperienceYears != null ? `${c.totalExperienceYears} years` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Highest Qualification</div>
                  <div className="font-medium text-slate-900">{c.highestEducation || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Notice Period</div>
                  <div className="font-medium text-slate-900">{c.noticePeriod || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Date of Application</div>
                  <div className="font-medium text-slate-900">
                    {new Date(c.applicationDate || c.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Skills</div>
                  <div className="font-medium text-slate-900">{c.skillsSummary || '—'}</div>
                </div>
                <div className="flex flex-wrap gap-3 items-center pt-1">
                  {c.linkedinUrl && (
                    <a
                      href={c.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                    >
                      <Link2 className="h-3.5 w-3.5" /> LinkedIn
                    </a>
                  )}
                  {c.portfolioUrl && (
                    <a
                      href={c.portfolioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Portfolio
                    </a>
                  )}
                </div>
              </div>
              {c.screeningRemarks && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 text-xs">
                  <div className="font-semibold text-amber-900 mb-1">HR Screening Remarks</div>
                  <div className="text-amber-800 whitespace-pre-wrap">{c.screeningRemarks}</div>
                </div>
              )}
            </section>

            {/* Custom Fields (shown only when present or visible definitions exist) */}
            {(() => {
              const visibleDefs = fieldDefinitions.filter((d) => d.visible);
              const defKeySet = new Set(fieldDefinitions.map((d) => d.fieldName));
              const items: Array<{ label: string; value: string }> = [];
              for (const def of visibleDefs) {
                const v = c.customFields?.[def.fieldName] ?? c.customFields?.[def.displayLabel];
                if (v != null && String(v).trim() !== '') {
                  items.push({ label: def.displayLabel, value: String(v) });
                }
              }
              if (c.customFields) {
                for (const [k, v] of Object.entries(c.customFields)) {
                  if (!defKeySet.has(k) && v != null && String(v).trim() !== '') {
                    items.push({ label: k, value: String(v) });
                  }
                }
              }
              if (items.length === 0) return null;
              return (
                <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Tag className="h-4 w-4 text-brand-600" /> Custom Fields
                    </h2>
                    {hasPerm('hiring.candidates.edit') && (
                      <button
                        type="button"
                        onClick={openEditModal}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" /> Edit Custom Fields
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {items.map((item) => (
                      <div key={item.label} className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
                        <div className="text-xs text-slate-500">{item.label}</div>
                        <div className="font-medium text-slate-900 mt-0.5 break-words">{item.value}</div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}

            {/* C. Professional Information */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-brand-600" /> Professional Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Current Designation</div>
                  <div className="font-medium text-slate-900">{c.currentDesignation || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Current Company</div>
                  <div className="font-medium text-slate-900">{c.currentCompany || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Work Experience</div>
                  <div className="font-medium text-slate-900">
                    {c.totalExperienceYears != null ? `${c.totalExperienceYears} years` : '—'}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Technical Skills
                </div>
                {detail.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {detail.skills.map((s) => (
                      <span
                        key={s.id}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                          s.primary
                            ? 'bg-brand-50 text-brand-700 border-brand-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {s.skillName}
                        {s.yearsOfExperience != null ? ` (${s.yearsOfExperience}y)` : ''}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-700">{c.skillsSummary || 'No skills recorded.'}</p>
                )}
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5" /> Educational Qualifications
                </div>
                {detail.educations.length > 0 ? (
                  <div className="space-y-2">
                    {detail.educations.map((ed) => (
                      <div key={ed.id} className="rounded-xl border border-slate-200 p-3 text-sm">
                        <div className="font-semibold text-slate-900">
                          {ed.degree}
                          {ed.specialization ? ` — ${ed.specialization}` : ''}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ed.institution || 'Institution not specified'}
                          {ed.graduationYear ? ` · ${ed.graduationYear}` : ''}
                          {ed.grade ? ` · Grade: ${ed.grade}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-700">{c.highestEducation || 'No education recorded.'}</p>
                )}
              </div>

              {detail.experiences.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> Work Experience History
                  </div>
                  <div className="space-y-2.5">
                    {detail.experiences.map((exp) => (
                      <div key={exp.id} className="rounded-xl border border-slate-200 p-3.5">
                        <div className="font-semibold text-sm text-slate-900">
                          {exp.designation} — {exp.companyName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {exp.startDate || '—'} to {exp.current ? 'Present' : exp.endDate || '—'}
                        </div>
                        {exp.description && <p className="text-xs text-slate-600 mt-1.5">{exp.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1.5">
                    <FolderGit2 className="h-3.5 w-3.5" /> Assigned Projects ({detail.projects?.length || 0})
                  </div>
                  {hasPerm('hiring.candidates.edit') && (
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="text-[11px] font-semibold text-brand-600 hover:text-brand-700"
                    >
                      Manage Projects
                    </button>
                  )}
                </div>
                {detail.projects && detail.projects.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {detail.projects.map((proj, idx) => (
                      <div key={proj.id || idx} className="rounded-xl border border-slate-200 p-3.5 space-y-1.5 bg-slate-50/50">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-sm text-slate-900">{proj.title}</div>
                          {proj.duration && (
                            <span className="shrink-0 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                              {proj.duration}
                            </span>
                          )}
                        </div>
                        {proj.role && (
                          <div className="text-xs text-slate-700">
                            <span className="text-slate-500">Role:</span> <span className="font-medium">{proj.role}</span>
                          </div>
                        )}
                        {proj.techStack && (
                          <div className="text-xs text-slate-700">
                            <span className="text-slate-500">Tech Stack:</span> <span className="font-medium">{proj.techStack}</span>
                          </div>
                        )}
                        {proj.projectUrl && (
                          <div className="text-xs">
                            <a
                              href={proj.projectUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-brand-600 hover:underline break-all"
                            >
                              {proj.projectUrl} <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          </div>
                        )}
                        {proj.description && (
                          <p className="text-xs text-slate-600 pt-1 whitespace-pre-line leading-relaxed">{proj.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">No projects assigned or recorded for this candidate.</p>
                )}
              </div>
            </section>

            {/* D. Resume & Documents */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-brand-600" /> Resume & Documents
                </h2>
                {hasPerm('hiring.candidates.edit') && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold cursor-pointer hover:bg-brand-100">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingDoc ? 'Uploading...' : 'Upload Document (PDF, JPG, PNG, DOC)'}
                    <input
                      type="file"
                      accept={DOC_ACCEPT}
                      disabled={uploadingDoc}
                      onChange={(e) => void handleUploadDocument(e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {c.resumeUrl && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800">External Resume Link</div>
                    <div className="text-indigo-700 truncate max-w-md">{c.resumeUrl}</div>
                  </div>
                  <a
                    href={c.resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Open Resume Link
                  </a>
                </div>
              )}

              {detail.resumes.length === 0 ? (
                !c.resumeUrl && <p className="text-sm text-slate-500 italic">No resume or documents uploaded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {detail.resumes.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 truncate">{r.fileName}</span>
                          {r.primary && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatFileSize(r.fileSizeBytes)}
                          {r.uploadedAt ? ` · Uploaded ${new Date(r.uploadedAt).toLocaleString()}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={loadingPreview}
                          onClick={() => void handlePreviewResume(r.id, r.fileName, r.contentType)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-brand-200 bg-white text-brand-700 text-xs font-semibold hover:bg-brand-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadResume(r.id, r.fileName)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* E. Job Applications */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-brand-600" /> Job Applications ({detail.applications.length})
                </h2>
                {jobs.length > 0 && hasPerm('hiring.candidates.edit') && (
                  <div className="flex items-center gap-2">
                    <select
                      value={associateJobId}
                      onChange={(e) => setAssociateJobId(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    >
                      <option value="">Associate with job...</option>
                      {jobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} ({j.status})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!associateJobId}
                      onClick={() => void handleAssociateJob()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Associate
                    </button>
                  </div>
                )}
              </div>

              {detail.applications.length === 0 ? (
                <p className="text-sm text-slate-500 italic">No job applications yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {detail.applications.map((app) => (
                    <div
                      key={app.applicationId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-brand-300 transition"
                    >
                      <div>
                        <div className="font-semibold text-sm text-slate-900">{app.jobTitle}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Applied {new Date(app.appliedAt).toLocaleDateString()} · Stage:{' '}
                          <span className="font-semibold text-slate-700">{app.stage}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/hr/applications/${app.applicationId}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open Application
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: F. Recruitment Activity / Timeline + Notes & Tags */}
          <div className="space-y-6">
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="h-4 w-4 text-brand-600" /> Recruitment Activity
              </h2>
              {detail.activityLogs.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No activity recorded yet.</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {detail.activityLogs.map((act) => (
                    <div key={act.id} className="border-l-2 border-brand-200 pl-3 py-0.5 space-y-0.5">
                      <div className="text-xs font-semibold text-slate-800">{act.action}</div>
                      <div className="text-xs text-slate-600">{act.details}</div>
                      <div className="text-[11px] text-slate-400">
                        {act.actorEmail || 'System'} · {new Date(act.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-brand-600" /> HR Notes & Tags
              </h2>
              <form onSubmit={(e) => void handleAddTag(e)} className="flex gap-2">
                <input
                  value={tagText}
                  onChange={(e) => setTagText(e.target.value)}
                  placeholder="Add tag (e.g. Strong Java)"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                >
                  Add Tag
                </button>
              </form>
              <form onSubmit={(e) => void handleAddNote(e)} className="space-y-2">
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  rows={2}
                  placeholder="Add an internal evaluation note..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                >
                  <Send className="h-3 w-3" /> Save Note
                </button>
              </form>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {detail.notes.map((n) => (
                  <div key={n.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                    <div className="text-slate-800">{n.noteText}</div>
                    <div className="text-[11px] text-slate-400">
                      {n.createdByName || 'HR'} · {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Document Preview Modal (PDF + Image) */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closePreview}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900 truncate">{previewName}</div>
              <button
                type="button"
                onClick={closePreview}
                className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
            <div className="flex-1 bg-slate-100 overflow-hidden">
              {isPdfPreview ? (
                <iframe src={previewUrl} title={previewName} className="w-full h-full border-0 bg-white" />
              ) : isImagePreview ? (
                <div className="h-full w-full flex items-center justify-center p-6 overflow-auto">
                  <img src={previewUrl} alt={previewName} className="max-h-full max-w-full object-contain rounded-lg" />
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3 bg-white">
                  <FileText className="h-10 w-10 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-900">Inline preview unavailable for this file type</p>
                  <p className="text-xs text-slate-500">Use Download to view {previewName} locally.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Edit Candidate Profile</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-700"
              >
                Close
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    placeholder="Full Name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    placeholder="Email"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    placeholder="+91 9876543210"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current Designation</label>
                  <input
                    value={editForm.currentDesignation}
                    onChange={(e) => setEditForm({ ...editForm, currentDesignation: e.target.value })}
                    placeholder="e.g. Data Engineer"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current Company</label>
                  <input
                    value={editForm.currentCompany}
                    onChange={(e) => setEditForm({ ...editForm, currentCompany: e.target.value })}
                    placeholder="e.g. TCS"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Highest Qualification</label>
                  <input
                    value={editForm.highestEducation}
                    onChange={(e) => setEditForm({ ...editForm, highestEducation: e.target.value })}
                    placeholder="e.g. B.Tech / MCA"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current Location</label>
                  <input
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    placeholder="City, State"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Native Location</label>
                  <input
                    value={editForm.nativeLocation}
                    onChange={(e) => setEditForm({ ...editForm, nativeLocation: e.target.value })}
                    placeholder="City, State"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Experience (Years)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editForm.totalExperienceYears}
                    onChange={(e) => setEditForm({ ...editForm, totalExperienceYears: e.target.value })}
                    placeholder="e.g. 4"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Relevant Experience (Years)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editForm.relevantExperienceYears}
                    onChange={(e) => setEditForm({ ...editForm, relevantExperienceYears: e.target.value })}
                    placeholder="e.g. 3"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Current CTC</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editForm.currentCtc}
                    onChange={(e) => setEditForm({ ...editForm, currentCtc: e.target.value })}
                    placeholder="Current CTC"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expected CTC</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editForm.expectedCtc}
                    onChange={(e) => setEditForm({ ...editForm, expectedCtc: e.target.value })}
                    placeholder="Expected CTC"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notice Period</label>
                  <input
                    value={editForm.noticePeriod}
                    onChange={(e) => setEditForm({ ...editForm, noticePeriod: e.target.value })}
                    placeholder="e.g. Immediate, 15 Days, 30 Days"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Source *</label>
                  <CandidateSourceSelect
                    value={editForm.source}
                    onChange={(nextSource) => setEditForm({ ...editForm, source: nextSource })}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date of Application</label>
                  <input
                    type="date"
                    value={editForm.applicationDate}
                    onChange={(e) => setEditForm({ ...editForm, applicationDate: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Candidate Status</label>
                  <input
                    value={editForm.recruitmentStatus}
                    onChange={(e) => setEditForm({ ...editForm, recruitmentStatus: e.target.value })}
                    placeholder="e.g. New, Screening, Shortlisted, Interview Scheduled"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">LinkedIn URL</label>
                  <input
                    value={editForm.linkedinUrl}
                    onChange={(e) => setEditForm({ ...editForm, linkedinUrl: e.target.value })}
                    placeholder="https://linkedin.com/in/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Portfolio / GitHub URL</label>
                  <input
                    value={editForm.portfolioUrl}
                    onChange={(e) => setEditForm({ ...editForm, portfolioUrl: e.target.value })}
                    placeholder="https://github.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              {/* Resume Upload & Link */}
              <div className="border rounded-xl p-3.5 space-y-3 bg-slate-50/70">
                <div className="font-semibold text-slate-800">Resume Upload &amp; Resume Link</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block font-medium text-slate-600">
                      Upload / Replace Resume (PDF, DOC, DOCX · Max 10 MB)
                    </label>
                    {primaryResume && !editResumeFile && (
                      <div className="text-[11px] text-slate-500">
                        Current file: <span className="font-medium text-slate-700">{primaryResume.fileName}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer font-medium text-slate-700">
                        <Upload className="h-3.5 w-3.5" />
                        {editResumeFile ? 'Replace File' : primaryResume ? 'Upload New Resume' : 'Choose Resume File'}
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
                              setToast({ type: 'error', text: 'Unsupported resume format. Please upload PDF, DOC, or DOCX.' });
                              return;
                            }
                            if (file.size > 10 * 1024 * 1024) {
                              setToast({ type: 'error', text: 'Resume file size must be 10 MB or smaller.' });
                              return;
                            }
                            setEditResumeFile(file);
                          }}
                        />
                      </label>
                      {editResumeFile && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <span className="truncate max-w-[150px]">{editResumeFile.name}</span>
                          <button
                            type="button"
                            onClick={() => setEditResumeFile(null)}
                            className="text-rose-600 hover:text-rose-800 font-bold"
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Resume Link (Google Drive, OneDrive, etc.)</label>
                    <input
                      type="url"
                      value={editForm.resumeUrl}
                      onChange={(e) => setEditForm({ ...editForm, resumeUrl: e.target.value })}
                      placeholder="https://drive.google.com/..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Skills (comma-separated)</label>
                <input
                  value={editForm.skillsSummary}
                  onChange={(e) => setEditForm({ ...editForm, skillsSummary: e.target.value })}
                  placeholder="Java, Spring Boot, React, SQL"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Professional Summary</label>
                <textarea
                  rows={3}
                  value={editForm.summary}
                  onChange={(e) => setEditForm({ ...editForm, summary: e.target.value })}
                  placeholder="Professional Summary"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">HR Screening Remark</label>
                <textarea
                  rows={2}
                  value={editForm.screeningRemarks}
                  onChange={(e) => setEditForm({ ...editForm, screeningRemarks: e.target.value })}
                  placeholder="HR Screening Remark"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              {/* Projects Editor */}
              <div className="border rounded-xl p-3.5 space-y-2.5 bg-slate-50/70">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Assigned Projects ({editProjects.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditProjects([
                        ...editProjects,
                        { title: '', role: '', techStack: '', duration: '', projectUrl: '', description: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Project
                  </button>
                </div>
                {editProjects.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No projects added yet. Click &ldquo;Add Project&rdquo; to assign projects.</p>
                ) : (
                  <div className="space-y-3">
                    {editProjects.map((proj, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            value={proj.title}
                            onChange={(e) => {
                              const next = [...editProjects];
                              next[idx] = { ...next[idx], title: e.target.value };
                              setEditProjects(next);
                            }}
                            placeholder="Project Title *"
                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                          />
                          <button
                            type="button"
                            onClick={() => setEditProjects(editProjects.filter((_, i) => i !== idx))}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Remove project"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            value={proj.role || ''}
                            onChange={(e) => {
                              const next = [...editProjects];
                              next[idx] = { ...next[idx], role: e.target.value };
                              setEditProjects(next);
                            }}
                            placeholder="Role (e.g. Lead Dev)"
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                          />
                          <input
                            value={proj.techStack || ''}
                            onChange={(e) => {
                              const next = [...editProjects];
                              next[idx] = { ...next[idx], techStack: e.target.value };
                              setEditProjects(next);
                            }}
                            placeholder="Tech Stack"
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                          />
                          <input
                            value={proj.duration || ''}
                            onChange={(e) => {
                              const next = [...editProjects];
                              next[idx] = { ...next[idx], duration: e.target.value };
                              setEditProjects(next);
                            }}
                            placeholder="Duration (e.g. 6 months)"
                            className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                          />
                        </div>
                        <input
                          value={proj.projectUrl || ''}
                          onChange={(e) => {
                            const next = [...editProjects];
                            next[idx] = { ...next[idx], projectUrl: e.target.value };
                            setEditProjects(next);
                          }}
                          placeholder="Project / Repository URL"
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                        />
                        <textarea
                          rows={2}
                          value={proj.description || ''}
                          onChange={(e) => {
                            const next = [...editProjects];
                            next[idx] = { ...next[idx], description: e.target.value };
                            setEditProjects(next);
                          }}
                          placeholder="Assignment details & project description"
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Configured & Custom Fields Editor */}
              {fieldDefinitions.length > 0 && (
                <div className="border rounded-xl p-3.5 space-y-3 bg-indigo-50/40">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Columns3 className="h-3.5 w-3.5 text-brand-600" /> Configured Custom Fields
                  </div>
                  <DynamicCustomFieldsInputs
                    definitions={fieldDefinitions}
                    values={editDefinedFieldValues}
                    onChange={setEditDefinedFieldValues}
                  />
                </div>
              )}

              <div className="border rounded-xl p-3.5 space-y-2.5 bg-slate-50/70">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-800">Additional Custom Fields ({editCustomFields.length})</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Examples: Courses, Certifications, Visa Availability, Languages Known, Hobbies, Notice Period.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditCustomFields([...editCustomFields, { key: '', value: '' }])}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Custom Field
                  </button>
                </div>
                {editCustomFields.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No custom fields added yet.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 px-0.5">
                      <span className="w-1/3">Custom Field Name</span>
                      <span className="flex-1">Field Information of Candidate</span>
                      <span className="w-7" />
                    </div>
                    {editCustomFields.map((cf, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          value={cf.key}
                          onChange={(e) => {
                            const next = [...editCustomFields];
                            next[idx] = { ...next[idx], key: e.target.value };
                            setEditCustomFields(next);
                          }}
                          placeholder="e.g. Courses, Certifications, Visa Availability"
                          className="w-1/3 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <input
                          value={cf.value}
                          onChange={(e) => {
                            const next = [...editCustomFields];
                            next[idx] = { ...next[idx], value: e.target.value };
                            setEditCustomFields(next);
                          }}
                          placeholder="Enter the relevant information of candidate"
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() => setEditCustomFields(editCustomFields.filter((_, i) => i !== idx))}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          title="Remove custom field"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Delete Confirmation Dialog */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Delete Candidate?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure you want to delete this candidate? This action will remove the candidate from the active candidate records.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingCandidate}
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingCandidate}
                onClick={() => void handleDeleteCandidate()}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {deletingCandidate ? 'Deleting...' : 'Delete Candidate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </HrWorkspaceShell>
  );
};
