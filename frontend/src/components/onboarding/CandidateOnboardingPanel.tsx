import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileSignature,
  FileText,
  GraduationCap,
  History,
  Landmark,
  Laptop,
  ListChecks,
  Lock,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  BankChangeRequest,
  BankVerificationHistoryItem,
  OnboardingFormFieldResponse,
  OnboardingStageConfig,
  SelfServiceOnboarding,
} from '../../types/platform';
import { formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';
import { isProfileSection } from '../employee/EmployeeProfilePanel';
import type { OrientationSession, TrainingAssignment } from '../../types/platform';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const CandidateOnboardingPanel: React.FC<Props> = ({ onNotify, onNavigateTab }) => {
  const [items, setItems] = useState<SelfServiceOnboarding[]>([]);
  const [stages, setStages] = useState<OnboardingStageConfig[]>([]);
  const [formResponses, setFormResponses] = useState<OnboardingFormFieldResponse[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [activeStageId, setActiveStageId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [savingForm, setSavingForm] = useState(false);

  // Bank Details & Verification state
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscOrRoutingCode: '',
    branchName: '',
    panNumber: '',
    pfUanNumber: '',
    taxRegime: 'NEW',
  });
  const [savingBank, setSavingBank] = useState(false);
  const [showChangeRequestModal, setShowChangeRequestModal] = useState(false);
  const [changeReason, setChangeReason] = useState('');
  const [bankChangeRequests, setBankChangeRequests] = useState<BankChangeRequest[]>([]);
  const [bankHistory, setBankHistory] = useState<BankVerificationHistoryItem[]>([]);
  const [selectedOrientation, setSelectedOrientation] = useState<OrientationSession | null>(null);
  const [selectedTraining, setSelectedTraining] = useState<TrainingAssignment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, stageList] = await Promise.all([
        platformApi.getMyOnboardings(),
        platformApi.listOnboardingStages(true).catch(() => []),
      ]);
      setItems(res);
      setStages(stageList);
      if (res[0]) {
        const [responses, bHist] = await Promise.all([
          platformApi.getOnboardingFormResponses(res[0].record.id).catch(() => []),
          platformApi.getMyBankHistory(res[0].record.id).catch(() => ({ changeRequests: [], verificationHistory: [] })),
        ]);
        setFormResponses(responses);
        setBankChangeRequests(bHist.changeRequests || []);
        setBankHistory(bHist.verificationHistory || []);
        const valMap: Record<string, string> = {};
        responses.forEach((r) => {
          valMap[r.fieldKey] = r.value || '';
        });
        setFormValues(valMap);

        const pay = res[0].payroll;
        if (pay) {
          setBankForm({
            bankName: pay.bankName || '',
            accountHolderName: pay.accountHolderName || res[0].record.candidateName || '',
            accountNumber: '',
            confirmAccountNumber: '',
            ifscOrRoutingCode: pay.ifscOrRoutingCode || '',
            branchName: pay.branchName || '',
            panNumber: pay.panNumber || '',
            pfUanNumber: pay.pfUanNumber || '',
            taxRegime: pay.taxRegime || 'NEW',
          });
        }

        if (!activeStageId && stageList.length > 0) {
          const firstIncomplete = stageList.find((st) =>
            res[0].tasks.some(
              (t) => t.status !== 'COMPLETED' && (t.stageId === st.id || t.stageCode === st.code)
            )
          );
          setActiveStageId((firstIncomplete || stageList[0]).id);
        }
      }
    } catch {
      onNotify('error', 'Failed to load your onboarding portal');
    } finally {
      setLoading(false);
    }
  }, [activeStageId, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = items[0];
  const rec = current?.record;

  const activeStage = useMemo(
    () => stages.find((s) => s.id === activeStageId) || stages[0] || null,
    [stages, activeStageId]
  );

  const stageTasks = useMemo(() => {
    if (!current) return [];
    if (!activeStage) return current.tasks;
    return current.tasks.filter(
      (t) =>
        t.stageId === activeStage.id ||
        t.stageCode === activeStage.code ||
        (!t.stageId && !t.stageCode && activeStage.sortOrder === 1)
    );
  }, [current, activeStage]);

  const stageDocs = useMemo(() => {
    if (!current) return [];
    if (!activeStage) return current.documents;
    return current.documents.filter(
      (d) =>
        d.stageId === activeStage.id ||
        d.stageCode === activeStage.code ||
        (!d.stageId && !d.stageCode && activeStage.sortOrder === 1)
    );
  }, [current, activeStage]);

  const stageFormSections = useMemo(() => {
    const filtered = (activeStage
      ? formResponses.filter(
          (f) =>
            f.stageId === activeStage.id ||
            f.stageCode === activeStage.code ||
            (!f.stageId && !f.stageCode && activeStage.sortOrder === 1)
        )
      : formResponses
    ).filter((f) => !isProfileSection(f.sectionName));
    const seenKeys = new Set<string>();
    const grouped = new Map<string, OnboardingFormFieldResponse[]>();
    filtered.forEach((f) => {
      const k = f.fieldKey.trim().toLowerCase();
      if (seenKeys.has(k)) return;
      seenKeys.add(k);
      const list = grouped.get(f.sectionName) || [];
      list.push(f);
      grouped.set(f.sectionName, list);
    });
    return Array.from(grouped.entries());
  }, [formResponses, activeStage]);

  const formCompletion = useMemo(() => {
    const allStageFields = stageFormSections.flatMap(([, fields]) => fields);
    if (allStageFields.length === 0) return { filled: 0, total: 0, pct: 0 };
    const filled = allStageFields.filter((f) => (formValues[f.fieldKey] || '').trim().length > 0).length;
    return { filled, total: allStageFields.length, pct: Math.round((filled / allStageFields.length) * 100) };
  }, [stageFormSections, formValues]);

  if (loading) {
    return (
      <div className="w-full space-y-4">
        <div className="h-36 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!current || !rec) {
    return (
      <div className="w-full bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
        <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <UserCheck className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Active Onboarding Workspace</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          You do not have an active onboarding record assigned yet. Once HR initiates your onboarding, your stages, documents, and forms will appear here.
        </p>
      </div>
    );
  }

  const completedTasksCount = current.tasks.filter((t) => t.status === 'COMPLETED').length;
  const pendingTasksCount = current.tasks.length - completedTasksCount;
  const uploadedDocsCount = current.documents.filter((d) => d.hasFile || d.status === 'APPROVED').length;

  const handleTaskAction = async (taskId: string, status: 'IN_PROGRESS' | 'COMPLETED') => {
    try {
      await platformApi.updateMyOnboardingTaskStatus(taskId, status);
      onNotify('success', status === 'COMPLETED' ? 'Task completed!' : 'Task started');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Unable to update task');
    }
  };

  const handleUploadDoc = async (docId: string, file: File) => {
    try {
      await platformApi.uploadMyOnboardingDocument(rec.id, file, { documentId: docId });
      onNotify('success', 'Document uploaded for HR verification');
      await load();
    } catch {
      onNotify('error', 'Failed to upload document');
    }
  };

  const handleSaveForms = async (e: React.FormEvent, isDraft = false) => {
    e.preventDefault();
    if (!isDraft) {
      const nextErrors: Record<string, string> = {};
      const isSameAddrChecked = formValues['same_as_current_address'] === 'true';
      stageFormSections
        .flatMap(([, fields]) => fields)
        .forEach((f) => {
          const isPermAddrDisabled = f.fieldKey === 'permanent_address' && isSameAddrChecked;
          const val = (isPermAddrDisabled ? formValues['current_address'] || '' : formValues[f.fieldKey] || '').trim();
          if (f.mandatory && !val) {
            nextErrors[f.fieldKey] = `${f.fieldLabel} is required`;
          }
        });
      setFormErrors(nextErrors);
      const firstErrorKey = Object.keys(nextErrors)[0];
      if (firstErrorKey) {
        onNotify('error', nextErrors[firstErrorKey]);
        const el = document.getElementById(`onboarding-field-${firstErrorKey}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
        return;
      }
    } else {
      setFormErrors({});
    }

    setSavingForm(true);
    try {
      const payload = Object.entries(formValues).map(([fieldKey, value]) => ({ fieldKey, value }));
      await platformApi.saveOnboardingFormResponses(rec.id, payload);
      onNotify('success', isDraft ? 'Draft saved successfully' : 'Information submitted successfully');
      await load();
    } catch {
      onNotify('error', 'Failed to save form responses');
    } finally {
      setSavingForm(false);
    }
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankForm.bankName.trim() || !bankForm.accountHolderName.trim() || !bankForm.ifscOrRoutingCode.trim()) {
      onNotify('error', 'Bank Name, Account Holder Name, and IFSC Code are required');
      return;
    }
    if (!bankForm.accountNumber.trim()) {
      onNotify('error', 'Please enter your Account Number');
      return;
    }
    if (bankForm.accountNumber.trim() !== bankForm.confirmAccountNumber.trim()) {
      onNotify('error', 'Account Number and Confirm Account Number do not match');
      return;
    }
    setSavingBank(true);
    try {
      await platformApi.updateMyPayroll(rec.id, {
        bankName: bankForm.bankName.trim(),
        accountHolderName: bankForm.accountHolderName.trim(),
        accountNumber: bankForm.accountNumber.trim(),
        confirmAccountNumber: bankForm.confirmAccountNumber.trim(),
        ifscOrRoutingCode: bankForm.ifscOrRoutingCode.trim().toUpperCase(),
        branchName: bankForm.branchName.trim(),
        panNumber: bankForm.panNumber.trim().toUpperCase(),
        pfUanNumber: bankForm.pfUanNumber.trim(),
        taxRegime: bankForm.taxRegime,
      });
      onNotify('success', 'Bank details submitted for HR verification');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to submit bank details');
    } finally {
      setSavingBank(false);
    }
  };

  const handleSubmitBankChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeReason.trim()) {
      onNotify('error', 'Please enter a reason for modifying your bank details');
      return;
    }
    try {
      await platformApi.requestBankChange(rec.id, changeReason.trim());
      setShowChangeRequestModal(false);
      setChangeReason('');
      onNotify('success', 'Bank change request sent to HR for approval');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to submit bank change request');
    }
  };

  const handleSignAgreement = async (sigId: string) => {
    try {
      await platformApi.signMyAgreement(sigId, 'Authenticated employee acceptance');
      onNotify('success', 'Agreement signed successfully');
      await load();
    } catch {
      onNotify('error', 'Failed to sign agreement');
    }
  };

  const setFieldValue = (fieldKey: string, value: string) => {
    setFormValues((p) => {
      const next = { ...p, [fieldKey]: value };
      if (fieldKey === 'current_address' && p['same_as_current_address'] === 'true') {
        next['permanent_address'] = value;
      }
      return next;
    });
    if (formErrors[fieldKey]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[fieldKey];
        return next;
      });
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Full-Width SaaS Hero Header & Progress Overview */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 sm:p-8 shadow-sm border border-slate-800">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Employee Onboarding Workspace
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome, {rec.candidateName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-4 w-4 text-indigo-300" />
                {rec.positionTitle}
              </span>
              <span className="text-slate-500">•</span>
              <span>{rec.departmentName || 'Department Pending'}</span>
              <span className="text-slate-500">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-indigo-300" />
                Joining Date: <strong className="text-white">{rec.startDate}</strong>
              </span>
              {rec.employeeId && (
                <>
                  <span className="text-slate-500">•</span>
                  <span className="font-mono text-xs bg-white/10 px-2 py-0.5 rounded-md text-indigo-100">
                    ID: {rec.employeeId}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            <div className="rounded-xl bg-white/10 backdrop-blur border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-300 font-medium">Progress</div>
              <div className="text-2xl font-bold text-white mt-0.5">{rec.progressPercent}%</div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-300 font-medium">Tasks Done</div>
              <div className="text-2xl font-bold text-emerald-300 mt-0.5">
                {completedTasksCount}
                <span className="text-xs font-normal text-slate-300">/{current.tasks.length}</span>
              </div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-300 font-medium">Documents</div>
              <div className="text-2xl font-bold text-sky-300 mt-0.5">
                {uploadedDocsCount}
                <span className="text-xs font-normal text-slate-300">/{current.documents.length}</span>
              </div>
            </div>
            <div className="rounded-xl bg-white/10 backdrop-blur border border-white/10 px-4 py-3 flex flex-col justify-between">
              <div className="text-[11px] text-slate-300 font-medium">Readiness</div>
              <div className={`text-xs font-bold mt-1 inline-flex items-center gap-1 ${rec.readyToStart ? 'text-emerald-300' : 'text-amber-300'}`}>
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {rec.readyToStart ? 'Ready to Start' : `${pendingTasksCount} Pending`}
              </div>
            </div>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-6 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span>Overall Onboarding Completion</span>
            <span className="font-semibold text-white">{rec.progressPercent}% Complete</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-400 to-emerald-400 rounded-full transition-all duration-500"
              style={{ width: `${rec.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3-Stage Visual Stepper (Pre-Joining / Joining & Setup / Post-Joining) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stages.map((st, idx) => {
          const stTasks = current.tasks.filter((t) => t.stageId === st.id || t.stageCode === st.code);
          const stDocs = current.documents.filter((d) => d.stageId === st.id || d.stageCode === st.code);
          const doneTasks = stTasks.filter((t) => t.status === 'COMPLETED').length;
          const doneDocs = stDocs.filter((d) => d.status === 'APPROVED' || d.hasFile).length;
          const isCompleted =
            (stTasks.length > 0 || stDocs.length > 0) &&
            stTasks.every((t) => t.status === 'COMPLETED') &&
            stDocs.every((d) => d.status === 'APPROVED' || d.status === 'UPLOADED');
          const isActive = activeStage?.id === st.id;
          const statusLabel = isCompleted ? 'Completed' : isActive ? 'Active Stage' : 'Pending';

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStageId(st.id)}
              className={`group relative text-left rounded-2xl p-5 border-2 transition-all ${
                isActive
                  ? 'bg-white border-indigo-600 shadow-md ring-4 ring-indigo-50'
                  : isCompleted
                    ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isActive
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : idx + 1}
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Stage {idx + 1}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{st.name}</h3>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    isCompleted
                      ? 'bg-emerald-100 text-emerald-800'
                      : isActive
                        ? 'bg-indigo-100 text-indigo-800'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {statusLabel}
                </span>
              </div>

              {st.description && (
                <p className="text-xs text-slate-500 mt-2.5 line-clamp-2">{st.description}</p>
              )}

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                <span>
                  Tasks: <strong>{doneTasks}/{stTasks.length}</strong>
                </span>
                <span>
                  Documents: <strong>{doneDocs}/{stDocs.length}</strong>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Content Workspace */}
      <div className="space-y-6">
        {/* Tasks + Requested Documents Side-by-Side on Wide Screens */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Tasks Card */}
          <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <ListChecks className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Stage Tasks ({stageTasks.length})
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {activeStage ? activeStage.name : 'All assigned onboarding tasks'}
                  </p>
                </div>
              </div>
            </div>
            {stageTasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No employee tasks assigned in this stage.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {stageTasks.map((task) => (
                  <div key={task.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 text-sm">{task.title}</div>
                      {task.description && <p className="text-xs text-slate-600">{task.description}</p>}
                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500">
                        {task.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Due: {task.dueDate}
                          </span>
                        )}
                        {task.approvalRequired && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                            Requires HR/Manager approval
                          </span>
                        )}
                        {task.blockedByPrerequisite && (
                          <span className="text-rose-600 font-medium">
                            Complete &ldquo;{task.dependsOnTaskTitle || 'prerequisite'}&rdquo; first
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(task.status)}`}>
                        {formatStatusLabel(task.status)}
                      </span>
                      {task.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          disabled={Boolean(task.blockedByPrerequisite)}
                          onClick={() => void handleTaskAction(task.id, 'COMPLETED')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Requested Documents Card */}
          <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Requested Documents ({stageDocs.length})
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Upload clear PDF, JPG, PNG, or DOC files for HR verification
                  </p>
                </div>
              </div>
            </div>
            {stageDocs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No documents requested for this stage.
              </div>
            ) : (
              <div className="p-4 sm:p-5 grid grid-cols-1 gap-3">
                {stageDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                      doc.status === 'APPROVED'
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : doc.status === 'REJECTED' || doc.status === 'REUPLOAD_REQUESTED'
                          ? 'border-rose-200 bg-rose-50/30'
                          : 'border-slate-200 bg-slate-50/40'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900 text-sm">{doc.documentName}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[10px] font-semibold uppercase">
                          {formatStatusLabel(doc.category)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {doc.hasFile ? (
                          <span className="text-slate-700 font-medium truncate">{doc.fileName || 'Uploaded'}</span>
                        ) : (
                          <span>Awaiting upload</span>
                        )}
                      </div>
                      {doc.rejectionReason && (
                        <div className="mt-1 inline-flex items-center gap-1 text-xs text-rose-600 font-medium">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Rejected: {doc.rejectionReason}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(doc.status)}`}>
                        {formatStatusLabel(doc.status)}
                      </span>
                      {doc.hasFile && (
                        <button
                          type="button"
                          onClick={() =>
                            void platformApi
                              .downloadMyOnboardingDocument(doc.id)
                              .then((b) => triggerBlobDownload(b, doc.fileName || 'document.pdf'))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                        >
                          <Download className="h-3.5 w-3.5" /> View
                        </button>
                      )}
                      {doc.status !== 'APPROVED' && (
                        <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer">
                          <Upload className="h-3.5 w-3.5" /> {doc.hasFile ? 'Re-upload' : 'Upload'}
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadDoc(doc.id, f);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Notice: Profile sections live in the dedicated Profile module */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-900">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>
              Your <strong>Personal Information</strong>, <strong>Employee Information</strong>, and <strong>Previous Employment Details</strong> are managed in your dedicated <strong>Profile</strong> module.
            </span>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('employee.profile')}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shrink-0"
            >
              Open Profile
            </button>
          )}
        </div>

        {/* Employee Information Forms (Action Buttons at the Bottom) */}
        {stageFormSections.length > 0 && (
          <form
            noValidate
            onSubmit={(e) => void handleSaveForms(e, false)}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900">Personal &amp; Employee Information</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Fill out all required fields below. You can save a draft anytime and submit at the bottom of the form.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-xs text-slate-600">
                  <strong>{formCompletion.filled} / {formCompletion.total}</strong> fields ({formCompletion.pct}%)
                </div>
                <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${formCompletion.pct}%` }} />
                </div>
              </div>
            </div>

            <div className="space-y-5">
              {stageFormSections.map(([sectionName, fields]) => (
                <div key={sectionName} className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-2.5">
                    {sectionName}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {fields.map((f) => {
                      const val = formValues[f.fieldKey] || '';
                      const isSameAddrChecked = formValues['same_as_current_address'] === 'true';
                      const isPermAddrDisabled = f.fieldKey === 'permanent_address' && isSameAddrChecked;
                      const err = formErrors[f.fieldKey];
                      const inputErrClass = err ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-300';
                      return (
                        <div key={f.fieldKey} className={f.fieldType === 'TEXTAREA' || f.fieldType === 'CHECKBOX' ? 'md:col-span-2' : ''}>
                          <label htmlFor={`onboarding-field-${f.fieldKey}`} className="block font-semibold text-slate-700 mb-1.5">
                            {f.fieldLabel}{' '}
                            {f.mandatory ? (
                              <span className="text-rose-500">*</span>
                            ) : (
                              <span className="text-slate-400 font-normal">(Optional)</span>
                            )}
                          </label>
                          {f.fieldType === 'TEXTAREA' ? (
                            <textarea
                              id={`onboarding-field-${f.fieldKey}`}
                              rows={2}
                              required={f.mandatory && !isPermAddrDisabled}
                              disabled={isPermAddrDisabled}
                              value={isPermAddrDisabled ? formValues['current_address'] || '' : val}
                              placeholder={f.placeholder || `Enter ${f.fieldLabel.toLowerCase()}`}
                              onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
                              className={`w-full rounded-lg border bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-500 ${inputErrClass}`}
                            />
                          ) : f.fieldType === 'DROPDOWN' ? (
                            <select
                              id={`onboarding-field-${f.fieldKey}`}
                              required={f.mandatory}
                              value={val}
                              onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
                              className={`w-full rounded-lg border px-3 py-2 text-xs bg-white ${inputErrClass}`}
                            >
                              <option value="">-- Select {f.fieldLabel} --</option>
                              {f.options.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          ) : f.fieldType === 'RADIO' ? (
                            <div className="flex flex-wrap gap-3 pt-1">
                              {f.options.map((o) => (
                                <label key={o} className="inline-flex items-center gap-1.5 text-xs">
                                  <input
                                    type="radio"
                                    name={f.fieldKey}
                                    value={o}
                                    checked={val === o}
                                    onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
                                  />
                                  {o}
                                </label>
                              ))}
                            </div>
                          ) : f.fieldType === 'CHECKBOX' ? (
                            <label className="inline-flex items-center gap-2 text-xs pt-1 cursor-pointer">
                              <input
                                id={`onboarding-field-${f.fieldKey}`}
                                type="checkbox"
                                checked={val === 'true'}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setFormValues((p) => {
                                    const next = { ...p, [f.fieldKey]: String(checked) };
                                    if (f.fieldKey === 'same_as_current_address' && checked) {
                                      next['permanent_address'] = p['current_address'] || '';
                                    }
                                    return next;
                                  });
                                }}
                              />
                              <span className="text-slate-700">{f.placeholder || f.fieldLabel}</span>
                            </label>
                          ) : (
                            <input
                              id={`onboarding-field-${f.fieldKey}`}
                              type={
                                f.fieldType === 'DATE'
                                  ? 'date'
                                  : f.fieldType === 'NUMBER'
                                    ? 'number'
                                    : f.fieldType === 'EMAIL'
                                      ? 'email'
                                      : f.fieldType === 'PHONE'
                                        ? 'tel'
                                        : 'text'
                              }
                              required={f.mandatory}
                              value={val}
                              placeholder={f.placeholder || `Enter ${f.fieldLabel.toLowerCase()}`}
                              onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
                              className={`w-full rounded-lg border bg-white px-3 py-2 text-xs ${inputErrClass}`}
                            />
                          )}
                          {err && <p className="mt-1 text-[11px] font-medium text-rose-600">{err}</p>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Action Bar (Clear visual separation from final form fields) */}
            <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Save Draft preserves your progress without submitting for approval.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={(e) => void handleSaveForms(e, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> Save Draft
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> {savingForm ? 'Submitting...' : 'Submit'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Section F: Secure Bank Details & Verification */}
        {(!activeStage || activeStage.sortOrder <= 2) && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Landmark className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">Bank Details &amp; Verification</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Used for salary disbursement. Once verified by HR, bank details are locked and encrypted.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {current.payroll?.status && (
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(current.payroll.status)}`}>
                    {current.payroll.status === 'SUBMITTED'
                      ? 'Pending Verification'
                      : current.payroll.status === 'AWAITING_REVERIFICATION'
                        ? 'Awaiting Re-verification'
                        : current.payroll.status === 'CORRECTION_REQUIRED'
                          ? 'Correction Required'
                          : formatStatusLabel(current.payroll.status)}
                  </span>
                )}
                {current.payroll?.changeRequestStatus === 'CHANGE_REQUESTED' && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    Change Requested
                  </span>
                )}
                {(current.payroll?.status === 'VERIFIED' || current.payroll?.status === 'APPROVED') &&
                  current.payroll?.lockedForEmployee && (
                    <button
                      type="button"
                      onClick={() => setShowChangeRequestModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                    >
                      <Lock className="h-3.5 w-3.5" /> Request Bank Details Change
                    </button>
                  )}
              </div>
            </div>

            {current.payroll?.rejectionReason && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800">
                <strong>HR Feedback:</strong> {current.payroll.rejectionReason}
              </div>
            )}

            {current.payroll?.lockedForEmployee && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700 flex items-center gap-2">
                <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                <span>
                  {current.payroll.status === 'SUBMITTED' || current.payroll.status === 'AWAITING_REVERIFICATION'
                    ? 'Your bank details are currently under HR verification and cannot be edited.'
                    : 'Your bank details are verified and locked. Click "Request Bank Details Change" if you need to update them.'}
                </span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveBankDetails(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Name *</label>
                <input
                  required
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={bankForm.bankName}
                  onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                  placeholder="e.g. HDFC Bank"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Holder Name *</label>
                <input
                  required
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={bankForm.accountHolderName}
                  onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })}
                  placeholder="Full name as per bank passbook"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Account Number * {current.payroll?.accountNumberMasked && `(Current: ${current.payroll.accountNumberMasked})`}
                </label>
                <input
                  type="password"
                  required={!current.payroll?.lockedForEmployee}
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={current.payroll?.lockedForEmployee ? (current.payroll.accountNumberMasked || '********') : bankForm.accountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                  placeholder="Enter bank account number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirm Account Number *</label>
                <input
                  type="text"
                  required={!current.payroll?.lockedForEmployee}
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={current.payroll?.lockedForEmployee ? (current.payroll.accountNumberMasked || '********') : bankForm.confirmAccountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, confirmAccountNumber: e.target.value })}
                  placeholder="Re-enter bank account number"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">IFSC Code *</label>
                <input
                  required
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={bankForm.ifscOrRoutingCode}
                  onChange={(e) => setBankForm({ ...bankForm, ifscOrRoutingCode: e.target.value.toUpperCase() })}
                  placeholder="e.g. HDFC0001234"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 uppercase disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Branch Name</label>
                <input
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={bankForm.branchName}
                  onChange={(e) => setBankForm({ ...bankForm, branchName: e.target.value })}
                  placeholder="e.g. Indiranagar Branch"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PAN Number</label>
                <input
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={bankForm.panNumber}
                  onChange={(e) => setBankForm({ ...bankForm, panNumber: e.target.value.toUpperCase() })}
                  placeholder="e.g. ABCDE1234F"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 uppercase disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PF / UAN Number (Optional)</label>
                <input
                  disabled={!!current.payroll?.lockedForEmployee}
                  value={bankForm.pfUanNumber}
                  onChange={(e) => setBankForm({ ...bankForm, pfUanNumber: e.target.value })}
                  placeholder="12-digit UAN if applicable"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                />
              </div>
              {!current.payroll?.lockedForEmployee && (
                <div className="sm:col-span-2 flex justify-end pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={savingBank}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Landmark className="h-3.5 w-3.5" /> {savingBank ? 'Submitting...' : 'Submit Bank Details for Verification'}
                  </button>
                </div>
              )}
            </form>

            {(bankChangeRequests.length > 0 || bankHistory.length > 0) && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 text-slate-500" /> Bank Verification &amp; Change Request History
                </div>
                {bankChangeRequests.map((cr) => (
                  <div key={cr.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-800">Change Request:</span> {cr.reason}
                      {cr.reviewRemarks && <div className="text-slate-500 mt-0.5">HR Remarks: {cr.reviewRemarks}</div>}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(cr.status)}`}>{cr.status}</span>
                  </div>
                ))}
                {bankHistory.slice(0, 5).map((h) => (
                  <div key={h.id} className="text-[11px] text-slate-500 flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span>
                      <strong className="text-slate-700">{h.action.replace(/_/g, ' ')}</strong>
                      {h.accountNumberMasked ? ` · ${h.bankName || ''} (${h.accountNumberMasked})` : ''}
                      {h.remarks ? ` — ${h.remarks}` : ''}
                    </span>
                    <span>{new Date(h.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {showChangeRequestModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <form onSubmit={(e) => void handleSubmitBankChangeRequest(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl">
              <h3 className="text-base font-semibold text-slate-900">Request Bank Details Change</h3>
              <p className="text-xs text-slate-500">
                Your current bank details are verified and locked. Explain why you need to update them; HR will review and unlock editing if approved.
              </p>
              <textarea
                required
                rows={3}
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="Enter reason (e.g. Changed primary salary bank account to ICICI Bank)..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="flex justify-end gap-2 text-xs">
                <button type="button" onClick={() => setShowChangeRequestModal(false)} className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Agreements, Assets, Orientation, and Trainings in a Responsive 2-Col Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {current.agreements.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 font-bold text-sm text-slate-900 flex items-center gap-2">
                <FileSignature className="h-4 w-4 text-indigo-600" /> Company Agreements &amp; Policies ({current.agreements.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.agreements.map((agr) => (
                  <div key={agr.id} className="p-4 sm:px-6 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 text-sm">{agr.agreementTitle}</div>
                      <div className="text-slate-500 mt-0.5">v{agr.agreementVersion} · {formatStatusLabel(agr.agreementType)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(agr.status)}`}>
                        {formatStatusLabel(agr.status)}
                      </span>
                      {agr.status !== 'SIGNED' ? (
                        <button
                          type="button"
                          onClick={() => void handleSignAgreement(agr.id)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                        >
                          Sign Agreement
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void platformApi
                              .downloadMyAgreement(agr.id)
                              .then((b: Blob) => triggerBlobDownload(b, `${agr.agreementTitle}_Signed.txt`))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50"
                        >
                          Receipt
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {current.assets && current.assets.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 font-bold text-sm text-slate-900 flex items-center gap-2">
                <Laptop className="h-4 w-4 text-indigo-600" /> Allocated Assets ({current.assets.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.assets.map((asset) => (
                  <div key={asset.id} className="p-4 sm:px-6 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 text-sm">
                        {formatStatusLabel(asset.assetType)} · {asset.assetName}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {asset.assetTag ? `Asset ID: ${asset.assetTag}` : ''}
                        {asset.serialNumber ? ` · S/N: ${asset.serialNumber}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(asset.status)}`}>
                        {formatStatusLabel(asset.status)}
                      </span>
                      {asset.status === 'ALLOCATED' && (
                        <button
                          type="button"
                          onClick={() =>
                            void platformApi
                              .acknowledgeMyAsset(asset.id)
                              .then(() => {
                                onNotify('success', 'Item receipt acknowledged');
                                return load();
                              })
                              .catch(() => onNotify('error', 'Unable to acknowledge item'))
                          }
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {current.orientationSessions && current.orientationSessions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 font-bold text-sm text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-indigo-600" />
                Orientation Sessions ({current.orientationSessions.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.orientationSessions.map((session) => {
                  const isUrl =
                    typeof session.meetingLink === 'string' &&
                    /^https?:\/\//i.test(session.meetingLink.trim());
                  return (
                    <div
                      key={session.id}
                      onClick={() => setSelectedOrientation(session)}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs cursor-pointer hover:bg-slate-50/80 transition"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-indigo-700 text-sm hover:underline">{session.title}</div>
                        <div className="text-slate-500">
                          {formatStatusLabel(session.sessionType)}
                          {session.scheduledAt ? ` · ${new Date(session.scheduledAt).toLocaleString()}` : ''}
                          {session.coordinatorName ? ` · Coordinator: ${session.coordinatorName}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(session.status)}`}>
                          {formatStatusLabel(session.status)}
                        </span>
                        {session.meetingLink && isUrl && (
                          <a
                            href={session.meetingLink.trim()}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                          >
                            Join Session <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {current.trainings && current.trainings.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 font-bold text-sm text-slate-900 flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-indigo-600" />
                Training Modules ({current.trainings.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.trainings.map((tr) => {
                  const isUrl =
                    typeof tr.materialUrl === 'string' &&
                    /^https?:\/\//i.test(tr.materialUrl.trim());
                  return (
                    <div
                      key={tr.id}
                      onClick={() => setSelectedTraining(tr)}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs cursor-pointer hover:bg-slate-50/80 transition"
                    >
                      <div className="space-y-1">
                        <div className="font-semibold text-indigo-700 text-sm hover:underline">{tr.title}</div>
                        <div className="text-slate-500">
                          {tr.dueDate ? `Due: ${tr.dueDate}` : 'No due date'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(tr.status)}`}>
                          {formatStatusLabel(tr.status)}
                        </span>
                        {tr.status !== 'COMPLETED' && tr.status !== 'VERIFIED' && tr.status !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void platformApi.completeMyTraining(tr.id)
                                .then(() => {
                                  onNotify('success', 'Training marked completed');
                                  void load();
                                })
                                .catch(() => onNotify('error', 'Failed to complete training'));
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                          >
                            Mark Completed
                          </button>
                        )}
                        {tr.materialUrl && isUrl && (
                          <a
                            href={tr.materialUrl.trim()}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                          >
                            Open Material <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Clickable Orientation Session Details Modal */}
        {selectedOrientation && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setSelectedOrientation(null)}>
            <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b pb-2.5">
                <h4 className="text-sm font-bold text-slate-900">{selectedOrientation.title}</h4>
                <button type="button" onClick={() => setSelectedOrientation(null)} className="text-slate-500 hover:text-slate-800">Close</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-slate-500 block">Type</span><strong>{formatStatusLabel(selectedOrientation.sessionType)}</strong></div>
                <div><span className="text-slate-500 block">Status</span><strong>{formatStatusLabel(selectedOrientation.status)}</strong></div>
                <div><span className="text-slate-500 block">Scheduled At</span><strong>{selectedOrientation.scheduledAt ? new Date(selectedOrientation.scheduledAt).toLocaleString() : '—'}</strong></div>
                <div><span className="text-slate-500 block">Coordinator</span><strong>{selectedOrientation.coordinatorName || '—'}</strong></div>
              </div>
              {selectedOrientation.meetingLink && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block mb-1">Meeting Link / Location</span>
                  {/^https?:\/\//i.test(selectedOrientation.meetingLink.trim()) ? (
                    <a
                      href={selectedOrientation.meetingLink.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 font-semibold hover:underline"
                    >
                      {selectedOrientation.meetingLink.trim()} <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <strong>{selectedOrientation.meetingLink}</strong>
                  )}
                </div>
              )}
              {selectedOrientation.feedback && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block mb-1">Feedback / Notes</span>
                  <p className="text-slate-700">{selectedOrientation.feedback}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Clickable Training Module Details Modal */}
        {selectedTraining && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setSelectedTraining(null)}>
            <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between border-b pb-2.5">
                <h4 className="text-sm font-bold text-slate-900">{selectedTraining.title}</h4>
                <button type="button" onClick={() => setSelectedTraining(null)} className="text-slate-500 hover:text-slate-800">Close</button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-slate-500 block">Status</span><strong>{formatStatusLabel(selectedTraining.status)}</strong></div>
                <div><span className="text-slate-500 block">Due Date</span><strong>{selectedTraining.dueDate || 'No due date'}</strong></div>
                {selectedTraining.completedAt && (
                  <div className="col-span-2"><span className="text-slate-500 block">Completed At</span><strong>{new Date(selectedTraining.completedAt).toLocaleString()}</strong></div>
                )}
              </div>
              {selectedTraining.materialUrl && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                  <span className="text-slate-500 block mb-1">Training Material</span>
                  {/^https?:\/\//i.test(selectedTraining.materialUrl.trim()) ? (
                    <a
                      href={selectedTraining.materialUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 font-semibold hover:underline"
                    >
                      Open Material <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <strong>{selectedTraining.materialUrl}</strong>
                  )}
                </div>
              )}
              {selectedTraining.status !== 'COMPLETED' && selectedTraining.status !== 'VERIFIED' && selectedTraining.status !== 'APPROVED' && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      void platformApi.completeMyTraining(selectedTraining.id)
                        .then((updated) => {
                          setSelectedTraining(updated);
                          onNotify('success', 'Training marked completed');
                          void load();
                        })
                        .catch(() => onNotify('error', 'Failed to complete training'));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  >
                    Mark Completed
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
