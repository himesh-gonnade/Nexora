import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileSignature,
  FileText,
  GraduationCap,
  History,
  Laptop,
  Landmark,
  LayoutGrid,
  ListChecks,
  Mail,
  MoreHorizontal,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AppShell, type ToastMessage } from '../components/AppShell';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { EmployeeAllocatedAssetsCard } from '../components/assets/EmployeeAllocatedAssetsCard';
import { platformApi } from '../api/platformApi';
import { CategoryAssetSelector } from '../components/assets/CategoryAssetSelector';
import { useAuth } from '../context/AuthContext';
import type { AssetCategory } from '../types/assets';
import { buildHrNavItems } from '../utils/hrNavigation';
import type {
  Agreement,
  AgreementSignature,
  AssetAllocation,
  CompanyModule,
  CompanyUser,
  Department,
  ITProvisioning,
  OnboardingActivityLog,
  OnboardingDocument,
  OnboardingRecord,
  OnboardingStageConfig,
  OnboardingTask,
  OnboardingTaskStatus,
  OnboardingTemplate,
  OrientationSession,
  PayrollOnboarding,
  TrainingAssignment,
} from '../types/platform';
import {
  formatStatusLabel,
  getInitials,
  getStatusBadgeClass,
  triggerBlobDownload,
} from '../components/onboarding/onboardingUtils';

type ProfileSection =
  | 'overview'
  | 'checklist'
  | 'documents'
  | 'tasks'
  | 'it-payroll'
  | 'allocated-assets'
  | 'manager-training'
  | 'history';

const SECTIONS: Array<{ id: ProfileSection; label: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid className="h-4 w-4" /> },
  { id: 'checklist', label: 'Unified Checklist', icon: <ListChecks className="h-4 w-4" /> },
  { id: 'documents', label: 'Documents & Agreements', icon: <FileText className="h-4 w-4" /> },
  { id: 'tasks', label: 'Tasks', icon: <ClipboardList className="h-4 w-4" /> },
  { id: 'it-payroll', label: 'IT & Payroll', icon: <Laptop className="h-4 w-4" /> },
  { id: 'allocated-assets', label: 'Allocated Assets', icon: <Laptop className="h-4 w-4" /> },
  { id: 'manager-training', label: 'Manager & Training', icon: <GraduationCap className="h-4 w-4" /> },
  { id: 'history', label: 'Activity History', icon: <History className="h-4 w-4" /> },
];

