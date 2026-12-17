import React, { useCallback, useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Upload,
  Download,
  Clock,
  AlertTriangle,
  Plus,
  RotateCcw,
  UserCheck,
  History,
  FileText,
  ClipboardList,
  Laptop,
  GraduationCap,
  ListChecks,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import { CategoryAssetSelector } from '../assets/CategoryAssetSelector';
import type { AssetCategory } from '../../types/assets';
import type {
  Agreement,
  AgreementSignature,
  AssetAllocation,
  CompanyUser,
  ITProvisioning,
  OnboardingActivityLog,
  OnboardingDocument,
  OnboardingRecord,
  OnboardingStageConfig,
  OnboardingTask,
  OnboardingTaskStatus,
  OrientationSession,
  PayrollOnboarding,
  TrainingAssignment,
} from '../../types/platform';
import { formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';

interface Props {
  onboardingId: string;
  stages: OnboardingStageConfig[];
  companyUsers: CompanyUser[];
  hasPerm: (code: string) => boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const HrOnboardingDetailModal: React.FC<Props> = ({
  onboardingId,
  stages,
  companyUsers,
  hasPerm,
  onClose,
  onRefresh,
  onNotify,
}) => {
  const [record, setRecord] = useState<OnboardingRecord | null>(null);
  const [documents, setDocuments] = useState<OnboardingDocument[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [signatures, setSignatures] = useState<AgreementSignature[]>([]);
  const [itProv, setItProv] = useState<ITProvisioning | null>(null);
  const [assets, setAssets] = useState<AssetAllocation[]>([]);
  const [payroll, setPayroll] = useState<PayrollOnboarding | null>(null);
  const [sessions, setSessions] = useState<OrientationSession[]>([]);
  const [trainings, setTrainings] = useState<TrainingAssignment[]>([]);
  const [history, setHistory] = useState<OnboardingActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<
    'checklist' | 'documents' | 'tasks' | 'it_payroll' | 'manager_training' | 'history'
  >('checklist');
  const canEdit = hasPerm('onboarding.hires.edit') || hasPerm('onboarding.tasks.edit');

  // Agreements / IT / Asset / Payroll inline forms
  const [assignAgrId, setAssignAgrId] = useState('');
  const [itEmail, setItEmail] = useState('');
  const [itEmailStatus, setItEmailStatus] = useState('PENDING');
  const [itSsoId, setItSsoId] = useState('');
  const [itSsoStatus, setItSsoStatus] = useState('PENDING');
  const [itIdCardStatus, setItIdCardStatus] = useState('PENDING');
  const [newAssetCategory, setNewAssetCategory] = useState<AssetCategory | ''>('');
  const [newAssetId, setNewAssetId] = useState('');
  const [reserveNewAsset, setReserveNewAsset] = useState(false);
  const [assetSelectorKey, setAssetSelectorKey] = useState(0);
  const [payBankName, setPayBankName] = useState('');
  const [payAccHolder, setPayAccHolder] = useState('');
  const [payIfsc, setPayIfsc] = useState('');
  const [payPan, setPayPan] = useState('');
  const [payPf, setPayPf] = useState('');

  // Add Task form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskStageId, setNewTaskStageId] = useState(stages[0]?.id || '');
  const [newTaskAssignedType, setNewTaskAssignedType] = useState('EMPLOYEE');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskApproval, setNewTaskApproval] = useState(false);

  // Document rejection modal/input
  const [rejectDocId, setRejectDocId] = useState<string | null>(null);
  const [rejectRemarks, setRejectRemarks] = useState('');

  // Manager update
  const [selectedMgrId, setSelectedMgrId] = useState('');

  // Stage reopen & separate statuses
  const [reopenStageId, setReopenStageId] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [bizRecruitment, setBizRecruitment] = useState('OFFER_ACCEPTED');
  const [bizAccount, setBizAccount] = useState('PENDING_ACTIVATION');
  const [bizOnboarding, setBizOnboarding] = useState('IN_PROGRESS');
  const [bizEmployment, setBizEmployment] = useState('PRE_JOINING');
  const [bizProbation, setBizProbation] = useState('NOT_APPLICABLE');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [rec, docs, logs, agrs, sigs, itList, assetList, payList, sessList, trList] = await Promise.all([
        platformApi.getOnboarding(onboardingId),
        platformApi.listOnboardingDocuments(onboardingId).catch(() => []),
        platformApi.getOnboardingHistory(onboardingId).catch(() => []),
        hasPerm('onboarding.agreements.view') ? platformApi.listAgreements().catch(() => []) : Promise.resolve([]),
        hasPerm('onboarding.agreements.view') ? platformApi.listAgreementSignatures(onboardingId).catch(() => []) : Promise.resolve([]),
        hasPerm('onboarding.it.view') ? platformApi.listITProvisionings().catch(() => []) : Promise.resolve([]),
        hasPerm('onboarding.it.view') ? platformApi.listAssetAllocations(onboardingId).catch(() => []) : Promise.resolve([]),
        hasPerm('onboarding.payroll.view') ? platformApi.listPayrollDetails().catch(() => []) : Promise.resolve([]),
        hasPerm('onboarding.orientation.view') ? platformApi.listOrientationSessions(onboardingId).catch(() => []) : Promise.resolve([]),
        hasPerm('onboarding.orientation.view') ? platformApi.listTrainings(onboardingId).catch(() => []) : Promise.resolve([]),
      ]);
      setRecord(rec);
      setDocuments(docs);
      setHistory(logs);
      setAgreements(agrs);
      setSignatures(sigs);
      if (agrs.length > 0 && !assignAgrId) setAssignAgrId(agrs[0].id);

      const itMatch = itList.find((x) => x.onboardingId === onboardingId) || null;
      setItProv(itMatch);
      setItEmail(itMatch?.corporateEmail || rec.officialEmail || '');
      setItEmailStatus(itMatch?.emailStatus || 'PENDING');
      setItSsoId(itMatch?.ssoAccountId || '');
      setItSsoStatus(itMatch?.ssoStatus || 'PENDING');
      setItIdCardStatus(itMatch?.idCardStatus || 'PENDING');

      setAssets(assetList);

      const payMatch = payList.find((x) => x.onboardingId === onboardingId) || null;
      setPayroll(payMatch);
      setPayBankName(payMatch?.bankName || '');
      setPayAccHolder(payMatch?.accountHolderName || '');
      setPayIfsc(payMatch?.ifscOrRoutingCode || '');
      setPayPan(payMatch?.panNumber || '');
      setPayPf(payMatch?.pfUanNumber || '');

      setSessions(sessList);
      setTrainings(trList);

      setSelectedMgrId(rec.reportingManagerId || '');
      setBizRecruitment(rec.recruitmentStatus || 'OFFER_ACCEPTED');
      setBizAccount(rec.accountStatus || 'PENDING_ACTIVATION');
      setBizOnboarding(rec.status || 'IN_PROGRESS');
      setBizEmployment(rec.employmentStatus || 'PRE_JOINING');
      setBizProbation(rec.probationStatus || 'NOT_APPLICABLE');
      if (!newTaskStageId && stages.length > 0) {
        setNewTaskStageId(stages[0].id);
      }
    } catch {
      onNotify('error', 'Failed to load onboarding details');
    } finally {
      setLoading(false);
    }
  }, [onboardingId, newTaskStageId, stages, onNotify, hasPerm, assignAgrId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleTaskStatus = async (task: OnboardingTask, nextStatus: OnboardingTaskStatus) => {
    try {
      await platformApi.updateOnboardingTaskStatus(task.id, nextStatus);
      onNotify('success', `Task marked as ${nextStatus}`);
      await Promise.all([loadDetail(), onRefresh()]);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update task status');
    }
  };

  const handleApproveTask = async (taskId: string) => {
    try {
      await platformApi.approveOnboardingTask(taskId);
      onNotify('success', 'Task approved');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to approve task');
    }
  };

  const handleUpdateTaskField = async (
    taskId: string,
    payload: { dueDate?: string; assignedToUserId?: string; comments?: string }
  ) => {
    try {
      await platformApi.updateOnboardingTask(taskId, payload);
      onNotify('success', 'Task updated');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to update task');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !record) return;
    try {
      await platformApi.addOnboardingTask(record.id, {
        title: newTaskTitle.trim(),
        stageId: newTaskStageId || undefined,
        assignedToType: newTaskAssignedType,
        dueDate: newTaskDueDate || undefined,
        approvalRequired: newTaskApproval,
      } as Parameters<typeof platformApi.addOnboardingTask>[1]);
      setNewTaskTitle('');
      setNewTaskDueDate('');
      onNotify('success', 'Task added');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to add task');
    }
  };

  const handleApproveDoc = async (docId: string) => {
    try {
      await platformApi.reviewOnboardingDocument(docId, 'APPROVED', 'Verified by HR');
      onNotify('success', 'Document approved');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to approve document');
    }
  };

  const handleRejectDoc = async (docId: string) => {
    if (!rejectRemarks.trim()) {
      onNotify('error', 'Please enter a rejection reason');
      return;
    }
    try {
      await platformApi.reviewOnboardingDocument(docId, 'REJECTED', rejectRemarks.trim());
      setRejectDocId(null);
      setRejectRemarks('');
      onNotify('success', 'Document rejected with remarks');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to reject document');
    }
  };

  const handleUploadDoc = async (docId: string, file: File) => {
    if (!record) return;
    try {
      await platformApi.uploadOnboardingDocument(record.id, file, { documentId: docId });
      onNotify('success', 'Document uploaded');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to upload document');
    }
  };

  const handleUpdateManager = async () => {
    if (!record || !selectedMgrId) return;
    try {
      await platformApi.updateOnboardingHire(record.id, { reportingManagerId: selectedMgrId });
      onNotify('success', 'Reporting manager updated');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to update reporting manager');
    }
  };

  const handleReopenStage = async (stageId: string) => {
    if (!reopenReason.trim()) {
      onNotify('error', 'Reopen reason is required');
      return;
    }
    try {
      await platformApi.reopenOnboardingStage(onboardingId, stageId, reopenReason.trim());
      onNotify('success', 'Stage reopened');
      setReopenStageId(null);
      setReopenReason('');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to reopen stage');
    }
  };

  const handleSaveBusinessStatuses = async () => {
    try {
      await platformApi.updateOnboardingBusinessStatuses(onboardingId, {
        recruitmentStatus: bizRecruitment,
        accountStatus: bizAccount,
        onboardingStatus: bizOnboarding,
        employmentStatus: bizEmployment,
        probationStatus: bizProbation,
      });
      onNotify('success', 'Lifecycle statuses updated');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to update statuses');
    }
  };

  const handleAssignAgreement = async () => {
    if (!assignAgrId) return;
    try {
      await platformApi.assignAgreement(onboardingId, assignAgrId);
      onNotify('success', 'Agreement assigned to employee');
      await loadDetail();
    } catch {
      onNotify('error', 'Failed to assign agreement');
    }
  };

  const handleSaveIT = async () => {
    try {
      await platformApi.updateITProvisioning(onboardingId, {
        corporateEmail: itEmail || undefined,
        emailStatus: itEmailStatus,
        ssoAccountId: itSsoId || undefined,
        ssoStatus: itSsoStatus,
        idCardStatus: itIdCardStatus,
      });
      onNotify('success', 'IT provisioning updated');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to update IT provisioning');
    }
  };

  const handleAllocateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssetId) return;
    try {
      await platformApi.createAssetAllocation(onboardingId, {
        assetId: newAssetId,
        reserve: reserveNewAsset,
      });
      setNewAssetCategory('');
      setNewAssetId('');
      setReserveNewAsset(false);
      setAssetSelectorKey((k) => k + 1);
      onNotify('success', reserveNewAsset ? 'Asset reserved in Asset Management' : 'Asset allocated and marked Assigned');
      await Promise.all([loadDetail(), onRefresh()]);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to allocate asset');
    }
  };

  const handleSavePayroll = async () => {
    try {
      await platformApi.updatePayrollDetails(onboardingId, {
        bankName: payBankName || undefined,
        accountHolderName: payAccHolder || undefined,
        ifscOrRoutingCode: payIfsc || undefined,
        panNumber: payPan || undefined,
        pfUanNumber: payPf || undefined,
      });
      onNotify('success', 'Payroll details saved');
      await loadDetail();
    } catch {
      onNotify('error', 'Failed to save payroll details');
    }
  };

  const handleReviewPayroll = async (status: 'VERIFIED' | 'REJECTED') => {
    try {
      await platformApi.reviewPayrollDetails(onboardingId, status, status === 'REJECTED' ? 'Needs correction' : undefined);
      onNotify('success', `Payroll marked ${status}`);
      await Promise.all([loadDetail(), onRefresh()]);
    } catch {
      onNotify('error', 'Failed to review payroll');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex justify-end">
      <div className="bg-white w-full max-w-4xl h-full flex flex-col shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {record ? record.candidateName : 'Loading...'}
              </h2>
              {record?.employeeId && (
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 font-semibold">
                  {record.employeeId}
                </span>
              )}
              {record && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(record.status)}`}>
                  {record.status}
                </span>
              )}
              {record && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  record.readyToStart ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {record.readyToStart ? 'Ready to Start' : 'Not Ready to Start'}
                </span>
              )}
              {record?.templateName && (
                <span className="px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-700 font-medium">
                  {record.templateName}
                </span>
              )}
            </div>
            {record && (
              <p className="text-xs text-slate-500 mt-0.5">
                {record.positionTitle} · {record.departmentName || 'No Department'} · Joining {record.startDate} ·{' '}
                {record.officialEmail || record.candidateEmail}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading || !record ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading onboarding details...</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/40">
            {/* 1. Employee Information & 2. Progress & 6. Assigned Manager */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-brand-600" /> Employee Information
                </div>
                <div><span className="text-slate-400">Official Email:</span> {record.officialEmail || 'Pending Conversion'}</div>
                <div><span className="text-slate-400">Personal Email:</span> {record.candidateEmail}</div>
                <div><span className="text-slate-400">Activation:</span> {record.activationStatus}</div>
                <div><span className="text-slate-400">Employment Status:</span> {record.employmentStatus || 'PRE_ONBOARDING'}</div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="font-semibold text-slate-800">Onboarding Progress</div>
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-slate-900">{record.progressPercent}%</span>
                  <span className="text-slate-500">
                    {record.completedTaskCount}/{record.totalTaskCount} tasks done
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-brand-600 rounded-full" style={{ width: `${record.progressPercent}%` }} />
                </div>
                <div className="text-[11px] text-slate-500">
                  Current Stage: <span className="font-semibold text-slate-700">{record.currentStageName || 'Pre-Joining'}</span>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="font-semibold text-slate-800">Assigned Reporting Manager</div>
                <div className="flex gap-2">
                  <select
                    value={selectedMgrId}
                    onChange={(e) => setSelectedMgrId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white text-xs"
                  >
                    <option value="">-- Unassigned --</option>
                    {companyUsers.map((u) => (
                      <option key={u.userId} value={u.userId}>{u.fullName}</option>
                    ))}
                  </select>
                  {hasPerm('onboarding.hires.edit') && (
                    <button
                      type="button"
                      onClick={() => void handleUpdateManager()}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                    >
                      Save
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Section Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
              {[
                { id: 'checklist', label: 'Unified Checklist', icon: <ListChecks className="h-3.5 w-3.5" /> },
                { id: 'documents', label: `Docs & Agreements (${documents.length + signatures.length})`, icon: <FileText className="h-3.5 w-3.5" /> },
                { id: 'tasks', label: `Tasks (${record.tasks.length})`, icon: <ClipboardList className="h-3.5 w-3.5" /> },
                ...(hasPerm('onboarding.it.view') || hasPerm('onboarding.payroll.view')
                  ? [{ id: 'it_payroll', label: 'IT, Assets & Payroll', icon: <Laptop className="h-3.5 w-3.5" /> }]
                  : []),
                { id: 'manager_training', label: 'Manager & Training', icon: <GraduationCap className="h-3.5 w-3.5" /> },
                { id: 'history', label: `Activity (${history.length})`, icon: <History className="h-3.5 w-3.5" /> },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id as typeof activeSection)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeSection === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* B. Unified Onboarding Checklist */}
            {activeSection === 'checklist' && (
              <div className="space-y-4 text-xs">
                {(stages.length > 0 ? stages : [{ id: 'ALL', name: 'All Requirements', code: 'ALL', sortOrder: 1, active: true, taskCount: 0 }]).map((st) => {
                  const stageTasks = record.tasks.filter(
                    (t) => st.id === 'ALL' || t.stageId === st.id || t.stageCode === st.code
                  );
                  const stageDocs = documents.filter(
                    (d) => st.id === 'ALL' || d.stageId === st.id || d.stageCode === st.code
                  );
                  if (stageTasks.length === 0 && stageDocs.length === 0) return null;
                  return (
                    <div key={st.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-semibold text-slate-800 flex items-center justify-between">
                        <span>{st.name}</span>
                        <span className="text-[11px] text-slate-500">
                          {stageTasks.filter((t) => t.status === 'COMPLETED').length + stageDocs.filter((d) => d.status === 'APPROVED').length}/
                          {stageTasks.length + stageDocs.length} completed
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {stageDocs.map((doc) => (
                          <div key={doc.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                            <div>
                              <span className="font-medium text-slate-900">{doc.documentName}</span>
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">Document</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeClass(doc.status)}`}>{doc.status}</span>
                              {doc.hasFile && doc.status !== 'APPROVED' && hasPerm('onboarding.documents.approve') && (
                                <button type="button" onClick={() => void handleApproveDoc(doc.id)} className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold">
                                  Approve
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                        {stageTasks.map((t) => (
                          <div key={t.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                            <div>
                              <span className="font-medium text-slate-900">{t.title}</span>
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">{t.assignedToType || t.assignedDepartment}</span>
                              <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] ${t.mandatory !== false ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                                {t.mandatory !== false ? 'Mandatory' : 'Optional'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeClass(t.status)}`}>{t.status}</span>
                              {t.status !== 'COMPLETED' && (canEdit || t.approvalRequired) && (
                                <button
                                  type="button"
                                  onClick={() => void (t.approvalRequired && !t.approvedAt ? handleApproveTask(t.id) : handleTaskStatus(t, 'COMPLETED'))}
                                  className="px-2 py-0.5 rounded bg-brand-600 text-white font-semibold"
                                >
                                  {t.approvalRequired && !t.approvedAt ? 'Approve' : 'Complete'}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 3. Stage-wise Tasks */}
            {activeSection === 'tasks' && (
              <div className="space-y-4 text-xs">
                {hasPerm('onboarding.tasks.create') && (
                  <form onSubmit={(e) => void handleAddTask(e)} className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      required
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="New task title..."
                      className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <select
                      value={newTaskStageId}
                      onChange={(e) => setNewTaskStageId(e.target.value)}
                      className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    >
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <select
                      value={newTaskAssignedType}
                      onChange={(e) => setNewTaskAssignedType(e.target.value)}
                      className="sm:col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      <option value="EMPLOYEE">Employee</option>
                      <option value="HR">HR</option>
                      <option value="REPORTING_MANAGER">Manager</option>
                      <option value="IT_ADMIN">IT/Admin</option>
                    </select>
                    <input
                      type="date"
                      value={newTaskDueDate}
                      onChange={(e) => setNewTaskDueDate(e.target.value)}
                      className="sm:col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="sm:col-span-1 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                    <label className="sm:col-span-12 flex items-center gap-2 text-[11px] text-slate-600">
                      <input type="checkbox" checked={newTaskApproval} onChange={(e) => setNewTaskApproval(e.target.checked)} />
                      Requires HR/Manager approval before completion
                    </label>
                  </form>
                )}

                {stages.map((st) => {
                  const stageTasks = record.tasks.filter(
                    (t) => t.stageId === st.id || t.stageCode === st.code
                  );
                  if (stageTasks.length === 0) return null;
                  return (
                    <div key={st.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{st.sortOrder}. {st.name}</span>
                        <span className="text-[11px] text-slate-500">
                          {stageTasks.filter((t) => t.status === 'COMPLETED').length}/{stageTasks.length} completed
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {stageTasks.map((t) => (
                          <div key={t.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-900">{t.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                                  {t.assignedToType || t.assignedDepartment}
                                </span>
                                {t.overdue && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                                    <AlertTriangle className="h-3 w-3" /> Overdue
                                  </span>
                                )}
                              </div>
                              {t.description && <div className="text-slate-500">{t.description}</div>}
                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  Due:
                                  <input
                                    type="date"
                                    value={t.dueDate || ''}
                                    onChange={(e) => void handleUpdateTaskField(t.id, { dueDate: e.target.value })}
                                    className="border border-slate-200 rounded px-1.5 py-0.5 text-[11px]"
                                  />
                                </span>
                                <select
                                  value={t.assignedToUserId || ''}
                                  onChange={(e) => e.target.value && void handleUpdateTaskField(t.id, { assignedToUserId: e.target.value })}
                                  className="border border-slate-200 rounded px-1.5 py-0.5 text-[11px] bg-white"
                                >
                                  <option value="">Owner: {t.assignedToName || t.assignedToType || 'Unassigned'}</option>
                                  {companyUsers.map((u) => (
                                    <option key={u.userId} value={u.userId}>{u.fullName}</option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${getStatusBadgeClass(t.status)}`}>
                                {t.status}
                              </span>
                              {t.approvalRequired && !t.approvedAt && (
                                <button
                                  type="button"
                                  onClick={() => void handleApproveTask(t.id)}
                                  className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                                >
                                  Approve
                                </button>
                              )}
                              {t.status !== 'COMPLETED' ? (
                                <button
                                  type="button"
                                  onClick={() => void handleTaskStatus(t, 'COMPLETED')}
                                  className="px-2.5 py-1 rounded bg-brand-600 text-white font-semibold hover:bg-brand-700"
                                >
                                  Complete
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleTaskStatus(t, 'PENDING')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
                                >
                                  <RotateCcw className="h-3 w-3" /> Reopen
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 4. Document Collection */}
            {activeSection === 'documents' && (
              <div className="space-y-2.5 text-xs">
                {documents.map((doc) => (
                  <div key={doc.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          <span>{doc.documentName}</span>
                          {doc.stageName && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                              {doc.stageName}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {doc.category} · {doc.fileName || 'Not uploaded yet'}
                        </div>
                        {doc.rejectionReason && (
                          <div className="text-rose-600 mt-1 font-medium">Rejection reason: {doc.rejectionReason}</div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${getStatusBadgeClass(doc.status)}`}>
                          {doc.status}
                        </span>
                        {doc.hasFile && (
                          <button
                            type="button"
                            onClick={() =>
                              void platformApi
                                .downloadOnboardingDocument(doc.id)
                                .then((b) => triggerBlobDownload(b, doc.fileName || 'document.pdf'))
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" /> Download
                          </button>
                        )}
                        {hasPerm('onboarding.documents.create') && (
                          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 cursor-pointer">
                            <Upload className="h-3.5 w-3.5" /> Upload
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleUploadDoc(doc.id, f);
                              }}
                            />
                          </label>
                        )}
                        {doc.hasFile && doc.status !== 'APPROVED' && hasPerm('onboarding.documents.approve') && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleApproveDoc(doc.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => { setRejectDocId(doc.id); setRejectRemarks(''); }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {rejectDocId === doc.id && (
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                        <input
                          value={rejectRemarks}
                          onChange={(e) => setRejectRemarks(e.target.value)}
                          placeholder="Enter required rejection reason..."
                          className="flex-1 rounded-lg border border-rose-300 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRejectDoc(doc.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectDocId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {/* Agreements & E-Signatures */}
                {hasPerm('onboarding.agreements.view') && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 mt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">Agreements & Policies ({signatures.length})</div>
                      {hasPerm('onboarding.agreements.assign') && agreements.length > 0 && (
                        <div className="flex items-center gap-2">
                          <select
                            value={assignAgrId}
                            onChange={(e) => setAssignAgrId(e.target.value)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 bg-white text-xs"
                          >
                            {agreements.map((a) => (
                              <option key={a.id} value={a.id}>{a.title} (v{a.version})</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleAssignAgreement()}
                            className="px-3 py-1 rounded-lg bg-brand-600 text-white font-semibold"
                          >
                            Assign Agreement
                          </button>
                        </div>
                      )}
                    </div>
                    {signatures.length === 0 ? (
                      <div className="text-slate-400">No agreements assigned yet.</div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {signatures.map((sig) => (
                          <div key={sig.id} className="py-2 flex items-center justify-between gap-2">
                            <div>
                              <div className="font-medium text-slate-900">{sig.agreementTitle}</div>
                              <div className="text-[11px] text-slate-500">
                                {sig.agreementType} · v{sig.agreementVersion}
                                {sig.signedAt ? ` · Signed ${new Date(sig.signedAt).toLocaleDateString()}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeClass(sig.status)}`}>{sig.status}</span>
                              {sig.status === 'SIGNED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void platformApi
                                      .downloadSignedAgreement(sig.id)
                                      .then((b) => triggerBlobDownload(b, `${sig.agreementTitle}_Signed.txt`))
                                  }
                                  className="px-2 py-0.5 rounded border border-slate-300 hover:bg-slate-50"
                                >
                                  Receipt
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Separate Lifecycle Statuses */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-slate-800">Lifecycle Business Statuses</div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleSaveBusinessStatuses()}
                    className="px-3 py-1 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                  >
                    Save Statuses
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">Recruitment</span>
                  <select value={bizRecruitment} onChange={(e) => setBizRecruitment(e.target.value)} disabled={!canEdit} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                    <option value="OFFER_ACCEPTED">Offer Accepted</option>
                    <option value="HIRED">Hired</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">Account</span>
                  <select value={bizAccount} onChange={(e) => setBizAccount(e.target.value)} disabled={!canEdit} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                    <option value="PENDING_ACTIVATION">Pending Activation</option>
                    <option value="ACTIVE">Active</option>
                    <option value="DISABLED">Disabled</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">Onboarding</span>
                  <select value={bizOnboarding} onChange={(e) => setBizOnboarding(e.target.value)} disabled={!canEdit} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                    <option value="NOT_STARTED">Not Started</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ON_HOLD">On Hold</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">Employment</span>
                  <select value={bizEmployment} onChange={(e) => setBizEmployment(e.target.value)} disabled={!canEdit} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                    <option value="PRE_JOINING">Pre-Joining</option>
                    <option value="ACTIVE">Active</option>
                    <option value="ON_LEAVE">On Leave</option>
                    <option value="RESIGNED">Resigned</option>
                    <option value="TERMINATED">Terminated</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">Probation</span>
                  <select value={bizProbation} onChange={(e) => setBizProbation(e.target.value)} disabled={!canEdit} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                    <option value="NOT_APPLICABLE">Not Applicable</option>
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Stage Progression & Reopening */}
            {record.stageProgress && record.stageProgress.length > 0 && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="font-semibold text-slate-800">Stage Progression</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {record.stageProgress.map((sp) => (
                    <div key={sp.stageId} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800">{sp.sortOrder}. {sp.stageName}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          sp.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700'
                            : sp.status === 'REOPENED' ? 'bg-rose-100 text-rose-700'
                            : sp.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}>
                          {sp.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Tasks: {sp.completedTasks}/{sp.totalTasks} · Mandatory pending: {sp.mandatoryPendingTasks} · Docs pending: {sp.pendingMandatoryDocs}
                      </div>
                      {sp.completedAt && (
                        <div className="text-[10px] text-emerald-700">Completed {new Date(sp.completedAt).toLocaleDateString()}</div>
                      )}
                      {sp.reopenReason && (
                        <div className="text-[10px] text-rose-700">Reopened: {sp.reopenReason}</div>
                      )}
                      {canEdit && sp.status === 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => { setReopenStageId(sp.stageId); setReopenReason(''); }}
                          className="text-[11px] text-brand-600 hover:underline font-semibold"
                        >
                          Reopen Stage
                        </button>
                      )}
                      {reopenStageId === sp.stageId && (
                        <div className="mt-1 flex gap-1">
                          <input
                            value={reopenReason}
                            onChange={(e) => setReopenReason(e.target.value)}
                            placeholder="Reason to reopen"
                            className="flex-1 rounded border border-slate-300 px-2 py-1 text-[11px] bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleReopenStage(sp.stageId)}
                            className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold"
                          >
                            Confirm
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. IT, Assets & Payroll */}
            {activeSection === 'it_payroll' && (
              <div className="space-y-4 text-xs">
                {hasPerm('onboarding.it.view') && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-slate-900">IT Provisioning ({itProv?.emailStatus || 'PENDING'})</div>
                      {hasPerm('onboarding.it.edit') && (
                        <button type="button" onClick={() => void handleSaveIT()} className="px-3 py-1 rounded-lg bg-brand-600 text-white font-semibold">
                          Save IT Setup
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      <input value={itEmail} onChange={(e) => setItEmail(e.target.value)} placeholder="Corporate Email" className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5" />
                      <select value={itEmailStatus} onChange={(e) => setItEmailStatus(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                        <option value="PENDING">Email: Pending</option>
                        <option value="PROVISIONED">Email: Provisioned</option>
                      </select>
                      <select value={itSsoStatus} onChange={(e) => setItSsoStatus(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                        <option value="PENDING">SSO: Pending</option>
                        <option value="PROVISIONED">SSO: Provisioned</option>
                      </select>
                      <select value={itIdCardStatus} onChange={(e) => setItIdCardStatus(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 bg-white">
                        <option value="PENDING">ID Card: Pending</option>
                        <option value="ISSUED">ID Card: Issued</option>
                      </select>
                    </div>
                    {(hasPerm('onboarding.it.create') || hasPerm('onboarding.it.assign')) && (
                      <form onSubmit={(e) => void handleAllocateAsset(e)} className="space-y-3 pt-2 border-t border-slate-100">
                        <CategoryAssetSelector
                          key={assetSelectorKey}
                          selectedCategory={newAssetCategory}
                          onCategoryChange={setNewAssetCategory}
                          selectedAssetId={newAssetId}
                          onAssetChange={(id) => setNewAssetId(id)}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={reserveNewAsset}
                              onChange={(e) => setReserveNewAsset(e.target.checked)}
                              className="rounded border-slate-300"
                            />
                            <span>Reserve as Pending Joining</span>
                          </label>
                          <button type="submit" disabled={!newAssetId} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold disabled:opacity-50">
                            {reserveNewAsset ? 'Reserve Asset' : 'Allocate Asset'}
                          </button>
                        </div>
                      </form>
                    )}
                    {assets.length > 0 && (
                      <div className="divide-y divide-slate-100">
                        {assets.map((a) => (
                          <div key={a.id} className="py-1.5 flex items-center justify-between gap-2">
                            <span>
                              <strong>{formatStatusLabel(a.assetType)}</strong> · {a.assetName}
                              {a.assetTag ? ` (${a.assetTag})` : ''}
                              {a.serialNumber ? ` · S/N: ${a.serialNumber}` : ''}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeClass(a.status)}`}>{formatStatusLabel(a.status)}</span>
                              {hasPerm('onboarding.it.edit') && a.status !== 'RETURNED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void platformApi
                                      .updateAssetStatus(a.id, { status: 'RETURNED', conditionAtReturn: 'GOOD' })
                                      .then(async () => {
                                        onNotify('success', 'Asset returned to inventory');
                                        await Promise.all([loadDetail(), onRefresh()]);
                                      })
                                  }
                                  className="px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] font-semibold"
                                >
                                  Return
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {hasPerm('onboarding.payroll.view') && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-slate-900">
                        Payroll & Bank Details ({payroll?.status || 'PENDING'})
                      </div>
                      <div className="flex gap-2">
                        {hasPerm('onboarding.payroll.edit') && (
                          <button type="button" onClick={() => void handleSavePayroll()} className="px-3 py-1 rounded-lg border border-slate-300 font-semibold">
                            Save
                          </button>
                        )}
                        {hasPerm('onboarding.payroll.approve') && (
                          <button type="button" onClick={() => void handleReviewPayroll('VERIFIED')} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold">
                            Verify Payroll
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      <input value={payBankName} onChange={(e) => setPayBankName(e.target.value)} placeholder="Bank Name" className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                      <input value={payAccHolder} onChange={(e) => setPayAccHolder(e.target.value)} placeholder="Account Holder" className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                      <input value={payIfsc} onChange={(e) => setPayIfsc(e.target.value)} placeholder="IFSC / Routing" className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                      <input value={payPan} onChange={(e) => setPayPan(e.target.value)} placeholder="PAN / Tax ID" className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                      <input value={payPf} onChange={(e) => setPayPf(e.target.value)} placeholder="PF / UAN" className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6. Manager & Training */}
            {activeSection === 'manager_training' && (
              <div className="space-y-4 text-xs">
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-900">Orientation Sessions ({sessions.length})</div>
                  {sessions.length === 0 ? (
                    <div className="text-slate-400">No orientation sessions scheduled yet.</div>
                  ) : (
                    sessions.map((s) => (
                      <div key={s.id} className="flex items-center justify-between py-1.5 border-t border-slate-100">
                        <span><strong>{s.title}</strong> · {s.sessionType} {s.scheduledAt ? `· ${new Date(s.scheduledAt).toLocaleString()}` : ''}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeClass(s.status)}`}>{s.status}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-900">Training Assignments ({trainings.length})</div>
                  {trainings.length === 0 ? (
                    <div className="text-slate-400">No training assignments yet.</div>
                  ) : (
                    trainings.map((tr) => (
                      <div key={tr.id} className="flex items-center justify-between py-1.5 border-t border-slate-100">
                        <span><strong>{tr.title}</strong> {tr.dueDate ? `· Due ${tr.dueDate}` : ''}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${getStatusBadgeClass(tr.status)}`}>{tr.status}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 7. Activity History */}
            {activeSection === 'history' && (
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                {history.length === 0 ? (
                  <div className="text-slate-400 italic">No activity recorded yet.</div>
                ) : (
                  history.map((log) => (
                    <div key={log.id} className="border-l-2 border-brand-200 pl-3 py-0.5">
                      <div className="font-semibold text-slate-900">{log.action}</div>
                      <div className="text-slate-600">{log.details}</div>
                      <div className="text-[10px] text-slate-400">
                        {log.actorEmail} · {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