export const OnboardingEmployeeProfilePage: React.FC = () => {
  const { onboardingId } = useParams<{ onboardingId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const initialSection = (searchParams.get('section') as ProfileSection) || 'overview';
  const [activeSection, setActiveSection] = useState<ProfileSection>(
    SECTIONS.some((s) => s.id === initialSection) ? initialSection : 'overview'
  );

  const [enabledModules, setEnabledModules] = useState<Map<string, CompanyModule>>(new Map());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loading, setLoading] = useState(true);

  const [record, setRecord] = useState<OnboardingRecord | null>(null);
  const [stages, setStages] = useState<OnboardingStageConfig[]>([]);
  const [documents, setDocuments] = useState<OnboardingDocument[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [signatures, setSignatures] = useState<AgreementSignature[]>([]);
  const [itProv, setItProv] = useState<ITProvisioning | null>(null);
  const [assets, setAssets] = useState<AssetAllocation[]>([]);
  const [payroll, setPayroll] = useState<PayrollOnboarding | null>(null);
  const [sessions, setSessions] = useState<OrientationSession[]>([]);
  const [trainings, setTrainings] = useState<TrainingAssignment[]>([]);
  const [history, setHistory] = useState<OnboardingActivityLog[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [templates, setTemplates] = useState<OnboardingTemplate[]>([]);

  // Header / Summary Controls
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [editingManager, setEditingManager] = useState(false);
  const [selectedMgrId, setSelectedMgrId] = useState('');
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [editStartDate, setEditStartDate] = useState('');
  const [editDeptId, setEditDeptId] = useState('');
  const [editTemplateId, setEditTemplateId] = useState('');

  // Overview Stage Progression selection
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);

  // Checklist collapse state
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});

  // Document rejection state
  const [rejectDocId, setRejectDocId] = useState<string | null>(null);
  const [rejectMode, setRejectMode] = useState<'REJECTED' | 'REUPLOAD_REQUESTED'>('REJECTED');
  const [rejectReason, setRejectReason] = useState('');
  const [assignAgrId, setAssignAgrId] = useState('');

  // Tasks filters & add form
  const [taskStatusFilter, setTaskStatusFilter] = useState('');
  const [taskStageFilter, setTaskStageFilter] = useState('');
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState('');
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskStageId, setNewTaskStageId] = useState('');
  const [newTaskAssignedType, setNewTaskAssignedType] = useState('EMPLOYEE');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskApproval, setNewTaskApproval] = useState(false);

  // IT & Payroll forms
  const [itEmail, setItEmail] = useState('');
  const [itEmailStatus, setItEmailStatus] = useState('PENDING');
  const [itSsoId, setItSsoId] = useState('');
  const [itSsoStatus, setItSsoStatus] = useState('PENDING');
  const [itIdCardStatus, setItIdCardStatus] = useState('PENDING');
  const [newAssetCategory, setNewAssetCategory] = useState<AssetCategory | ''>('');
  const [newAssetId, setNewAssetId] = useState('');
  const [reserveNewAsset, setReserveNewAsset] = useState(false);
  const [assetSelectorKey, setAssetSelectorKey] = useState(0);
  const [editingPayroll, setEditingPayroll] = useState(false);
  const [editingIt, setEditingIt] = useState(false);
  const [showReqDoc, setShowReqDoc] = useState(false);
  const [reqDocCategory, setReqDocCategory] = useState('IDENTITY_PROOF');
  const [reqDocName, setReqDocName] = useState('');
  const [reqDocStageId, setReqDocStageId] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ name: string; url: string; contentType: string } | null>(null);
  const [payBankName, setPayBankName] = useState('');
  const [payAccHolder, setPayAccHolder] = useState('');
  const [payIfsc, setPayIfsc] = useState('');
  const [payBranch, setPayBranch] = useState('');
  const [payPan, setPayPan] = useState('');
  const [payPf, setPayPf] = useState('');
  const [payTaxRegime, setPayTaxRegime] = useState('');
  const [bankChangeRequests, setBankChangeRequests] = useState<Array<{ id: string; reason: string; status: string; requestedByName?: string; reviewRemarks?: string; createdAt: string }>>([]);
  const [bankHistory, setBankHistory] = useState<Array<{ id: string; action: string; status: string; bankName?: string; accountNumberMasked?: string; actorName?: string; remarks?: string; createdAt: string }>>([]);
  const [bankRejectMode, setBankRejectMode] = useState<'REJECTED' | 'CORRECTION_REQUIRED' | null>(null);
  const [bankRejectReason, setBankRejectReason] = useState('');

  // Orientation & Training creation
  const [showAddSession, setShowAddSession] = useState(false);
  const [sessTitle, setSessTitle] = useState('');
  const [sessType, setSessType] = useState<'DAY_1_ORIENTATION' | 'COMPANY_INTRO' | 'POLICY_INTRO' | 'DEPARTMENT_INTRO' | 'MANAGER_INTRO' | 'TRAINING'>('DAY_1_ORIENTATION');
  const [sessDesc, setSessDesc] = useState('');
  const [sessAt, setSessAt] = useState('');
  const [sessDuration, setSessDuration] = useState('60');
  const [sessMeetingLink, setSessMeetingLink] = useState('');
  const [sessMaterialsUrl, setSessMaterialsUrl] = useState('');
  const [sessLocation, setSessLocation] = useState('');

  const [showAddTraining, setShowAddTraining] = useState(false);
  const [trTitle, setTrTitle] = useState('');
  const [trDesc, setTrDesc] = useState('');
  const [trMaterialUrl, setTrMaterialUrl] = useState('');
  const [trDueDate, setTrDueDate] = useState('');

  const permSet = useMemo(() => new Set(user?.permissions || []), [user?.permissions]);
  const hasPerm = useCallback((code: string) => permSet.has(code), [permSet]);
  const canEdit = hasPerm('onboarding.hires.edit') || hasPerm('onboarding.tasks.edit');

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  const switchSection = (section: ProfileSection) => {
    setActiveSection(section);
    setSearchParams({ section }, { replace: true });
  };

  const loadAll = useCallback(async () => {
    if (!onboardingId) return;
    setLoading(true);
    try {
      const ws = await platformApi.getOnboardingWorkspace(onboardingId);

      const modMap = new Map<string, CompanyModule>();
      (ws.enabledModules || []).forEach((m: CompanyModule) => modMap.set(m.moduleCode, m));
      setEnabledModules(modMap);

      const rec = ws.record;
      const stageList = ws.stages || [];
      const agrs = ws.agreements || [];

      setRecord(rec);
      setStages(stageList);
      setDocuments(ws.documents || []);
      setHistory(ws.history || []);
      setDepartments(ws.departments || []);
      setCompanyUsers(ws.companyUsers || []);
      setTemplates(ws.templates || []);
      setAgreements(agrs);
      setSignatures(ws.signatures || []);
      setBankChangeRequests(ws.bankChangeRequests || []);
      setBankHistory(ws.bankVerificationHistory || []);

      if (agrs.length > 0) setAssignAgrId((prev) => prev || agrs[0].id);
      if (stageList.length > 0) setNewTaskStageId((prev) => prev || stageList[0].id);

      setSelectedMgrId(rec.reportingManagerId || '');
      setEditStartDate(rec.startDate || '');
      setEditDeptId(rec.departmentId || '');
      setEditTemplateId(rec.templateId || '');

      const itMatch = ws.itProvisioning || null;
      setItProv(itMatch);
      setItEmail(itMatch?.corporateEmail || rec.officialEmail || '');
      setItEmailStatus(itMatch?.emailStatus || 'PENDING');
      setItSsoId(itMatch?.ssoAccountId || '');
      setItSsoStatus(itMatch?.ssoStatus || 'PENDING');
      setItIdCardStatus(itMatch?.idCardStatus || 'PENDING');

      setAssets(ws.assets || []);

      const payMatch = ws.payroll || null;
      setPayroll(payMatch);
      setPayBankName(payMatch?.bankName || '');
      setPayAccHolder(payMatch?.accountHolderName || '');
      setPayIfsc(payMatch?.ifscOrRoutingCode || '');
      setPayPan(payMatch?.panNumber || '');
      setPayPf(payMatch?.pfUanNumber || '');
      setPayTaxRegime(payMatch?.taxRegime || '');

      setSessions(ws.orientationSessions || []);
      setTrainings(ws.trainings || []);
    } catch {
      notify('error', 'Failed to load employee onboarding profile');
    } finally {
      setLoading(false);
    }
  }, [onboardingId, notify]);

  const refreshRecordSummary = useCallback(async () => {
    if (!onboardingId) return;
    try {
      const updated = await platformApi.getOnboarding(onboardingId);
      setRecord(updated);
    } catch {
      // Keep existing state if summary refresh fails
    }
  }, [onboardingId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const navItems = useMemo(
    () => buildHrNavItems(enabledModules, hasPerm),
    [enabledModules, hasPerm]
  );

  // Handlers
  const handleSaveManager = async () => {
    if (!record) return;
    try {
      const updated = await platformApi.updateOnboardingHire(record.id, {
        reportingManagerId: selectedMgrId || undefined,
      });
      setRecord(updated);
      setSelectedMgrId(updated.reportingManagerId || '');
      setEditingManager(false);
      notify('success', 'Reporting manager updated');
    } catch {
      notify('error', 'Failed to update reporting manager');
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;
    try {
      const updated = await platformApi.updateOnboardingHire(record.id, {
        startDate: editStartDate || undefined,
        departmentId: editDeptId || undefined,
        templateId: editTemplateId || undefined,
      });
      setRecord(updated);
      setEditStartDate(updated.startDate || '');
      setEditDeptId(updated.departmentId || '');
      setEditTemplateId(updated.templateId || '');
      setShowEditDetails(false);
      notify('success', 'Employee details updated');
    } catch {
      notify('error', 'Failed to update details');
    }
  };

  const handleActivateEmployee = async () => {
    if (!record) return;
    try {
      const updated = await platformApi.activateEmployee(record.id);
      setRecord(updated);
      setShowMoreMenu(false);
      notify('success', `${record.candidateName} activated in Core HR`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify('error', msg || 'Unable to activate employee');
    }
  };

  const handlePutOnHold = async () => {
    if (!record) return;
    const reason = window.prompt('Enter reason for putting onboarding on hold:');
    if (!reason || !reason.trim()) return;
    try {
      const updated = await platformApi.updateOnboardingHire(record.id, { status: 'ON_HOLD', reason: reason.trim() });
      setRecord(updated);
      setShowMoreMenu(false);
      notify('success', 'Onboarding put on hold');
    } catch {
      notify('error', 'Failed to update status');
    }
  };

  const handleTaskStatus = async (task: OnboardingTask, status: OnboardingTaskStatus) => {
    try {
      await platformApi.updateOnboardingTaskStatus(task.id, status);
      notify('success', `Task marked ${formatStatusLabel(status)}`);
      await refreshRecordSummary();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify('error', msg || 'Failed to update task');
    }
  };

  const handleApproveTask = async (taskId: string) => {
    try {
      await platformApi.approveOnboardingTask(taskId);
      notify('success', 'Task approved');
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to approve task');
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !newTaskTitle.trim()) return;
    try {
      await platformApi.addOnboardingTask(record.id, {
        title: newTaskTitle.trim(),
        description: newTaskDesc.trim() || undefined,
        stageId: newTaskStageId || undefined,
        assignedToType: newTaskAssignedType,
        dueDate: newTaskDueDate || undefined,
        approvalRequired: newTaskApproval,
      });
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskDueDate('');
      setShowAddTask(false);
      notify('success', 'Task added');
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to add task');
    }
  };

  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [deletingTaskBusy, setDeletingTaskBusy] = useState(false);

  const handleDeleteTask = async (taskId: string) => {
    setDeletingTaskBusy(true);
    try {
      await platformApi.deleteOnboardingTask(taskId);
      notify('success', 'Task deleted');
      setDeletingTaskId(null);
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to delete task');
    } finally {
      setDeletingTaskBusy(false);
    }
  };

  const handleUploadDoc = async (docId: string, file: File) => {
    if (!record) return;
    try {
      const updatedDoc = await platformApi.uploadOnboardingDocument(record.id, file, { documentId: docId });
      setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
      notify('success', 'Document uploaded');
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to upload document');
    }
  };

  const handleApproveDoc = async (docId: string) => {
    try {
      const updatedDoc = await platformApi.reviewOnboardingDocument(docId, 'APPROVED', 'Verified by HR');
      setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
      notify('success', 'Document approved');
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to approve document');
    }
  };

  const handleRejectDocSubmit = async () => {
    if (!rejectDocId || !rejectReason.trim()) {
      notify('error', 'Please enter a reason');
      return;
    }
    try {
      const updatedDoc = await platformApi.reviewOnboardingDocument(rejectDocId, rejectMode, rejectReason.trim());
      setDocuments((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
      setRejectDocId(null);
      setRejectReason('');
      notify('success', rejectMode === 'REJECTED' ? 'Document rejected' : 'Re-upload requested');
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to submit document decision');
    }
  };

  const handleAssignAgreement = async () => {
    if (!record || !assignAgrId) return;
    try {
      const createdSig = await platformApi.assignAgreement(record.id, assignAgrId);
      setSignatures((prev) => [...prev, createdSig]);
      notify('success', 'Agreement assigned');
    } catch {
      notify('error', 'Failed to assign agreement');
    }
  };

  const handleSaveIT = async () => {
    if (!record) return;
    try {
      const updatedIt = await platformApi.updateITProvisioning(record.id, {
        corporateEmail: itEmail || undefined,
        emailStatus: itEmailStatus,
        ssoAccountId: itSsoId || undefined,
        ssoStatus: itSsoStatus,
        idCardStatus: itIdCardStatus,
      });
      setItProv(updatedIt);
      setEditingIt(false);
      notify('success', 'IT setup saved');
    } catch {
      notify('error', 'Failed to update IT setup');
    }
  };

  const handleAllocateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !newAssetId) return;
    try {
      const createdAsset = await platformApi.createAssetAllocation(record.id, {
        assetId: newAssetId,
        reserve: reserveNewAsset,
      });
      setAssets((prev) => [...prev, createdAsset]);
      setNewAssetCategory('');
      setNewAssetId('');
      setReserveNewAsset(false);
      setAssetSelectorKey((k) => k + 1);
      notify('success', reserveNewAsset ? 'Asset reserved in Asset Management' : 'Asset allocated and marked Assigned');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      notify('error', msg || 'Failed to allocate asset');
    }
  };

  const handleRequestExtraDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !reqDocName.trim()) return;
    try {
      const createdDoc = await platformApi.requestOnboardingDocument(record.id, {
        category: reqDocCategory,
        documentName: reqDocName.trim(),
        stageId: reqDocStageId || stages[0]?.id || undefined,
      });
      setDocuments((prev) => [...prev, createdDoc]);
      setReqDocName('');
      setShowReqDoc(false);
      notify('success', 'Document requirement added for candidate');
      await refreshRecordSummary();
    } catch {
      notify('error', 'Failed to request document');
    }
  };

  const handleViewDoc = async (doc: OnboardingDocument) => {
    try {
      const blob = await platformApi.downloadOnboardingDocument(doc.id);
      const mime = doc.contentType || blob.type || 'application/pdf';
      const url = URL.createObjectURL(new Blob([blob], { type: mime }));
      setPreviewDoc({ name: doc.fileName || doc.documentName, url, contentType: mime });
    } catch {
      notify('error', 'Failed to load document preview');
    }
  };

  const closePreview = () => {
    if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
    setPreviewDoc(null);
  };

  const isAccountActivated = Boolean(
    record && (record.accountStatus === 'ACTIVE' || record.activationStatus === 'ACTIVATED')
  );

  const taskMatchesStage = (t: OnboardingTask, st: OnboardingStageConfig, isFirstStage: boolean): boolean => {
    if (st.id === 'ALL') return true;
    if (t.stageId) return t.stageId === st.id;
    if (t.stageCode) return t.stageCode.toUpperCase() === st.code.toUpperCase();
    const code = (st.code || '').toUpperCase();
    if (t.stage === 'DEPARTMENTAL_TASKS' || t.stage === 'JOINING_CONFIRMED') {
      return code.includes('JOINING_SETUP') || code.includes('HR') || code.includes('FIRST_DAY');
    }
    if (t.stage === 'ORIENTATION' || t.stage === 'ACTIVATED') {
      return code.includes('POST_JOINING') || code.includes('COMPLETION') || code.includes('FINAL') || code.includes('MANAGER');
    }
    return isFirstStage;
  };

  const docMatchesStage = (d: OnboardingDocument, st: OnboardingStageConfig, isFirstStage: boolean): boolean => {
    if (st.id === 'ALL') return true;
    if (d.stageId) return d.stageId === st.id;
    if (d.stageCode) return d.stageCode.toUpperCase() === st.code.toUpperCase();
    return isFirstStage;
  };

  const handleSavePayroll = async () => {
    if (!record) return;
    try {
      const updatedPay = await platformApi.updatePayrollDetails(record.id, {
        bankName: payBankName || undefined,
        accountHolderName: payAccHolder || undefined,
        ifscOrRoutingCode: payIfsc || undefined,
        panNumber: payPan || undefined,
        pfUanNumber: payPf || undefined,
        taxRegime: payTaxRegime || undefined,
      });
      setPayroll(updatedPay);
      setEditingPayroll(false);
      notify('success', 'Payroll details saved');
    } catch {
      notify('error', 'Failed to save payroll details');
    }
  };

  const handleReviewPayroll = async (status: 'VERIFIED' | 'REJECTED' | 'CORRECTION_REQUIRED', reason?: string) => {
    if (!record) return;
    if ((status === 'REJECTED' || status === 'CORRECTION_REQUIRED') && (!reason || !reason.trim())) {
      notify('error', 'Please provide a reason');
      return;
    }
    try {
      const updatedPay = await platformApi.reviewPayrollDetails(record.id, status, reason?.trim());
      setPayroll(updatedPay);
      setBankRejectMode(null);
      setBankRejectReason('');
      notify('success', `Bank & payroll marked ${formatStatusLabel(status)}`);
      platformApi.getBankHistory(record.id).then((bh) => {
        setBankChangeRequests(bh.changeRequests || []);
        setBankHistory(bh.verificationHistory || []);
      }).catch(() => {});
    } catch {
      notify('error', 'Failed to review bank & payroll');
    }
  };

  const handleReviewBankChange = async (requestId: string, status: 'APPROVED' | 'REJECTED') => {
    if (!record) return;
    let remarks = '';
    if (status === 'REJECTED') {
      remarks = window.prompt('Enter rejection remarks:') || '';
      if (!remarks.trim()) return;
    }
    try {
      const updatedReq = await platformApi.reviewBankChangeRequest(record.id, requestId, status, remarks.trim() || undefined);
      setBankChangeRequests((prev) => prev.map((r) => (r.id === updatedReq.id ? updatedReq : r)));
      notify('success', `Bank change request ${status.toLowerCase()}`);
      platformApi.listPayrollDetails(record.id).then((list) => {
        if (list[0]) setPayroll(list[0]);
      }).catch(() => {});
    } catch {
      notify('error', 'Failed to review bank change request');
    }
  };

  const handleCreateOrientationSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !sessTitle.trim()) return;
    try {
      const createdSession = await platformApi.createOrientationSession({
        onboardingId: record.id,
        sessionType: sessType,
        title: sessTitle.trim(),
        description: sessDesc.trim() || undefined,
        scheduledAt: sessAt ? new Date(sessAt).toISOString() : undefined,
        durationMinutes: Number(sessDuration) || 60,
        meetingLink: sessMeetingLink.trim() || undefined,
        materialsUrl: sessMaterialsUrl.trim() || undefined,
        location: sessLocation.trim() || undefined,
      });
      setSessions((prev) => [...prev, createdSession]);
      setShowAddSession(false);
      setSessTitle(''); setSessDesc(''); setSessAt(''); setSessMeetingLink(''); setSessMaterialsUrl(''); setSessLocation('');
      notify('success', 'Orientation session scheduled');
      refreshRecordSummary();
    } catch {
      notify('error', 'Failed to schedule orientation session');
    }
  };

  const handleCompleteOrientation = async (sessionId: string) => {
    try {
      const updated = await platformApi.updateOrientationSession(sessionId, {
        status: 'COMPLETED',
        attendanceStatus: 'ATTENDED',
      });
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      notify('success', 'Orientation session marked completed');
      refreshRecordSummary();
    } catch {
      notify('error', 'Failed to complete orientation session');
    }
  };

  const handleCompleteTraining = async (trainingId: string) => {
    try {
      const updated = await platformApi.completeTraining(trainingId);
      setTrainings((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      notify('success', 'Training marked completed');
      refreshRecordSummary();
    } catch {
      notify('error', 'Failed to complete training');
    }
  };

  const handleCreateTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || !trTitle.trim()) return;
    try {
      const createdTraining = await platformApi.createTraining({
        onboardingId: record.id,
        title: trTitle.trim(),
        description: trDesc.trim() || undefined,
        materialUrl: trMaterialUrl.trim() || undefined,
        dueDate: trDueDate || undefined,
      });
      setTrainings((prev) => [...prev, createdTraining]);
      setShowAddTraining(false);
      setTrTitle(''); setTrDesc(''); setTrMaterialUrl(''); setTrDueDate('');
      notify('success', 'Training assignment added');
    } catch {
      notify('error', 'Failed to assign training');
    }
  };

  // Next Required Actions (Overview)
  const nextActions = useMemo(() => {
    if (!record) return [];
    const items: Array<{
      id: string;
      name: string;
      assignee: string;
      status: string;
      dueDate?: string;
      kind: 'doc' | 'task' | 'agreement';
      doc?: OnboardingDocument;
      task?: OnboardingTask;
    }> = [];

    documents
      .filter((d) => d.status !== 'APPROVED')
      .forEach((d) => {
        items.push({
          id: `doc-${d.id}`,
          name:
            d.status === 'UPLOADED'
              ? `${d.documentName} awaiting HR verification`
              : d.status === 'REJECTED'
              ? `${d.documentName} rejected — awaiting re-upload`
              : `${d.documentName} pending upload`,
          assignee: d.status === 'UPLOADED' ? 'HR' : 'Employee',
          status: d.status,
          kind: 'doc',
          doc: d,
        });
      });

    record.tasks
      .filter((t) => t.status !== 'COMPLETED' && t.mandatory !== false)
      .forEach((t) => {
        items.push({
          id: `task-${t.id}`,
          name: t.title,
          assignee: formatStatusLabel(t.assignedToType || t.assignedDepartment),
          status: t.overdue ? 'OVERDUE' : t.approvalRequired && !t.approvedAt ? 'AWAITING_APPROVAL' : t.status,
          dueDate: t.dueDate,
          kind: 'task',
          task: t,
        });
      });

    signatures
      .filter((s) => s.status !== 'SIGNED')
      .forEach((s) => {
        items.push({
          id: `sig-${s.id}`,
          name: `Sign ${s.agreementTitle}`,
          assignee: 'Employee',
          status: s.status,
          kind: 'agreement',
        });
      });

    return items.slice(0, 6);
  }, [record, documents, signatures]);

  const filteredTasks = useMemo(() => {
    if (!record) return [];
    return record.tasks.filter((t) => {
      if (taskStatusFilter && t.status !== taskStatusFilter) return false;
      if (taskStageFilter && t.stageId !== taskStageFilter && t.stageCode !== taskStageFilter) return false;
      if (taskAssigneeFilter && (t.assignedToType || t.assignedDepartment) !== taskAssigneeFilter) return false;
      return true;
    });
  }, [record, taskStatusFilter, taskStageFilter, taskAssigneeFilter]);

  const visibleSections = useMemo(
    () =>
      SECTIONS.filter(
        (s) => s.id !== 'it-payroll' || hasPerm('onboarding.it.view') || hasPerm('onboarding.payroll.view')
      ),
    [hasPerm]
  );

  return (
    <AppShell
      title="Employee Onboarding Profile"
      subtitle={record ? `${record.candidateName} · ${record.positionTitle}` : 'Onboarding Workspace'}
      navItems={navItems}
      activeTab="onboarding.hires"
      onTabChange={(id: string) => navigate(`/dashboard/hr?tab=${encodeURIComponent(id)}`)}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {loading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-28 bg-white rounded-xl border border-slate-200" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-32 bg-white rounded-xl border border-slate-200" />
            <div className="h-32 bg-white rounded-xl border border-slate-200" />
            <div className="h-32 bg-white rounded-xl border border-slate-200" />
          </div>
          <div className="h-64 bg-white rounded-xl border border-slate-200" />
        </div>
      ) : !record ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <AlertCircle className="h-8 w-8 text-rose-500 mx-auto mb-2" />
          <div className="text-base font-semibold text-slate-900">Onboarding profile not found</div>
          <Link
            to="/dashboard/hr?tab=onboarding.hires"
            className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Employees
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 4.1 Breadcrumb & Back Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav className="flex items-center gap-2 text-xs text-slate-500">
              <Link to="/dashboard/hr?tab=onboarding.dashboard" className="hover:text-slate-900">
                Onboarding
              </Link>
              <span>/</span>
              <Link to="/dashboard/hr?tab=onboarding.hires" className="hover:text-slate-900">
                Employees
              </Link>
              <span>/</span>
              <span className="font-medium text-slate-900">{record.candidateName}</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate('/dashboard/hr?tab=onboarding.hires')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Employees
            </button>
          </div>

          {/* 4.2 Employee Profile Header */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-4">
                <div className="h-14 w-14 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center text-lg font-semibold shrink-0">
                  {getInitials(record.candidateName)}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">
                      {record.candidateName}
                    </h1>
                    {record.employeeId && (
                      <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                        {record.employeeId}
                      </span>
                    )}
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(record.status)}`}>
                      {formatStatusLabel(record.status)}
                    </span>
                    {record.readyToStart && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Ready to Start
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{record.positionTitle}</span>
                    <span>{record.departmentName || 'Department Unassigned'}</span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {record.officialEmail || record.candidateEmail}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Joining {record.startDate}
                    </span>
                    {hasPerm('onboarding.hires.edit') ? (
                      <button
                        type="button"
                        onClick={() => setShowEditDetails(true)}
                        className="inline-flex items-center gap-1 hover:text-indigo-600 transition underline decoration-dotted underline-offset-2"
                        title="Change onboarding template"
                      >
                        Template: {record.templateName || 'Company Default'}
                      </button>
                    ) : (
                      <span>Template: {record.templateName || 'Company Default'}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
                {hasPerm('onboarding.hires.edit') && (
                  <button
                    type="button"
                    onClick={() => setShowEditDetails(true)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Edit Details
                  </button>
                )}
                {hasPerm('onboarding.hires.edit') && (
                  <button
                    type="button"
                    onClick={() => setEditingManager(true)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    Change Manager
                  </button>
                )}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowMoreMenu((v) => !v)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition"
                  >
                    More Actions <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>
                  {showMoreMenu && (
                    <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-lg py-1 z-20 text-xs">
                      {hasPerm('onboarding.hires.approve') && record.activationStatus !== 'ACTIVATED' && (
                        <button
                          type="button"
                          onClick={() => void handleActivateEmployee()}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-emerald-700 font-medium"
                        >
                          Activate Employee
                        </button>
                      )}
                      {hasPerm('onboarding.hires.edit') && record.status !== 'ON_HOLD' && (
                        <button
                          type="button"
                          onClick={() => void handlePutOnHold()}
                          className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-amber-700 font-medium"
                        >
                          Put Onboarding On Hold
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Account Activation Guard Banner */}
          {!isAccountActivated && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-3 text-xs text-amber-800">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
              <div>
                <span className="font-semibold">Account Pending Activation:</span> The employee&apos;s official company email and portal must be activated before onboarding tasks can be performed.
              </div>
            </div>
          )}

          {/* 4.3 Three Compact Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Employee Information */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Employee Information
                </span>
                <UserCheck className="h-4 w-4 text-slate-400" />
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Official Email</span>
                  <span className="font-medium text-slate-800 truncate max-w-[180px]">{record.officialEmail || 'Pending'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Personal Email</span>
                  <span className="text-slate-700 truncate max-w-[180px]">{record.candidateEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account Status</span>
                  <span className="font-medium text-slate-800">{formatStatusLabel(record.accountStatus || record.activationStatus)}</span>
                </div>
              </div>
            </div>

            {/* Card 2: Onboarding Progress */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Onboarding Progress
                </span>
                <span className="text-lg font-semibold text-indigo-600 tabular-nums">{record.progressPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${record.progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span title={record.pendingRequirements?.length ? `Pending: ${record.pendingRequirements.join(', ')}` : undefined}>
                  {record.totalRequirementCount != null
                    ? `${record.completedRequirementCount ?? 0} / ${record.totalRequirementCount} requirements`
                    : `${record.completedTaskCount} / ${record.totalTaskCount} tasks`}
                  {record.totalRequirementCount == null && documents.length > 0
                    ? ` · ${documents.filter((d) => d.status === 'APPROVED').length} / ${documents.length} docs`
                    : ''}
                </span>
                <span className="font-medium text-slate-700">{record.currentStageName || 'Pre-Joining'}</span>
              </div>
            </div>

            {/* Card 3: Reporting Manager */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-5 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Reporting Manager
                </span>
                {hasPerm('onboarding.hires.edit') && !editingManager && (
                  <button
                    type="button"
                    onClick={() => setEditingManager(true)}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Change
                  </button>
                )}
              </div>
              {editingManager ? (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedMgrId}
                    onChange={(e) => setSelectedMgrId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="">-- Unassigned --</option>
                    {companyUsers.map((u) => (
                      <option key={u.userId} value={u.userId}>{u.fullName}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSaveManager()}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900">
                    {record.reportingManagerName || 'Unassigned'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {record.departmentName || 'Department Pending'}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4.4 Responsive Horizontal Secondary Navigation */}
          <div className="border-b border-slate-200 bg-white rounded-t-xl px-4 pt-2 overflow-x-auto">
            <div className="flex items-center gap-1 min-w-max">
              {visibleSections.map((sec) => {
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => switchSection(sec.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap ${
                      active
                        ? 'border-indigo-600 text-indigo-600'
                        : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    {sec.icon}
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PHASE 5 — OVERVIEW */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              {/* Stage Progression Stepper */}
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Stage Progression</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Click any stage card to view its related tasks and details.</p>
                  </div>
                  <span className="text-xs text-slate-500">
                    Current: <strong className="text-slate-800">{record.currentStageName || 'Pre-Joining'}</strong>
                  </span>
                </div>
                {!record.stageProgress || record.stageProgress.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">No stages configured for this template yet.</div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {record.stageProgress.map((sp) => {
                        const isSelected = selectedStageId === sp.stageId;
                        return (
                          <button
                            key={sp.stageId}
                            type="button"
                            onClick={() => setSelectedStageId((prev) => (prev === sp.stageId ? null : sp.stageId))}
                            aria-expanded={isSelected}
                            className={`text-left rounded-xl border p-4 space-y-2 transition cursor-pointer ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-100 shadow-sm'
                                : 'border-slate-200 bg-slate-50/40 hover:border-indigo-300 hover:bg-white hover:shadow-sm'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                                {isSelected ? (
                                  <ChevronDown className="h-4 w-4 text-indigo-600 shrink-0" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                                )}
                                <span>
                                  {sp.sortOrder}. {sp.stageName}
                                </span>
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${getStatusBadgeClass(sp.status)}`}>
                                {formatStatusLabel(sp.status)}
                              </span>
                            </div>
                            {sp.totalTasks > 0 || sp.pendingMandatoryDocs > 0 ? (
                              <div className="text-xs text-slate-600 pl-5">
                                {sp.completedTasks}/{sp.totalTasks} tasks · {sp.mandatoryPendingTasks + sp.pendingMandatoryDocs} mandatory pending
                              </div>
                            ) : (
                              <div className="text-xs text-slate-400 pl-5">No requirements assigned</div>
                            )}
                            {sp.completedAt && (
                              <div className="text-[11px] text-emerald-700 pl-5">
                                Completed {new Date(sp.completedAt).toLocaleDateString()}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {selectedStageId && (() => {
                      const activeStage = record.stageProgress.find((s) => s.stageId === selectedStageId);
                      if (!activeStage) return null;
                      const stageTasks = (record.tasks || []).filter((t) => t.stageId === activeStage.stageId);
                      const stageDocs = documents.filter((d) => d.stageId === activeStage.stageId);
                      return (
                        <div className="mt-2 rounded-xl border border-indigo-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-semibold text-slate-900">
                                  {activeStage.sortOrder}. {activeStage.stageName} — Task Details
                                </h3>
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(activeStage.status)}`}>
                                  {formatStatusLabel(activeStage.status)}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                {activeStage.completedTasks}/{activeStage.totalTasks} tasks completed · {activeStage.mandatoryPendingTasks + activeStage.pendingMandatoryDocs} mandatory pending
                                {activeStage.completedAt ? ` · Completed ${new Date(activeStage.completedAt).toLocaleString()}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setTaskStageFilter(activeStage.stageId);
                                  switchSection('tasks');
                                }}
                                className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs font-medium text-indigo-700 hover:bg-indigo-50 transition"
                              >
                                Open in Tasks Tab
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedStageId(null)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 transition"
                                aria-label="Close stage details"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Related Tasks List */}
                          <div className="space-y-2">
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Tasks ({stageTasks.length})
                            </div>
                            {stageTasks.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-slate-200 bg-white py-5 text-center text-xs text-slate-400">
                                No tasks assigned to this stage.
                              </div>
                            ) : (
                              <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
                                {stageTasks.map((task) => (
                                  <div key={task.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="space-y-1 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        {task.status === 'COMPLETED' ? (
                                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                        ) : (
                                          <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                                        )}
                                        <span className="text-sm font-medium text-slate-900">{task.title}</span>
                                        {task.mandatory && (
                                          <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-medium border border-rose-100">
                                            Mandatory
                                          </span>
                                        )}
                                        {task.approvalRequired && (
                                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-medium border border-amber-100">
                                            Approval Required
                                          </span>
                                        )}
                                        {task.overdue && task.status !== 'COMPLETED' && (
                                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-medium">
                                            Overdue
                                          </span>
                                        )}
                                      </div>
                                      {task.description && (
                                        <p className="text-xs text-slate-600 pl-6">{task.description}</p>
                                      )}
                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pl-6">
                                        <span>
                                          Owner: <strong className="font-medium text-slate-700">{task.assignedToName || formatStatusLabel(task.assignedToType || task.assignedDepartment)}</strong>
                                        </span>
                                        {task.dueDate && <span>Due: {task.dueDate}</span>}
                                        {task.priority && <span>Priority: {formatStatusLabel(task.priority)}</span>}
                                        {task.completedAt && (
                                          <span className="text-emerald-700">
                                            Completed: {new Date(task.completedAt).toLocaleString()}
                                          </span>
                                        )}
                                      </div>
                                      {task.remarks && (
                                        <div className="text-[11px] text-slate-500 italic pl-6">Remarks: {task.remarks}</div>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(task.status)}`}>
                                        {formatStatusLabel(task.status)}
                                      </span>
                                      {canEdit && task.status !== 'COMPLETED' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void (task.approvalRequired && !task.approvedAt
                                              ? handleApproveTask(task.id)
                                              : handleTaskStatus(task, 'COMPLETED'))
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition"
                                        >
                                          {task.approvalRequired && !task.approvedAt ? 'Approve' : 'Complete'}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Related Documents List (if any) */}
                          {stageDocs.length > 0 && (
                            <div className="space-y-2 pt-1">
                              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Documents ({stageDocs.length})
                              </div>
                              <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
                                {stageDocs.map((doc) => (
                                  <div key={doc.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2">
                                      <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                      <span className="font-medium text-slate-800">{doc.documentName}</span>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(doc.status)}`}>
                                      {formatStatusLabel(doc.status)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Next Required Actions */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Next Required Actions</h2>
                    <button
                      type="button"
                      onClick={() => switchSection('checklist')}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      Open Full Checklist
                    </button>
                  </div>
                  {nextActions.length === 0 && (!record.pendingRequirements || record.pendingRequirements.length === 0) ? (
                    <div className="py-8 text-center">
                      <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                      <div className="text-sm font-medium text-slate-800">All mandatory items are complete</div>
                      <div className="text-xs text-slate-500 mt-0.5">No immediate actions pending.</div>
                    </div>
                  ) : (
                    <>
                      {nextActions.length > 0 && (
                        <div className="divide-y divide-slate-100">
                      {nextActions.map((item) => (
                        <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="text-sm font-medium text-slate-900">{item.name}</div>
                            <div className="text-xs text-slate-500">
                              Owner: {item.assignee} {item.dueDate ? `· Due ${item.dueDate}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(item.status)}`}>
                              {formatStatusLabel(item.status)}
                            </span>
                            {item.kind === 'doc' && item.doc?.hasFile && item.doc.status !== 'APPROVED' && hasPerm('onboarding.documents.approve') && (
                              <button
                                type="button"
                                onClick={() => void handleApproveDoc(item.doc!.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                            )}
                            {item.kind === 'task' && item.task && canEdit && (
                              <button
                                type="button"
                                onClick={() => void (item.task!.approvalRequired && !item.task!.approvedAt ? handleApproveTask(item.task!.id) : handleTaskStatus(item.task!, 'COMPLETED'))}
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                              >
                                {item.task.approvalRequired && !item.task.approvedAt ? 'Approve' : 'Complete'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                        </div>
                      )}
                      {record.pendingRequirements && record.pendingRequirements.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-1.5">
                          <div className="text-xs font-semibold text-amber-900">
                            Remaining Mandatory Requirements ({record.pendingRequirements.length})
                          </div>
                          <ul className="list-disc pl-4 space-y-0.5 text-xs text-amber-800">
                            {record.pendingRequirements.map((req, idx) => (
                              <li key={idx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Recent Activity */}
                <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
                    <button
                      type="button"
                      onClick={() => switchSection('history')}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      View All
                    </button>
                  </div>
                  {history.length === 0 ? (
                    <div className="text-xs text-slate-400 py-6 text-center">No recent activity recorded.</div>
                  ) : (
                    <div className="space-y-3">
                      {history.slice(0, 5).map((log) => (
                        <div key={log.id} className="text-xs border-l-2 border-slate-200 pl-3 py-0.5">
                          <div className="font-medium text-slate-800">{formatStatusLabel(log.action)}</div>
                          <div className="text-slate-500 line-clamp-2">{log.details}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {new Date(log.createdAt).toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PHASE 6 — UNIFIED CHECKLIST */}
          {activeSection === 'checklist' && (
            <div className="space-y-4">
              {(stages.length > 0 ? stages : [{ id: 'ALL', name: 'All Requirements', code: 'ALL', sortOrder: 1, active: true, taskCount: 0 }]).map((st, idx) => {
                const stTasks = record.tasks.filter((t) => taskMatchesStage(t, st, idx === 0));
                const stDocs = documents.filter((d) => docMatchesStage(d, st, idx === 0));
                const total = stTasks.length + stDocs.length;
                const done = stTasks.filter((t) => t.status === 'COMPLETED').length + stDocs.filter((d) => d.status === 'APPROVED').length;
                const pct = total > 0 ? Math.round((done * 100) / total) : 0;
                const collapsed = Boolean(collapsedStages[st.id]);
                const sp = record.stageProgress?.find((p) => p.stageId === st.id);

                return (
                  <div key={st.id} className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setCollapsedStages((p) => ({ ...p, [st.id]: !p[st.id] }))}
                      className="w-full px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-4 text-left hover:bg-slate-100/60 transition"
                    >
                      <div className="flex items-center gap-2.5">
                        {collapsed ? <ChevronRight className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                        <span className="text-sm font-semibold text-slate-900">{st.name}</span>
                        {sp && (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(sp.status)}`}>
                            {formatStatusLabel(sp.status)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-600">
                        <span>{done} / {total} completed</span>
                        <span className="font-semibold text-slate-900 tabular-nums">{pct}%</span>
                      </div>
                    </button>

                    {!collapsed && (
                      <div className="divide-y divide-slate-100">
                        {total === 0 ? (
                          <div className="px-5 py-6 text-xs text-slate-400 text-center">No checklist items in this stage.</div>
                        ) : (
                          <>
                            {stDocs.map((doc) => (
                              <div key={doc.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-0.5">
                                  <div className="text-sm font-medium text-slate-900">{doc.documentName}</div>
                                  <div className="text-xs text-slate-500">
                                    Document · Assigned to: {doc.status === 'UPLOADED' ? 'HR' : 'Employee'}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(doc.status)}`}>
                                    {formatStatusLabel(doc.status)}
                                  </span>
                                  {doc.hasFile && doc.status !== 'APPROVED' && hasPerm('onboarding.documents.approve') && (
                                    <button
                                      type="button"
                                      onClick={() => void handleApproveDoc(doc.id)}
                                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                                    >
                                      Approve
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                            {stTasks.map((t) => (
                              <div key={t.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-0.5">
                                  <div className="text-sm font-medium text-slate-900">{t.title}</div>
                                  <div className="text-xs text-slate-500">
                                    Task · Assigned to: {t.assignedToName || formatStatusLabel(t.assignedToType || t.assignedDepartment)}
                                    {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(t.overdue ? 'OVERDUE' : t.status)}`}>
                                    {t.overdue ? 'Overdue' : formatStatusLabel(t.status)}
                                  </span>
                                  {t.status !== 'COMPLETED' && (canEdit || t.approvalRequired) && (
                                    <button
                                      type="button"
                                      disabled={!isAccountActivated}
                                      title={!isAccountActivated ? 'Activate employee account first' : undefined}
                                      onClick={() => void (t.approvalRequired && !t.approvedAt ? handleApproveTask(t.id) : handleTaskStatus(t, 'COMPLETED'))}
                                      className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                      {t.approvalRequired && !t.approvedAt ? 'Approve' : 'Complete'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* PHASE 7 — DOCUMENTS & AGREEMENTS */}
          {activeSection === 'documents' && (
            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Required Documents</h2>
                    <p className="text-xs text-slate-500">Verify uploaded documents, request re-uploads, or add extra required documents for this employee.</p>
                  </div>
                  {(hasPerm('onboarding.documents.create') || hasPerm('onboarding.hires.edit')) && (
                    <button
                      type="button"
                      onClick={() => setShowReqDoc((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Required Document
                    </button>
                  )}
                </div>
                {showReqDoc && (
                  <form onSubmit={(e) => void handleRequestExtraDoc(e)} className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs items-center">
                    <select value={reqDocCategory} onChange={(e) => setReqDocCategory(e.target.value)} className="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                      <option value="IDENTITY_PROOF">Identity Proof</option>
                      <option value="EDUCATION">Education</option>
                      <option value="EXPERIENCE">Experience / Relieving</option>
                      <option value="BANK_PAYROLL">Bank / Payroll</option>
                      <option value="OTHER">Other Document</option>
                    </select>
                    <input
                      required
                      value={reqDocName}
                      onChange={(e) => setReqDocName(e.target.value)}
                      placeholder="Document name (e.g. Relieving Letter, Medical Certificate)"
                      className="sm:col-span-4 rounded-lg border border-slate-200 px-3 py-2 bg-white"
                    />
                    <select value={reqDocStageId || stages[0]?.id || ''} onChange={(e) => setReqDocStageId(e.target.value)} className="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                      {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                    <div className="sm:col-span-2 flex gap-1.5 justify-end">
                      <button type="button" onClick={() => setShowReqDoc(false)} className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white">Cancel</button>
                      <button type="submit" className="px-3 py-2 rounded-lg bg-indigo-600 text-white font-medium">Add</button>
                    </div>
                  </form>
                )}
                <div className="divide-y divide-slate-100">
                  {documents.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">No documents configured for this onboarding profile.</div>
                  ) : (
                    documents.map((doc) => (
                      <div key={doc.id} className="p-5 space-y-3">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">{doc.documentName}</span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]">
                                {formatStatusLabel(doc.category)}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {doc.fileName ? `File: ${doc.fileName}` : 'No file uploaded yet'}
                              {doc.uploadedAt ? ` · Uploaded ${new Date(doc.uploadedAt).toLocaleDateString()}` : ''}
                            </div>
                            {doc.rejectionReason && (
                              <div className="text-xs text-rose-600 font-medium">
                                Rejection reason: {doc.rejectionReason}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(doc.status)}`}>
                              {formatStatusLabel(doc.status)}
                            </span>
                            {doc.hasFile && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleViewDoc(doc)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void platformApi
                                      .downloadOnboardingDocument(doc.id)
                                      .then((b) => triggerBlobDownload(b, doc.fileName || 'document.pdf'))
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <Download className="h-3.5 w-3.5" /> Download
                                </button>
                              </>
                            )}
                            {hasPerm('onboarding.documents.create') && (
                              <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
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
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                                >
                                  <ShieldCheck className="h-3.5 w-3.5" /> Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setRejectDocId(doc.id); setRejectMode('REUPLOAD_REQUESTED'); setRejectReason(''); }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 text-xs font-medium hover:bg-amber-100"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" /> Re-upload
                                </button>
                                <button
                                  type="button"
                                  onClick={() => { setRejectDocId(doc.id); setRejectMode('REJECTED'); setRejectReason(''); }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {rejectDocId === doc.id && (
                          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                            <input
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder={`Enter required reason to ${rejectMode === 'REJECTED' ? 'reject' : 'request re-upload'}...`}
                              className="flex-1 min-w-[240px] rounded-lg border border-rose-300 px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void handleRejectDocSubmit()}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectDocId(null)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Agreements & Policies */}
              {hasPerm('onboarding.agreements.view') && (
                <div className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <FileSignature className="h-4 w-4 text-indigo-600" />
                      <div>
                        <h2 className="text-base font-semibold text-slate-900">Agreements & Policies</h2>
                        <p className="text-xs text-slate-500">Track assigned agreements and download signed receipts.</p>
                      </div>
                    </div>
                    {hasPerm('onboarding.agreements.assign') && agreements.length > 0 && (
                      <div className="flex items-center gap-2">
                        <select
                          value={assignAgrId}
                          onChange={(e) => setAssignAgrId(e.target.value)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white"
                        >
                          {agreements.map((a) => (
                            <option key={a.id} value={a.id}>{a.title} (v{a.version})</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleAssignAgreement()}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                        >
                          Assign Agreement
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {signatures.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">No agreements assigned yet.</div>
                    ) : (
                      signatures.map((sig) => (
                        <div key={sig.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium text-slate-900">{sig.agreementTitle}</div>
                            <div className="text-xs text-slate-500">
                              {formatStatusLabel(sig.agreementType)} · v{sig.agreementVersion}
                              {sig.signedAt ? ` · Signed ${new Date(sig.signedAt).toLocaleDateString()}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(sig.status)}`}>
                              {formatStatusLabel(sig.status)}
                            </span>
                            {sig.status === 'SIGNED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void platformApi
                                    .downloadSignedAgreement(sig.id)
                                    .then((b) => triggerBlobDownload(b, `${sig.agreementTitle}_Signed.txt`))
                                }
                                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                              >
                                Receipt
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PHASE 8 — TASKS */}
          {activeSection === 'tasks' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={taskStatusFilter}
                    onChange={(e) => setTaskStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                  <select
                    value={taskStageFilter}
                    onChange={(e) => setTaskStageFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="">All Stages</option>
                    {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select
                    value={taskAssigneeFilter}
                    onChange={(e) => setTaskAssigneeFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="">All Assignees</option>
                    <option value="EMPLOYEE">Employee</option>
                    <option value="HR">HR</option>
                    <option value="IT_ADMIN">IT / Admin</option>
                    <option value="REPORTING_MANAGER">Manager</option>
                  </select>
                </div>
                {hasPerm('onboarding.tasks.create') && (
                  <button
                    type="button"
                    onClick={() => setShowAddTask((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Task
                  </button>
                )}
              </div>

              {showAddTask && (
                <form onSubmit={(e) => void handleAddTask(e)} className="bg-white p-5 rounded-xl border border-slate-200/90 grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <input
                    required
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Task name *"
                    className="sm:col-span-4 rounded-lg border border-slate-200 px-3 py-2"
                  />
                  <input
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder="Description..."
                    className="sm:col-span-4 rounded-lg border border-slate-200 px-3 py-2"
                  />
                  <select
                    value={newTaskStageId}
                    onChange={(e) => setNewTaskStageId(e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
                  >
                    {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select
                    value={newTaskAssignedType}
                    onChange={(e) => setNewTaskAssignedType(e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-slate-200 px-2.5 py-2 bg-white"
                  >
                    <option value="EMPLOYEE">Employee</option>
                    <option value="HR">HR</option>
                    <option value="IT_ADMIN">IT / Admin</option>
                    <option value="REPORTING_MANAGER">Manager</option>
                  </select>
                  <input
                    type="date"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-3 py-2"
                  />
                  <label className="sm:col-span-3 flex items-center gap-2 text-slate-700">
                    <input type="checkbox" checked={newTaskApproval} onChange={(e) => setNewTaskApproval(e.target.checked)} />
                    Requires Approval
                  </label>
                  <div className="sm:col-span-6 flex justify-end gap-2">
                    <button type="button" onClick={() => setShowAddTask(false)} className="px-3 py-2 rounded-lg border border-slate-200">Cancel</button>
                    <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium">Create Task</button>
                  </div>
                </form>
              )}

              <div className="bg-white rounded-xl border border-slate-200/90 divide-y divide-slate-100">
                {filteredTasks.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">No tasks match your filters.</div>
                ) : (
                  filteredTasks.map((t) => (
                    <div key={t.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium text-slate-900">{t.title}</div>
                        {t.description && <div className="text-xs text-slate-500">{t.description}</div>}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                          <span>Stage: {t.stageName || formatStatusLabel(t.stage)}</span>
                          <span>Assigned: {t.assignedToName || formatStatusLabel(t.assignedToType || t.assignedDepartment)}</span>
                          {t.dueDate && (
                            <span className={`inline-flex items-center gap-1 ${t.overdue ? 'text-rose-600 font-medium' : ''}`}>
                              <Clock className="h-3 w-3" /> Due {t.dueDate}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(t.overdue ? 'OVERDUE' : t.status)}`}>
                          {t.overdue ? 'Overdue' : formatStatusLabel(t.status)}
                        </span>
                        {t.status !== 'COMPLETED' && canEdit && (
                          <button
                            type="button"
                            disabled={!isAccountActivated}
                            title={!isAccountActivated ? 'Activate employee account first' : undefined}
                            onClick={() => void (t.approvalRequired && !t.approvedAt ? handleApproveTask(t.id) : handleTaskStatus(t, 'COMPLETED'))}
                            className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {t.approvalRequired && !t.approvedAt ? 'Approve' : 'Complete'}
                          </button>
                        )}
                        {hasPerm('onboarding.tasks.delete') && (
                          <button
                            type="button"
                            onClick={() => setDeletingTaskId(t.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* PHASE 9 — IT & PAYROLL */}
          {activeSection === 'allocated-assets' && (
            <EmployeeAllocatedAssetsCard
              employeeId={record.employeeId}
              employeeEmail={record.officialEmail || record.candidateEmail}
              canAllocate={hasPerm('assets.allocate') || hasPerm('assets.manage')}
              onNotify={(type, text) => notify(type, text)}
            />
          )}

          {activeSection === 'it-payroll' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {hasPerm('onboarding.it.view') && (
                <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
                  {(() => {
                    const isItSaved = Boolean(
                      itProv &&
                        (itProv.corporateEmail ||
                          itProv.emailStatus === 'PROVISIONED' ||
                          itProv.ssoStatus === 'PROVISIONED' ||
                          itProv.idCardStatus === 'ISSUED')
                    );
                    const itFormEditable = editingIt || !isItSaved;
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Laptop className="h-4 w-4 text-indigo-600" />
                            <div>
                              <h2 className="text-base font-semibold text-slate-900">IT &amp; Assets</h2>
                              {isItSaved && (
                                <span className="inline-flex items-center mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Saved &amp; Configured
                                </span>
                              )}
                            </div>
                          </div>
                          {hasPerm('onboarding.it.edit') && (
                            <div className="flex items-center gap-2">
                              {isItSaved && !editingIt ? (
                                <button
                                  type="button"
                                  onClick={() => setEditingIt(true)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                                >
                                  Edit
                                </button>
                              ) : (
                                <>
                                  {isItSaved && (
                                    <button
                                      type="button"
                                      onClick={() => setEditingIt(false)}
                                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                                    >
                                      Cancel
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveIT()}
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                                  >
                                    {isItSaved ? 'Save Changes' : 'Save IT Setup'}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <label className="space-y-1 sm:col-span-2">
                            <span className="font-medium text-slate-600">Company Email</span>
                            <input
                              disabled={!itFormEditable}
                              value={itEmail}
                              onChange={(e) => setItEmail(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="font-medium text-slate-600">Email Status</span>
                            <select
                              disabled={!itFormEditable}
                              value={itEmailStatus}
                              onChange={(e) => setItEmailStatus(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white disabled:bg-slate-50 disabled:text-slate-700"
                            >
                              <option value="PENDING">Pending</option>
                              <option value="PROVISIONED">Provisioned</option>
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="font-medium text-slate-600">System / SSO Access</span>
                            <select
                              disabled={!itFormEditable}
                              value={itSsoStatus}
                              onChange={(e) => setItSsoStatus(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white disabled:bg-slate-50 disabled:text-slate-700"
                            >
                              <option value="PENDING">Pending</option>
                              <option value="PROVISIONED">Provisioned</option>
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="font-medium text-slate-600">ID Card</span>
                            <select
                              disabled={!itFormEditable}
                              value={itIdCardStatus}
                              onChange={(e) => setItIdCardStatus(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 bg-white disabled:bg-slate-50 disabled:text-slate-700"
                            >
                              <option value="PENDING">Pending</option>
                              <option value="ISSUED">Issued</option>
                            </select>
                          </label>
                          <div className="flex items-end text-xs text-slate-500">
                            Current IT Status: <strong className="ml-1 text-slate-800">{formatStatusLabel(itProv?.emailStatus || 'PENDING')}</strong>
                          </div>
                        </div>
                      </>
                    );
                  })()}

                  <div className="pt-3 border-t border-slate-100 space-y-3">
                    <div className="text-xs font-semibold text-slate-700">Allocated Assets ({assets.length})</div>
                    {(hasPerm('onboarding.it.create') || hasPerm('onboarding.it.assign')) && (
                      <form onSubmit={(e) => void handleAllocateAsset(e)} className="space-y-3 text-xs">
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
                          <button type="submit" disabled={!newAssetId} className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-medium disabled:opacity-50">
                            {reserveNewAsset ? 'Reserve Asset' : 'Allocate Asset'}
                          </button>
                        </div>
                      </form>
                    )}
                    {assets.length === 0 ? (
                      <div className="text-xs text-slate-400">No assets allocated yet.</div>
                    ) : (
                      <div className="divide-y divide-slate-100 text-xs">
                        {assets.map((a) => (
                          <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                            <span>
                              <strong>{formatStatusLabel(a.assetType)}</strong> · {a.assetName}
                              {a.assetTag ? ` (${a.assetTag})` : ''}
                              {a.serialNumber ? ` · S/N: ${a.serialNumber}` : ''}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(a.status)}`}>{formatStatusLabel(a.status)}</span>
                              {hasPerm('onboarding.it.edit') && a.status !== 'RETURNED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void platformApi
                                      .updateAssetStatus(a.id, { status: 'RETURNED', conditionAtReturn: 'GOOD' })
                                      .then((updated) => {
                                        setAssets((prev) => prev.map((item) => (item.id === a.id ? updated : item)));
                                        setAssetSelectorKey((k) => k + 1);
                                        notify('success', 'Asset returned and availability synchronized');
                                      })
                                  }
                                  className="px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium"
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
                </div>
              )}

              {hasPerm('onboarding.payroll.view') && (
                <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-indigo-600" />
                      <div>
                        <h2 className="text-base font-semibold text-slate-900">Payroll & Bank</h2>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(payroll?.status || 'PENDING')}`}>
                          {formatStatusLabel(payroll?.status || 'PENDING')}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {hasPerm('onboarding.payroll.edit') && !editingPayroll && (
                        <button type="button" onClick={() => setEditingPayroll(true)} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50">
                          Edit
                        </button>
                      )}
                      {hasPerm('onboarding.payroll.edit') && editingPayroll && (
                        <>
                          <button type="button" onClick={() => setEditingPayroll(false)} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50">
                            Cancel
                          </button>
                          <button type="button" onClick={() => void handleSavePayroll()} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700">
                            Save
                          </button>
                        </>
                      )}
                      {hasPerm('onboarding.payroll.approve') && payroll?.status !== 'VERIFIED' && (() => {
                        const bankSubmitted = Boolean(
                          payroll?.bankName &&
                          payroll?.accountHolderName &&
                          payroll?.accountNumberMasked &&
                          payroll?.ifscOrRoutingCode &&
                          payroll?.status !== 'PENDING'
                        );
                        return (
                          <>
                            <button
                              type="button"
                              disabled={!bankSubmitted}
                              title={bankSubmitted ? 'Verify and approve submitted bank details' : 'Waiting for employee to submit bank details'}
                              onClick={() => void handleReviewPayroll('VERIFIED')}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                bankSubmitted
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Verify &amp; Approve
                            </button>
                            <button
                              type="button"
                              disabled={!bankSubmitted}
                              title={bankSubmitted ? 'Request correction' : 'Waiting for employee to submit bank details'}
                              onClick={() => setBankRejectMode('CORRECTION_REQUIRED')}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                bankSubmitted
                                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Request Correction
                            </button>
                            <button
                              type="button"
                              disabled={!bankSubmitted}
                              title={bankSubmitted ? 'Reject bank details' : 'Waiting for employee to submit bank details'}
                              onClick={() => setBankRejectMode('REJECTED')}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                bankSubmitted
                                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Reject
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  {bankRejectMode && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 flex flex-wrap items-center gap-2 text-xs">
                      <input
                        value={bankRejectReason}
                        onChange={(e) => setBankRejectReason(e.target.value)}
                        placeholder={`Enter reason for ${bankRejectMode === 'REJECTED' ? 'rejection' : 'correction request'}...`}
                        className="flex-1 min-w-[200px] rounded-lg border border-rose-300 bg-white px-3 py-1.5"
                      />
                      <button type="button" onClick={() => void handleReviewPayroll(bankRejectMode, bankRejectReason)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-medium">
                        Confirm
                      </button>
                      <button type="button" onClick={() => { setBankRejectMode(null); setBankRejectReason(''); }} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
                        Cancel
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Bank Name</span>
                      <input disabled={!editingPayroll} value={payBankName} onChange={(e) => setPayBankName(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Account Holder</span>
                      <input disabled={!editingPayroll} value={payAccHolder} onChange={(e) => setPayAccHolder(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Account Number (Masked)</span>
                      <input disabled value={payroll?.accountNumberMasked || 'Not submitted'} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700 font-mono" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Branch Name</span>
                      <input disabled={!editingPayroll} value={payBranch || payroll?.branchName || ''} onChange={(e) => setPayBranch(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">IFSC / Routing Code</span>
                      <input disabled={!editingPayroll} value={payIfsc} onChange={(e) => setPayIfsc(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">PAN Information</span>
                      <input disabled={!editingPayroll} value={payPan} onChange={(e) => setPayPan(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">PF / UAN</span>
                      <input disabled={!editingPayroll} value={payPf} onChange={(e) => setPayPf(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-600">Tax Regime / Declarations</span>
                      <input disabled={!editingPayroll} value={payTaxRegime} onChange={(e) => setPayTaxRegime(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 disabled:bg-slate-50 disabled:text-slate-700" />
                    </label>
                  </div>
                  {bankChangeRequests.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="text-xs font-semibold text-slate-700">Bank Change Requests</div>
                      {bankChangeRequests.map((cr) => (
                        <div key={cr.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-medium text-slate-900">{cr.reason}</div>
                            <div className="text-[11px] text-slate-500">
                              Requested {new Date(cr.createdAt).toLocaleString()} · Status: <strong>{cr.status}</strong>
                            </div>
                          </div>
                          {cr.status === 'PENDING' && hasPerm('onboarding.payroll.approve') && (
                            <div className="flex gap-1.5">
                              <button type="button" onClick={() => void handleReviewBankChange(cr.id, 'APPROVED')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700">
                                Approve Change
                              </button>
                              <button type="button" onClick={() => void handleReviewBankChange(cr.id, 'REJECTED')} className="px-2.5 py-1 rounded bg-rose-600 text-white font-medium hover:bg-rose-700">
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {bankHistory.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700">Verification Audit History</div>
                      {bankHistory.slice(0, 6).map((h) => (
                        <div key={h.id} className="text-[11px] text-slate-500 flex items-center justify-between border-b border-slate-100 pb-1">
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
            </div>
          )}

          {/* PHASE 10 — MANAGER & TRAINING */}
          {activeSection === 'manager-training' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">Manager Onboarding</h2>
                <div className="text-xs text-slate-600">
                  Reporting Manager: <strong className="text-slate-900">{record.reportingManagerName || 'Unassigned'}</strong>
                </div>
                <div className="divide-y divide-slate-100">
                  {record.tasks.filter((t) => t.assignedToType === 'REPORTING_MANAGER' || t.assignedDepartment === 'REPORTING_MANAGER').length === 0 ? (
                    <div className="py-6 text-xs text-slate-400">No manager-assigned onboarding activities yet.</div>
                  ) : (
                    record.tasks
                      .filter((t) => t.assignedToType === 'REPORTING_MANAGER' || t.assignedDepartment === 'REPORTING_MANAGER')
                      .map((t) => (
                        <div key={t.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-medium text-slate-900">{t.title}</div>
                            {t.dueDate && <div className="text-slate-500">Due {t.dueDate}</div>}
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(t.status)}`}>
                            {formatStatusLabel(t.status)}
                          </span>
                        </div>
                      ))
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">Orientation &amp; Training</h2>
                  {(hasPerm('onboarding.orientation.manage') || canEdit) && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setShowAddSession((v) => !v)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Orientation Session
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddTraining((v) => !v)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
                      >
                        <Plus className="h-3.5 w-3.5" /> Assign Training
                      </button>
                    </div>
                  )}
                </div>

                {showAddSession && (
                  <form onSubmit={(e) => void handleCreateOrientationSession(e)} className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3 text-xs">
                    <div className="font-semibold text-slate-900">Schedule Orientation Session</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input required value={sessTitle} onChange={(e) => setSessTitle(e.target.value)} placeholder="Session Title *" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <select value={sessType} onChange={(e) => setSessType(e.target.value as typeof sessType)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                        <option value="DAY_1_ORIENTATION">Day 1 Orientation</option>
                        <option value="COMPANY_INTRO">Company Intro</option>
                        <option value="POLICY_INTRO">Policy Intro</option>
                        <option value="DEPARTMENT_INTRO">Department Intro</option>
                        <option value="MANAGER_INTRO">Manager Intro</option>
                        <option value="TRAINING">Training Session</option>
                      </select>
                      <input type="datetime-local" value={sessAt} onChange={(e) => setSessAt(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <input type="number" min={15} value={sessDuration} onChange={(e) => setSessDuration(e.target.value)} placeholder="Duration (minutes)" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <input value={sessMeetingLink} onChange={(e) => setSessMeetingLink(e.target.value)} placeholder="Meeting Link (https://...)" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <input value={sessMaterialsUrl} onChange={(e) => setSessMaterialsUrl(e.target.value)} placeholder="Materials / Deck URL (https://...)" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <input value={sessLocation} onChange={(e) => setSessLocation(e.target.value)} placeholder="Location / Room (optional)" className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <textarea rows={2} value={sessDesc} onChange={(e) => setSessDesc(e.target.value)} placeholder="Agenda / Notes (optional)" className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowAddSession(false)} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white">Cancel</button>
                      <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Save Session</button>
                    </div>
                  </form>
                )}

                {showAddTraining && (
                  <form onSubmit={(e) => void handleCreateTraining(e)} className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3 text-xs">
                    <div className="font-semibold text-slate-900">Assign Training / Material</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input required value={trTitle} onChange={(e) => setTrTitle(e.target.value)} placeholder="Training Title *" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <input type="date" value={trDueDate} onChange={(e) => setTrDueDate(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <input value={trMaterialUrl} onChange={(e) => setTrMaterialUrl(e.target.value)} placeholder="Training Link / Material URL (https://...)" className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                      <textarea rows={2} value={trDesc} onChange={(e) => setTrDesc(e.target.value)} placeholder="Instructions / Description (optional)" className="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5" />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowAddTraining(false)} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white">Cancel</button>
                      <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Assign Training</button>
                    </div>
                  </form>
                )}

                <div className="space-y-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700 mb-1">Orientation Sessions ({sessions.length})</div>
                    {sessions.length === 0 ? (
                      <div className="text-slate-400">No orientation sessions scheduled.</div>
                    ) : (
                      sessions.map((s) => (
                        <div key={s.id} className="py-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-medium text-slate-900">
                              {s.title} {s.scheduledAt ? `· ${new Date(s.scheduledAt).toLocaleString()}` : ''}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-3 mt-0.5">
                              {s.meetingLink && (
                                <a href={s.meetingLink} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                                  Meeting Link
                                </a>
                              )}
                              {s.materialsUrl && (
                                <a href={s.materialsUrl} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
                                  Materials
                                </a>
                              )}
                              {s.location && <span>Location: {s.location}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(s.status)}`}>{formatStatusLabel(s.status)}</span>
                            {hasPerm('onboarding.orientation.edit') && s.status !== 'COMPLETED' && s.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => void handleCompleteOrientation(s.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700"
                              >
                                Mark Completed
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="pt-2 border-t border-slate-100">
                    <div className="font-semibold text-slate-700 mb-1">Training Assignments ({trainings.length})</div>
                    {trainings.length === 0 ? (
                      <div className="text-slate-400">No training assignments yet.</div>
                    ) : (
                      trainings.map((tr) => (
                        <div key={tr.id} className="py-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-medium text-slate-900">
                              {tr.title} {tr.dueDate ? `· Due ${tr.dueDate}` : ''}
                            </div>
                            {tr.materialUrl && (
                              <a href={tr.materialUrl} target="_blank" rel="noreferrer" className="text-[11px] text-indigo-600 hover:underline">
                                Open Training Material
                              </a>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(tr.status)}`}>{formatStatusLabel(tr.status)}</span>
                            {hasPerm('onboarding.orientation.edit') && tr.status !== 'COMPLETED' && tr.status !== 'VERIFIED' && tr.status !== 'APPROVED' && (
                              <button
                                type="button"
                                onClick={() => void handleCompleteTraining(tr.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700"
                              >
                                Mark Completed
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PHASE 11 — ACTIVITY HISTORY */}
          {activeSection === 'history' && (
            <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-5">Activity History</h2>
              {history.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">No activity recorded yet.</div>
              ) : (
                <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                  {history.map((log) => (
                    <div key={log.id} className="relative">
                      <span className="absolute -left-6 top-1 h-5 w-5 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                      </span>
                      <div className="text-sm font-medium text-slate-900">{formatStatusLabel(log.action)}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{log.details}</div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {log.actorEmail || 'System'} · {new Date(log.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Inline Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="text-sm font-semibold text-slate-900 truncate">{previewDoc.name}</div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  download={previewDoc.name}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-4">
              {previewDoc.contentType.startsWith('image/') ? (
                <img src={previewDoc.url} alt={previewDoc.name} className="max-w-full max-h-full object-contain rounded shadow" />
              ) : previewDoc.contentType.includes('pdf') ? (
                <iframe title={previewDoc.name} src={previewDoc.url} className="w-full h-full rounded bg-white border border-slate-200" />
              ) : (
                <div className="text-center space-y-3 bg-white p-8 rounded-xl border border-slate-200">
                  <FileText className="h-10 w-10 text-slate-400 mx-auto" />
                  <div className="text-sm font-medium text-slate-800">Inline preview is available for PDF and image files.</div>
                  <a
                    href={previewDoc.url}
                    download={previewDoc.name}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                  >
                    <Download className="h-3.5 w-3.5" /> Download {previewDoc.name}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Details Modal */}
      {showEditDetails && record && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSaveDetails(e)} className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">Edit Employee Details</h3>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Joining Date</span>
                <input type="date" value={editStartDate} onChange={(e) => setEditStartDate(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Department</span>
                <select value={editDeptId} onChange={(e) => setEditDeptId(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white">
                  <option value="">-- Unassigned --</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Onboarding Template</span>
                <select
                  value={editTemplateId}
                  onChange={(e) => setEditTemplateId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Company Default</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}{t.defaultTemplate ? ' (Default)' : ''}
                    </option>
                  ))}
                </select>
                <span className="block text-[11px] text-slate-500">
                  Changing the template applies its stages and generates any new template tasks for this employee.
                </span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowEditDetails(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700">Save</button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deletingTaskId)}
        title="Delete Onboarding Task"
        message="Are you sure you want to delete this onboarding task?"
        confirmLabel="Confirm Delete"
        busy={deletingTaskBusy}
        onCancel={() => setDeletingTaskId(null)}
        onConfirm={() => {
          if (deletingTaskId) void handleDeleteTask(deletingTaskId);
        }}
      />
    </AppShell>
  );
};
