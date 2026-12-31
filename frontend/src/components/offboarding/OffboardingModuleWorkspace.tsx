import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Download,
  IndianRupee,
  Laptop,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  UserMinus,
  XCircle,
  Pencil,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { offboardingApi } from '../../api/offboardingApi';
import { ResignationWorkspacePanel } from './ResignationWorkspacePanel';
import type { AssetCondition } from '../../types/assets';
import type {
  AssetClearanceDashboard,
  AssetClearanceStatus,
  AssetReturnStatus,
  ExitDocumentType,
  ExitInterviewStatus,
  ExitType,
  OffboardingAssetRecovery,
  OffboardingAssetReturn,
  OffboardingCase,
  OffboardingCategory,
  OffboardingChecklistTemplateItem,
  OffboardingDashboard,
  OffboardingDepartment,
  OffboardingEmployeePrefill,
  OffboardingStatus,
  OffboardingTask,
  OffboardingTaskStatus,
  PayrollRecordOption,
  RecoveryMethod,
} from '../../types/offboarding';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  activeTab: string;
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onNavigateTab: (tab: string) => void;
}

const CATEGORY_LABELS: Record<OffboardingCategory, string> = {
  ASSET_RETURN: '1. Asset Return',
  DOCUMENT_PROPERTY: '2. Document & Company Property',
  DEPARTMENT_CLEARANCE: '3. Department Clearance',
  IT_SECURITY: '4. IT & Security Clearance',
  HR_ADMIN: '5. HR & Administration',
  FINANCE_PAYROLL: '6. Finance & Payroll',
};

const DEPARTMENTS: OffboardingDepartment[] = [
  'HR',
  'IT',
  'FINANCE',
  'ASSET_MANAGER',
  'REPORTING_MANAGER',
  'DEPARTMENT',
  'EMPLOYEE',
];

export const OffboardingModuleWorkspace: React.FC<Props> = ({
  activeTab,
  hasPerm,
  onNotify,
  onNavigateTab,
}) => {
  const canManageCases = hasPerm('offboarding.cases.manage');
  const canApproveTasks = hasPerm('offboarding.tasks.approve') || canManageCases;
  const canManageAssets = hasPerm('offboarding.assets.manage') || hasPerm('offboarding.assets.inspect') || canManageCases || hasPerm('assets.manage');
  const canManageRecovery = hasPerm('offboarding.recovery.manage') || canManageCases;
  const canManageSettlement = hasPerm('offboarding.settlement.manage') || canManageCases;
  const canManageInterview = hasPerm('offboarding.interview.manage') || canManageCases;
  const canManageSettings = hasPerm('offboarding.settings.manage');

  // Dynamic Exit Document Upload / Replace / Delete state
  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [docReplacingId, setDocReplacingId] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('General');
  const [docDescription, setDocDescription] = useState('');
  const [docUploadDate, setDocUploadDate] = useState(new Date().toISOString().slice(0, 10));
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docSaving, setDocSaving] = useState(false);
  const [docDeleteTarget, setDocDeleteTarget] = useState<{ id: string; title: string } | null>(null);

  const [dashboard, setDashboard] = useState<OffboardingDashboard | null>(null);
  const [assetDashboard, setAssetDashboard] = useState<AssetClearanceDashboard | null>(null);
  const [acFilterReturnStatus, setAcFilterReturnStatus] = useState<'' | AssetReturnStatus>('');
  const [acFilterCondition, setAcFilterCondition] = useState<'' | AssetCondition>('');
  const [acFilterClearance, setAcFilterClearance] = useState<'' | AssetClearanceStatus>('');
  const [acSearch, setAcSearch] = useState('');
  const [cases, setCases] = useState<OffboardingCase[]>([]);
  const [eligibleEmployees, setEligibleEmployees] = useState<OffboardingEmployeePrefill[]>([]);
  const [myTasks, setMyTasks] = useState<OffboardingTask[]>([]);
  const [myCase, setMyCase] = useState<OffboardingCase | null>(null);
  const [expandedTaskCases, setExpandedTaskCases] = useState<Record<string, boolean>>({});
  const [templates, setTemplates] = useState<OffboardingChecklistTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters for cases
  const [fDept, setFDept] = useState('');
  const [fEmp, setFEmp] = useState('');
  const [fExitType, setFExitType] = useState<'' | ExitType>('');
  const [fStatus, setFStatus] = useState<'' | OffboardingStatus>('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');

  // Initiate Modal (Non-Resignation Exception Exit)
  const [initiateOpen, setInitiateOpen] = useState(false);
  const [selMembershipId, setSelMembershipId] = useState('');
  const [empSearch, setEmpSearch] = useState('');
  const [iExitType, setIExitType] = useState<ExitType>('TERMINATION');
  const [iExitReason, setIExitReason] = useState('');
  const [iExceptionReason, setIExceptionReason] = useState('');
  const [iResigDate, setIResigDate] = useState('');
  const [iProposedLwd, setIProposedLwd] = useState('');
  const [iNoticeDays, setINoticeDays] = useState('30');
  const [iNoticeNotes, setINoticeNotes] = useState('');
  const [iHrRemarks, setIHrRemarks] = useState('');

  // Selected Case Detail Modal
  const [selectedCase, setSelectedCase] = useState<OffboardingCase | null>(null);
  const [caseTab, setCaseTab] = useState<'checklist' | 'assets' | 'recovery' | 'interview' | 'overview'>('checklist');
  const [blockersExpanded, setBlockersExpanded] = useState(false);
  const [completeModal, setCompleteModal] = useState(false);
  const [compActualLwd, setCompActualLwd] = useState('');
  const [compRemarks, setCompRemarks] = useState('');

  // Custom task modal inside case
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<OffboardingCategory>('HR_ADMIN');
  const [newTaskDept, setNewTaskDept] = useState<OffboardingDepartment>('HR');
  const [newTaskMandatory, setNewTaskMandatory] = useState(true);
  const [newTaskApproval, setNewTaskApproval] = useState(false);

  // Reject task modal
  const [rejectTask, setRejectTask] = useState<OffboardingTask | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');

  // Asset return & inspection modal
  const [editingAssetReturn, setEditingAssetReturn] = useState<OffboardingAssetReturn | null>(null);
  const [arStatus, setArStatus] = useState<AssetReturnStatus>('RETURNED');
  const [arDate, setArDate] = useState(new Date().toISOString().slice(0, 10));
  const [arCondition, setArCondition] = useState<AssetCondition>('GOOD');
  const [arRemarks, setArRemarks] = useState('');
  const [arDamageDesc, setArDamageDesc] = useState('');
  const [arRepairCost, setArRepairCost] = useState('');
  const [arRecoveryAmt, setArRecoveryAmt] = useState('');
  const [arEvidenceFile, setArEvidenceFile] = useState<File | null>(null);
  const [arConfirmStep, setArConfirmStep] = useState(false);

  // Employee handover modal
  const [handoverAsset, setHandoverAsset] = useState<OffboardingAssetReturn | null>(null);
  const [handoverNotes, setHandoverNotes] = useState('');
  const [handoverFile, setHandoverFile] = useState<File | null>(null);

  // Recovery approval & settlement modals
  const [approvingRecovery, setApprovingRecovery] = useState<OffboardingAssetRecovery | null>(null);
  const [recApproveAmt, setRecApproveAmt] = useState('');
  const [recApproveNotes, setRecApproveNotes] = useState('');
  const [settlingRecovery, setSettlingRecovery] = useState<OffboardingAssetRecovery | null>(null);
  const [recSettleMethod, setRecSettleMethod] = useState<RecoveryMethod>('DIRECT_PAYMENT');
  const [recSettleRef, setRecSettleRef] = useState('');
  const [recSettleDate, setRecSettleDate] = useState(new Date().toISOString().slice(0, 10));
  const [recSettleNotes, setRecSettleNotes] = useState('');
  const [recPayrollRecordId, setRecPayrollRecordId] = useState('');
  const [payrollOptions, setPayrollOptions] = useState<PayrollRecordOption[]>([]);

  // Asset clearance approval modal
  const [clearanceConfirmOpen, setClearanceConfirmOpen] = useState(false);
  const [clearanceRemarks, setClearanceRemarks] = useState('');

  // Notice period adjustment modal
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeAction, setNoticeAction] = useState('EXTEND_LWD');
  const [noticeNewLwd, setNoticeNewLwd] = useState('');
  const [noticeBuyout, setNoticeBuyout] = useState('');
  const [noticeReason, setNoticeReason] = useState('');

  // Final Settlement form
  const [fsOutstanding, setFsOutstanding] = useState('');
  const [fsUnpaid, setFsUnpaid] = useState('');
  const [fsLeaveEnc, setFsLeaveEnc] = useState('');
  const [fsReimb, setFsReimb] = useState('');
  const [fsOtherRec, setFsOtherRec] = useState('');
  const [fsDeduct, setFsDeduct] = useState('');
  const [fsRemarks, setFsRemarks] = useState('');
  const [fsPayDate, setFsPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [fsPayRef, setFsPayRef] = useState('');

  // Exit Interview form
  const [eiReason, setEiReason] = useState('');
  const [eiRating, setEiRating] = useState('8');
  const [eiFeedback, setEiFeedback] = useState('');
  const [eiConfidential, setEiConfidential] = useState('');
  const [eiStatus, setEiStatus] = useState<ExitInterviewStatus>('COMPLETED');

  // Checklist Settings form
  const [editingTpl, setEditingTpl] = useState<OffboardingChecklistTemplateItem | null>(null);
  const [tplCat, setTplCat] = useState<OffboardingCategory>('HR_ADMIN');
  const [tplTitle, setTplTitle] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplDept, setTplDept] = useState<OffboardingDepartment>('HR');
  const [tplMandatory, setTplMandatory] = useState(true);
  const [tplApproval, setTplApproval] = useState(false);
  const [tplDueDays, setTplDueDays] = useState('0');
  const [tplEnabled, setTplEnabled] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'offboarding.dashboard') {
        const [d, cs, acd] = await Promise.all([
          offboardingApi.getDashboard(),
          offboardingApi.listCases(),
          offboardingApi.getAssetClearanceDashboard({
            returnStatus: acFilterReturnStatus || undefined,
            condition: acFilterCondition || undefined,
            clearanceStatus: acFilterClearance || undefined,
            search: acSearch.trim() || undefined,
          }).catch(() => null),
        ]);
        setDashboard(d);
        setCases(cs);
        setAssetDashboard(acd);
      } else if (activeTab === 'offboarding.cases') {
        const [cs, emps] = await Promise.all([
          offboardingApi.listCases({
            department: fDept || undefined,
            membershipId: fEmp || undefined,
            exitType: fExitType || undefined,
            status: fStatus || undefined,
            from: fFrom || undefined,
            to: fTo || undefined,
          }),
          offboardingApi.listEligibleEmployees().catch(() => [] as OffboardingEmployeePrefill[]),
        ]);
        setCases(cs);
        setEligibleEmployees(emps);
      } else if (activeTab === 'offboarding.my_tasks') {
        setMyTasks(await offboardingApi.listMyAssignedTasks());
      } else if (activeTab === 'offboarding.self') {
        setMyCase(await offboardingApi.getMyOffboarding());
      } else if (activeTab === 'offboarding.settings') {
        setTemplates(await offboardingApi.listChecklistTemplates());
      }
    } catch {
      onNotify('error', 'Failed to load off-boarding data');
    } finally {
      setLoading(false);
    }
  }, [activeTab, fDept, fEmp, fExitType, fStatus, fFrom, fTo, acFilterReturnStatus, acFilterCondition, acFilterClearance, acSearch, onNotify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshCaseDetail = async (caseId: string) => {
    const fresh = await offboardingApi.getCase(caseId);
    setSelectedCase(fresh);
    await loadAll();
  };

  const selectedEmployeePrefill = useMemo(
    () => eligibleEmployees.find((e) => e.membershipId === selMembershipId) || null,
    [eligibleEmployees, selMembershipId]
  );

  const filteredEligibleEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return eligibleEmployees;
    return eligibleEmployees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        (e.employeeId || '').toLowerCase().includes(q) ||
        (e.departmentName || '').toLowerCase().includes(q)
    );
  }, [eligibleEmployees, empSearch]);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>();
    cases.forEach((c) => {
      if (c.departmentName) set.add(c.departmentName);
    });
    return Array.from(set).sort();
  }, [cases]);

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selMembershipId) {
      onNotify('error', 'Please select an employee');
      return;
    }
    try {
      const created = await offboardingApi.initiateCase({
        membershipId: selMembershipId,
        exitType: iExitType,
        exitReason: iExitReason.trim() || undefined,
        resignationDate: iResigDate || undefined,
        proposedLastWorkingDay: iProposedLwd || undefined,
        noticePeriodDays: iNoticeDays ? Number(iNoticeDays) : undefined,
        noticePeriodNotes: iNoticeNotes.trim() || undefined,
        hrRemarks: iHrRemarks.trim() || undefined,
        nonResignationExit: true,
        exceptionAuthorizationReason: iExceptionReason.trim() || undefined,
      });
      setInitiateOpen(false);
      setSelMembershipId('');
      setIExitReason('');
      setIExceptionReason('');
      setIResigDate('');
      setIProposedLwd('');
      setINoticeNotes('');
      setIHrRemarks('');
      onNotify('success', `Off-boarding initiated for ${created.employeeName}`);
      setSelectedCase(created);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to initiate off-boarding');
    }
  };

  const handleTaskStatusChange = async (task: OffboardingTask, nextStatus: OffboardingTaskStatus, remarks?: string) => {
    try {
      await offboardingApi.updateTask(task.id, { status: nextStatus, remarks });
      onNotify('success', `Task "${task.title}" updated`);
      if (selectedCase) await refreshCaseDetail(selectedCase.id);
      else await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update task');
    }
  };

  const handleApproveTask = async (task: OffboardingTask, approved: boolean, notes?: string) => {
    try {
      await offboardingApi.reviewTask(task.id, approved, notes);
      onNotify('success', approved ? `Approved "${task.title}"` : `Rejected "${task.title}"`);
      setRejectTask(null);
      setRejectNotes('');
      if (selectedCase) await refreshCaseDetail(selectedCase.id);
      else await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to review task');
    }
  };

  const handleAssetReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssetReturn) return;
    if (!arConfirmStep && (arStatus === 'RETURNED' || arStatus === 'DAMAGED' || arStatus === 'LOST')) {
      setArConfirmStep(true);
      return;
    }
    try {
      await offboardingApi.inspectAssetReturn(
        editingAssetReturn.id,
        {
          returnStatus: arStatus,
          returnDate: arDate || undefined,
          inspectedCondition: arStatus === 'RETURNED' ? arCondition : arStatus === 'DAMAGED' ? 'DAMAGED' : undefined,
          remarks: arRemarks.trim() || undefined,
          damageDescription: arDamageDesc.trim() || undefined,
          estimatedRepairCost: arRepairCost ? Number(arRepairCost) : undefined,
          recoveryAmount: arRecoveryAmt ? Number(arRecoveryAmt) : undefined,
          requiresMaintenance: arStatus === 'DAMAGED',
        },
        arEvidenceFile
      );
      onNotify('success', `Asset ${editingAssetReturn.assetCode} updated to ${formatStatusLabel(arStatus)}`);
      setEditingAssetReturn(null);
      setArConfirmStep(false);
      setArRemarks('');
      setArDamageDesc('');
      setArRepairCost('');
      setArRecoveryAmt('');
      setArEvidenceFile(null);
      if (selectedCase) await refreshCaseDetail(selectedCase.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update asset return');
      setArConfirmStep(false);
    }
  };

  const handleEmployeeHandoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverAsset) return;
    try {
      await offboardingApi.submitAssetHandover(handoverAsset.id, handoverNotes.trim() || undefined, handoverFile);
      onNotify('success', `Submitted handover for ${handoverAsset.assetName}`);
      setHandoverAsset(null);
      setHandoverNotes('');
      setHandoverFile(null);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to submit asset handover');
    }
  };

  const handleApproveRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingRecovery) return;
    try {
      await offboardingApi.approveRecovery(approvingRecovery.id, {
        recoveryAmount: recApproveAmt ? Number(recApproveAmt) : undefined,
        approvalRemarks: recApproveNotes.trim() || undefined,
      });
      onNotify('success', `Recovery charge approved for ${approvingRecovery.assetCode}`);
      setApprovingRecovery(null);
      setRecApproveAmt('');
      setRecApproveNotes('');
      if (selectedCase) await refreshCaseDetail(selectedCase.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to approve recovery charge');
    }
  };

  const openSettleRecovery = async (rec: OffboardingAssetRecovery) => {
    setSettlingRecovery(rec);
    setRecSettleMethod('DIRECT_PAYMENT');
    setRecSettleRef('');
    setRecSettleDate(new Date().toISOString().slice(0, 10));
    setRecSettleNotes('');
    setRecPayrollRecordId('');
    if (selectedCase) {
      try {
        setPayrollOptions(await offboardingApi.listPayrollOptions(selectedCase.id));
      } catch {
        setPayrollOptions([]);
      }
    }
  };

  const handleSettleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingRecovery) return;
    try {
      await offboardingApi.settleRecovery(settlingRecovery.id, {
        recoveryMethod: recSettleMethod,
        settlementReference: recSettleRef.trim() || undefined,
        recoveryDate: recSettleDate || undefined,
        payrollRecordId: recSettleMethod === 'SALARY_DEDUCTION' ? recPayrollRecordId || undefined : undefined,
        notes: recSettleNotes.trim() || undefined,
      });
      onNotify('success', `Recovery charge settled for ${settlingRecovery.assetCode}`);
      setSettlingRecovery(null);
      if (selectedCase) await refreshCaseDetail(selectedCase.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to settle recovery charge');
    }
  };

  const handleApproveAssetClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    try {
      const updated = await offboardingApi.approveAssetClearance(selectedCase.id, clearanceRemarks.trim() || undefined);
      setSelectedCase(updated);
      setClearanceConfirmOpen(false);
      setClearanceRemarks('');
      onNotify('success', `Asset clearance approved for ${updated.employeeName}`);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Cannot approve asset clearance');
    }
  };

  const handleDownloadEvidence = async (ar: OffboardingAssetReturn) => {
    try {
      const blob = await offboardingApi.downloadEvidence(ar.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = ar.evidenceFilename || 'inspection-evidence';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      onNotify('error', 'Failed to download evidence');
    }
  };

  const handleCompleteCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    try {
      const updated = await offboardingApi.completeCase(selectedCase.id, {
        actualLastWorkingDay: compActualLwd || undefined,
        hrRemarks: compRemarks.trim() || undefined,
      });
      setSelectedCase(updated);
      setCompleteModal(false);
      onNotify('success', `Off-boarding completed for ${updated.employeeName}. Status updated to Exited/Inactive.`);
      await loadAll();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Cannot complete off-boarding yet');
    }
  };

  const handleAddCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !newTaskTitle.trim()) return;
    try {
      await offboardingApi.createCustomTask(selectedCase.id, {
        category: newTaskCategory,
        title: newTaskTitle.trim(),
        mandatory: newTaskMandatory,
        approvalRequired: newTaskApproval,
        assignedDepartment: newTaskDept,
      });
      setNewTaskTitle('');
      onNotify('success', 'Custom task added');
      await refreshCaseDetail(selectedCase.id);
    } catch {
      onNotify('error', 'Failed to add custom task');
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim()) return;
    const payload = {
      category: tplCat,
      title: tplTitle.trim(),
      description: tplDesc.trim() || undefined,
      mandatory: tplMandatory,
      approvalRequired: tplApproval,
      assignedDepartment: tplDept,
      dueDaysBeforeLwd: Number(tplDueDays) || 0,
      sortOrder: editingTpl?.sortOrder ?? templates.length + 1,
      enabled: tplEnabled,
    };
    try {
      if (editingTpl) {
        await offboardingApi.updateChecklistTemplate(editingTpl.id, payload);
        onNotify('success', 'Checklist item updated');
      } else {
        await offboardingApi.createChecklistTemplate(payload);
        onNotify('success', 'Checklist item created');
      }
      setEditingTpl(null);
      setTplTitle('');
      setTplDesc('');
      await loadAll();
    } catch {
      onNotify('error', 'Failed to save checklist item');
    }
  };

  const renderTaskList = (tasks: OffboardingTask[], allowApprove: boolean) => (
    <div className="space-y-4">
      {(Object.keys(CATEGORY_LABELS) as OffboardingCategory[]).map((cat) => {
        const items = tasks.filter((t) => t.category === cat);
        if (items.length === 0) return null;
        return (
          <div key={cat} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-800">
              <span>{CATEGORY_LABELS[cat]}</span>
              <span className="text-slate-500">
                {items.filter((i) => i.status === 'COMPLETED' || i.status === 'APPROVED').length} / {items.length} done
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {items.map((t) => (
                <div key={t.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{t.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${t.mandatory ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                        {t.mandatory ? 'Mandatory' : 'Optional'}
                      </span>
                      {t.approvalRequired && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700">
                          Approval Required
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                        {formatStatusLabel(t.assignedDepartment)}
                      </span>
                    </div>
                    {t.description && <p className="text-slate-500">{t.description}</p>}
                    <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                      {t.assignedToName && <span>Owner: {t.assignedToName}</span>}
                      {t.dueDate && <span>Due: {t.dueDate}</span>}
                      {t.completedByName && <span>Completed by: {t.completedByName}</span>}
                      {t.approvedByName && <span className="text-emerald-700">Approved by: {t.approvedByName}</span>}
                    </div>
                    {t.remarks && <div className="text-[11px] text-slate-600">Remarks: {t.remarks}</div>}
                    {t.rejectedReason && <div className="text-[11px] text-rose-600 font-medium">Rejected: {t.rejectedReason}</div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(t.status)}`}>
                      {formatStatusLabel(t.status)}
                    </span>
                    {t.status !== 'APPROVED' && t.status !== 'COMPLETED' && t.status !== 'SUBMITTED' && (
                      <button
                        type="button"
                        onClick={() => void handleTaskStatusChange(t, t.approvalRequired ? 'SUBMITTED' : 'COMPLETED')}
                        className="px-2.5 py-1 rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700"
                      >
                        {t.approvalRequired ? 'Submit for Approval' : 'Mark Completed'}
                      </button>
                    )}
                    {allowApprove && t.approvalRequired && t.status !== 'APPROVED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleApproveTask(t, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectTask(t);
                            setRejectNotes('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <UserMinus className="h-5 w-5 text-brand-600" /> Employee Off-Boarding
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Structured employee exit workflow, configurable clearance checklists, asset return tracking, and final exit clearance.
        </p>
      </div>

      {activeTab === 'offboarding.my_resignation' && (
        <ResignationWorkspacePanel
          mode="self"
          hasPerm={hasPerm}
          onNotify={onNotify}
        />
      )}

      {activeTab === 'offboarding.resignations' && (
        <ResignationWorkspacePanel
          mode="manage"
          hasPerm={hasPerm}
          onNotify={onNotify}
          onOpenOffboardingCase={(cid) => void offboardingApi.getCase(cid).then((c) => { setSelectedCase(c); setCaseTab('overview'); })}
        />
      )}

      {activeTab !== 'offboarding.my_resignation' && activeTab !== 'offboarding.resignations' && (loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Loading off-boarding workspace...
        </div>
      ) : (
        <>
          {/* 1. DASHBOARD */}
          {activeTab === 'offboarding.dashboard' && dashboard && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-[11px] text-slate-500">Undergoing Off-Boarding</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{dashboard.totalUndergoing}</div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-[11px] text-slate-500">Pending Cases</div>
                  <div className="text-2xl font-bold text-amber-600 mt-1">{dashboard.pendingCases}</div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-[11px] text-slate-500">Completed Exits</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">{dashboard.completedCases}</div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-[11px] text-slate-500">Pending Asset Returns</div>
                  <div className="text-2xl font-bold text-rose-600 mt-1">{dashboard.pendingAssetReturns}</div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-[11px] text-slate-500">Dept Clearances</div>
                  <div className="text-2xl font-bold text-indigo-600 mt-1">{dashboard.pendingDepartmentClearances}</div>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                  <div className="text-[11px] text-slate-500">Finance Clearances</div>
                  <div className="text-2xl font-bold text-purple-600 mt-1">{dashboard.pendingFinanceClearances}</div>
                </div>
              </div>

              {/* ASSET CLEARANCE DASHBOARD */}
              {assetDashboard && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                        <Laptop className="h-4 w-4 text-brand-600" /> Asset Clearance Dashboard
                      </h3>
                      <p className="text-[11px] text-slate-500">Real-time asset returns, inspections, and recovery liabilities across off-boarding cases.</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(assetDashboard.overallStatus)}`}>
                      Overall: {formatStatusLabel(assetDashboard.overallStatus)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                    {[
                      { label: 'Total Allocated', val: assetDashboard.totalAllocatedAssets, cls: 'text-slate-900' },
                      { label: 'Returned', val: assetDashboard.returnedAssets, cls: 'text-emerald-700' },
                      { label: 'Pending Returns', val: assetDashboard.pendingReturns, cls: 'text-amber-700' },
                      { label: 'Awaiting Insp.', val: assetDashboard.awaitingInspectionAssets, cls: 'text-indigo-700' },
                      { label: 'Damaged', val: assetDashboard.damagedAssets, cls: 'text-rose-700' },
                      { label: 'Missing / Lost', val: assetDashboard.missingAssets, cls: 'text-rose-900' },
                      { label: 'Recovery Pending', val: assetDashboard.pendingRecoveryCharges, cls: 'text-orange-700' },
                      { label: 'Recovery Settled', val: assetDashboard.settledRecoveryCharges, cls: 'text-teal-700' },
                    ].map((k) => (
                      <div key={k.label} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <div className="text-[10px] text-slate-500 font-medium">{k.label}</div>
                        <div className={`text-lg font-bold mt-0.5 ${k.cls}`}>{k.val}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                    <input
                      value={acSearch}
                      onChange={(e) => setAcSearch(e.target.value)}
                      placeholder="Search employee, asset name or code..."
                      className="rounded-lg border border-slate-200 px-3 py-1.5"
                    />
                    <select
                      value={acFilterReturnStatus}
                      onChange={(e) => setAcFilterReturnStatus(e.target.value as '' | AssetReturnStatus)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                    >
                      <option value="">All Return Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="AWAITING_INSPECTION">Awaiting Inspection</option>
                      <option value="RETURNED">Returned</option>
                      <option value="DAMAGED">Damaged</option>
                      <option value="LOST">Missing / Lost</option>
                    </select>
                    <select
                      value={acFilterCondition}
                      onChange={(e) => setAcFilterCondition(e.target.value as '' | AssetCondition)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                    >
                      <option value="">All Conditions</option>
                      <option value="NEW">New</option>
                      <option value="GOOD">Good</option>
                      <option value="FAIR">Fair</option>
                      <option value="DAMAGED">Damaged</option>
                    </select>
                    <select
                      value={acFilterClearance}
                      onChange={(e) => setAcFilterClearance(e.target.value as '' | AssetClearanceStatus)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white"
                    >
                      <option value="">All Clearance Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="CLEARED">Cleared</option>
                    </select>
                  </div>

                  {assetDashboard.items.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">No allocated assets match the selected filters.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] text-slate-500 bg-slate-50">
                            <th className="py-2 px-3">Employee</th>
                            <th className="py-2 px-3">Asset</th>
                            <th className="py-2 px-3">Category</th>
                            <th className="py-2 px-3">Return Status</th>
                            <th className="py-2 px-3">Asset Status</th>
                            <th className="py-2 px-3">Recovery</th>
                            <th className="py-2 px-3">Clearance</th>
                            <th className="py-2 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {assetDashboard.items.map((item) => (
                            <tr key={item.assetReturnId} className="hover:bg-slate-50/70">
                              <td className="py-2 px-3 font-medium text-slate-900">
                                {item.employeeName}
                                {item.employeeIdCode && <span className="text-slate-400 ml-1">({item.employeeIdCode})</span>}
                              </td>
                              <td className="py-2 px-3">
                                <span className="font-semibold text-slate-800">{item.assetName}</span>
                                <span className="font-mono text-[11px] text-slate-500 ml-1">({item.assetCode})</span>
                              </td>
                              <td className="py-2 px-3 text-slate-600">{item.category}</td>
                              <td className="py-2 px-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(item.returnStatus)}`}>
                                  {item.returnStatus === 'LOST' ? 'Missing' : formatStatusLabel(item.returnStatus)}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-medium">
                                  {formatStatusLabel(item.currentAssetStatus)}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                {item.recoveryAmount > 0 ? (
                                  <span className="font-semibold text-rose-700">
                                    ₹{item.recoveryAmount.toLocaleString()} ({formatStatusLabel(item.recoveryChargeStatus || 'PENDING')})
                                  </span>
                                ) : '—'}
                              </td>
                              <td className="py-2 px-3">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(item.caseClearanceStatus)}`}>
                                  {formatStatusLabel(item.caseClearanceStatus)}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => void offboardingApi.getCase(item.offboardingCaseId).then((c) => { setSelectedCase(c); setCaseTab('assets'); })}
                                  className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 font-medium"
                                >
                                  Inspect
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-600" /> Employees Approaching Last Working Day (Next 14 Days)
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('offboarding.cases')}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    View All Cases
                  </button>
                </div>
                {dashboard.approachingLastWorkingDay.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No employees approaching last working day in the next 14 days.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {dashboard.approachingLastWorkingDay.map((c) => (
                      <div key={c.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-semibold text-slate-900">{c.employeeName}</span>
                          <span className="text-slate-500 ml-2">
                            {c.departmentName || '—'} · {c.designation || '—'} · LWD: <strong>{c.proposedLastWorkingDay}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-600">{c.completionPercentage}% complete</span>
                          <button
                            type="button"
                            onClick={() => void offboardingApi.getCase(c.id).then(setSelectedCase)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium"
                          >
                            Open Case
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. EXIT CASES */}
          {activeTab === 'offboarding.cases' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 flex-1 text-xs">
                  <select value={fDept} onChange={(e) => setFDept(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                    <option value="">All Departments</option>
                    {departmentOptions.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <select value={fEmp} onChange={(e) => setFEmp(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                    <option value="">All Employees</option>
                    {eligibleEmployees.map((e) => (
                      <option key={e.membershipId} value={e.membershipId}>
                        {e.fullName} {e.employeeId ? `(${e.employeeId})` : ''}
                      </option>
                    ))}
                  </select>
                  <select value={fExitType} onChange={(e) => setFExitType(e.target.value as '' | ExitType)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                    <option value="">All Exit Types</option>
                    <option value="RESIGNATION">Resignation</option>
                    <option value="TERMINATION">Termination</option>
                    <option value="RETIREMENT">Retirement</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <select value={fStatus} onChange={(e) => setFStatus(e.target.value as '' | OffboardingStatus)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
                    <option value="">All Statuses</option>
                    <option value="INITIATED">Initiated</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="PENDING_FINAL_APPROVAL">Pending Final Approval</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                  <input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white" title="LWD From" />
                  <input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white" title="LWD To" />
                </div>
                {canManageCases && (
                  <button
                    type="button"
                    onClick={() => setInitiateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" /> Initiate Off-Boarding
                  </button>
                )}
              </div>

              {cases.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
                  No off-boarding cases found.
                </div>
              ) : (
                <div className="space-y-3">
                  {cases.map((c) => (
                    <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{c.employeeName}</span>
                          {c.employeeIdCode && <span className="font-mono text-[11px] text-slate-500">({c.employeeIdCode})</span>}
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(c.status)}`}>
                            {formatStatusLabel(c.status)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">
                            {formatStatusLabel(c.exitType)}
                          </span>
                        </div>
                        <div className="text-slate-500">
                          {c.departmentName || '—'} · {c.designation || '—'} · Manager: {c.reportingManagerName || '—'} · Proposed LWD: <strong>{c.proposedLastWorkingDay || '—'}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="font-semibold text-slate-800">{c.completionPercentage}% Clearances</div>
                          <div className="text-[11px] text-slate-500">
                            {c.totalRequirements != null
                              ? `${c.completedRequirements ?? 0}/${c.totalRequirements} requirements`
                              : `${c.completedTasks}/${c.totalTasks} tasks`} · {c.pendingAssets} pending assets
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void offboardingApi.getCase(c.id).then(setSelectedCase)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. MY CLEARANCE TASKS */}
          {activeTab === 'offboarding.my_tasks' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-brand-600" /> My Assigned Clearance Tasks
                </h3>
                {myTasks.length > 0 && (
                  <span className="text-xs text-slate-500">
                    {new Set(myTasks.map((t) => t.offboardingCaseId)).size} employee(s) · {myTasks.length} task(s)
                  </span>
                )}
              </div>
              {myTasks.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No off-boarding clearance tasks assigned to you.</p>
              ) : (
                <div className="space-y-5">
                  {Array.from(
                    myTasks.reduce((map, task) => {
                      const existing = map.get(task.offboardingCaseId);
                      if (existing) {
                        existing.tasks.push(task);
                      } else {
                        map.set(task.offboardingCaseId, {
                          caseId: task.offboardingCaseId,
                          employeeName: task.employeeName || 'Employee',
                          employeeIdCode: task.employeeIdCode,
                          departmentName: task.departmentName,
                          designation: task.designation,
                          proposedLastWorkingDay: task.proposedLastWorkingDay,
                          tasks: [task],
                        });
                      }
                      return map;
                    }, new Map<string, {
                      caseId: string;
                      employeeName: string;
                      employeeIdCode?: string;
                      departmentName?: string;
                      designation?: string;
                      proposedLastWorkingDay?: string;
                      tasks: OffboardingTask[];
                    }>()).values()
                  ).map((group) => {
                    const doneCount = group.tasks.filter(
                      (t) => t.status === 'COMPLETED' || t.status === 'APPROVED'
                    ).length;
                    const isExpanded = Boolean(expandedTaskCases[group.caseId]);
                    return (
                      <div key={group.caseId} className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() =>
                            setExpandedTaskCases((prev) => ({
                              ...prev,
                              [group.caseId]: !prev[group.caseId],
                            }))
                          }
                          className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-100/70 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-slate-500 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-slate-900">{group.employeeName}</span>
                                {group.employeeIdCode && (
                                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-200/70 text-slate-700">
                                    {group.employeeIdCode}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {group.departmentName || '—'} · {group.designation || '—'}
                                {group.proposedLastWorkingDay ? ` · Proposed LWD: ${group.proposedLastWorkingDay}` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 shrink-0">
                            {doneCount} / {group.tasks.length} done
                          </span>
                        </button>
                        {isExpanded && (
                          <div className="px-4 pb-4 pt-2 border-t border-slate-200 bg-white/60">
                            {renderTaskList(group.tasks, canApproveTasks)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. MY EXIT STATUS (EMPLOYEE SELF-SERVICE) */}
          {activeTab === 'offboarding.self' && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              {!myCase ? (
                <p className="text-xs text-slate-500 py-6 text-center">You have no active or historical off-boarding record.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">My Exit & Clearance Progress</h3>
                      <p className="text-xs text-slate-500">
                        Exit Type: {formatStatusLabel(myCase.exitType)} · Proposed LWD: {myCase.proposedLastWorkingDay || '—'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(myCase.status)}`}>
                        {formatStatusLabel(myCase.status)}
                      </span>
                      <div className="text-xs font-semibold text-brand-700 mt-1">{myCase.completionPercentage}% Completed</div>
                    </div>
                  </div>
                  {myCase.assetReturns && myCase.assetReturns.length > 0 && (
                    <div className="space-y-3 border-t border-slate-100 pt-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Laptop className="h-4 w-4 text-brand-600" /> My Allocated Assets & Clearance Status
                        </h4>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(myCase.assetClearanceStatus || 'PENDING')}`}>
                          Clearance: {formatStatusLabel(myCase.assetClearanceStatus || 'PENDING')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Please hand over all allocated company assets to IT / Asset Management for physical inspection before your last working day.
                      </p>
                      <div className="space-y-2">
                        {myCase.assetReturns.map((ar) => (
                          <div key={ar.id} className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                              <div className="font-semibold text-slate-900">
                                {ar.assetName} <span className="font-mono text-slate-500">({ar.assetCode})</span>
                              </div>
                              <div className="text-slate-500">
                                Category: {ar.category} · Serial: {ar.serialNumber || '—'} · Allocated: {ar.allocationDate || '—'}
                                {(ar.applicableRecoveryAmount ?? 0) > 0 && (
                                  <span className="text-rose-700 font-semibold ml-2">
                                    · Recovery Liability: ₹{ar.applicableRecoveryAmount?.toLocaleString()}
                                  </span>
                                )}
                              </div>
                              {ar.employeeHandoverNotes && <div className="text-slate-600 mt-0.5">Your notes: {ar.employeeHandoverNotes}</div>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(ar.returnStatus)}`}>
                                {ar.returnStatus === 'LOST' ? 'Missing' : formatStatusLabel(ar.returnStatus)}
                              </span>
                              {(ar.returnStatus === 'PENDING' || ar.returnStatus === 'AWAITING_INSPECTION') && myCase.status !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  onClick={() => { setHandoverAsset(ar); setHandoverNotes(ar.employeeHandoverNotes || ''); setHandoverFile(null); }}
                                  className="px-3 py-1.5 rounded-lg border border-brand-300 text-brand-700 bg-brand-50 hover:bg-brand-100 font-semibold"
                                >
                                  {ar.returnStatus === 'AWAITING_INSPECTION' ? 'Update Handover' : 'Submit Return / Remarks'}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {myCase.assetRecoveries && myCase.assetRecoveries.length > 0 && (
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <IndianRupee className="h-4 w-4 text-rose-600" /> Asset Recovery Charges
                      </h4>
                      {myCase.assetRecoveries.map((rec) => (
                        <div key={rec.id} className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div>
                            <div className="font-semibold text-slate-900">{rec.assetName} ({rec.assetCode}) — {formatStatusLabel(rec.reason)}</div>
                            <div className="text-slate-600">
                              Amount: <strong>₹{rec.recoveryAmount.toLocaleString()}</strong> · Method: {rec.recoveryMethod ? formatStatusLabel(rec.recoveryMethod) : 'Pending'}
                              {rec.settlementReference && ` · Ref: ${rec.settlementReference}`}
                            </div>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(rec.chargeStatus)}`}>
                            {formatStatusLabel(rec.chargeStatus)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {myCase.tasks && renderTaskList(myCase.tasks, false)}
                </>
              )}
            </div>
          )}

          {/* 5. CONFIGURABLE CHECKLIST SETTINGS */}
          {activeTab === 'offboarding.settings' && (
            <div className="space-y-5">
              {canManageSettings && (
                <form onSubmit={(e) => void handleSaveTemplate(e)} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
                  <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                    <Settings className="h-4 w-4 text-brand-600" />
                    {editingTpl ? `Edit Checklist Item: ${editingTpl.title}` : 'Add Configurable Off-Boarding Checklist Item'}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <select value={tplCat} onChange={(e) => setTplCat(e.target.value as OffboardingCategory)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                      {(Object.keys(CATEGORY_LABELS) as OffboardingCategory[]).map((c) => (
                        <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                      ))}
                    </select>
                    <input required value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} placeholder="Checklist Item Title *" className="rounded-lg border border-slate-300 px-3 py-2" />
                    <select value={tplDept} onChange={(e) => setTplDept(e.target.value as OffboardingDepartment)} className="rounded-lg border border-slate-300 px-3 py-2 bg-white">
                      {DEPARTMENTS.map((d) => <option key={d} value={d}>{formatStatusLabel(d)}</option>)}
                    </select>
                    <input type="number" value={tplDueDays} onChange={(e) => setTplDueDays(e.target.value)} placeholder="Days before LWD" className="rounded-lg border border-slate-300 px-3 py-2" />
                  </div>
                  <input value={tplDesc} onChange={(e) => setTplDesc(e.target.value)} placeholder="Description / instructions..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={tplMandatory} onChange={(e) => setTplMandatory(e.target.checked)} /> Mandatory
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={tplApproval} onChange={(e) => setTplApproval(e.target.checked)} /> Requires Approval
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={tplEnabled} onChange={(e) => setTplEnabled(e.target.checked)} /> Enabled
                      </label>
                    </div>
                    <div className="flex gap-2">
                      {editingTpl && (
                        <button type="button" onClick={() => { setEditingTpl(null); setTplTitle(''); setTplDesc(''); }} className="px-3 py-1.5 rounded-lg border border-slate-300">
                          Cancel
                        </button>
                      )}
                      <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">
                        {editingTpl ? 'Save Changes' : 'Add Checklist Item'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                {(Object.keys(CATEGORY_LABELS) as OffboardingCategory[]).map((cat) => {
                  const items = templates.filter((t) => t.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <div key={cat} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
                        {CATEGORY_LABELS[cat]} ({items.length})
                      </div>
                      <div className="divide-y divide-slate-100">
                        {items.map((item) => (
                          <div key={item.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold ${item.enabled ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                                  {item.title}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                                  {formatStatusLabel(item.assignedDepartment)}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${item.mandatory ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                                  {item.mandatory ? 'Mandatory' : 'Optional'}
                                </span>
                                {item.approvalRequired && (
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">Approval</span>
                                )}
                              </div>
                              {item.description && <div className="text-slate-500 mt-0.5">{item.description}</div>}
                            </div>
                            {canManageSettings && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTpl(item);
                                    setTplCat(item.category);
                                    setTplTitle(item.title);
                                    setTplDesc(item.description || '');
                                    setTplDept(item.assignedDepartment);
                                    setTplMandatory(item.mandatory);
                                    setTplApproval(item.approvalRequired);
                                    setTplDueDays(String(item.dueDaysBeforeLwd));
                                    setTplEnabled(item.enabled);
                                  }}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                                  title="Edit item"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void offboardingApi.deleteChecklistTemplate(item.id).then(() => loadAll())}
                                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                                  title="Delete item"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      ))}

      {/* INITIATE OFF-BOARDING MODAL */}
      {initiateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={(e) => void handleInitiate(e)} className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 shadow-xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Initiate Employee Off-Boarding</h3>
              <button type="button" onClick={() => setInitiateOpen(false)} className="text-slate-400 hover:text-slate-600">Close</button>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700 block">Select Employee *</label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search employee by name, ID, or department..."
                  className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 mb-1.5"
                />
              </div>
              <select
                required
                value={selMembershipId}
                onChange={(e) => setSelMembershipId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="">Choose an active employee...</option>
                {filteredEligibleEmployees.map((e) => (
                  <option key={e.membershipId} value={e.membershipId} disabled={e.hasActiveOffboarding}>
                    {e.fullName} {e.employeeId ? `(${e.employeeId})` : ''} {e.hasActiveOffboarding ? '— Active Off-Boarding' : ''}
                  </option>
                ))}
              </select>
            </div>

            {selectedEmployeePrefill && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-3">
                <div><span className="text-slate-400 block text-[10px]">Employee ID</span><strong className="text-slate-800">{selectedEmployeePrefill.employeeId || '—'}</strong></div>
                <div><span className="text-slate-400 block text-[10px]">Department</span><strong className="text-slate-800">{selectedEmployeePrefill.departmentName || '—'}</strong></div>
                <div><span className="text-slate-400 block text-[10px]">Designation</span><strong className="text-slate-800">{selectedEmployeePrefill.designation || '—'}</strong></div>
                <div><span className="text-slate-400 block text-[10px]">Reporting Manager</span><strong className="text-slate-800">{selectedEmployeePrefill.reportingManagerName || '—'}</strong></div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Non-Resignation Exit Type *</label>
                <select value={iExitType} onChange={(e) => setIExitType(e.target.value as ExitType)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="TERMINATION">Termination (Company-Initiated)</option>
                  <option value="RETIREMENT">Retirement</option>
                  <option value="OTHER">Contract Expiry / Other</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Notice Period (Days)</label>
                <input type="number" min={0} value={iNoticeDays} onChange={(e) => setINoticeDays(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Effective / Notice Date</label>
                <input type="date" value={iResigDate} onChange={(e) => setIResigDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Proposed Last Working Day</label>
                <input type="date" value={iProposedLwd} onChange={(e) => setIProposedLwd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <input required value={iExceptionReason} onChange={(e) => setIExceptionReason(e.target.value)} placeholder="Mandatory HR/Executive Authorization Reason (Non-Resignation Exit) *" className="w-full rounded-lg border border-rose-300 px-3 py-2" />
            <textarea rows={2} value={iExitReason} onChange={(e) => setIExitReason(e.target.value)} placeholder="Exit reason details..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <input value={iNoticeNotes} onChange={(e) => setINoticeNotes(e.target.value)} placeholder="Notice period details / buyout notes..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <textarea rows={2} value={iHrRemarks} onChange={(e) => setIHrRemarks(e.target.value)} placeholder="Additional HR remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInitiateOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">Initiate Off-Boarding</button>
            </div>
          </form>
        </div>
      )}

      {/* CASE DETAIL MODAL */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden text-xs">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{selectedCase.employeeName}</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(selectedCase.status)}`}>
                    {formatStatusLabel(selectedCase.status)}
                  </span>
                </div>
                <div className="text-slate-500 mt-0.5">
                  {selectedCase.employeeIdCode || '—'} · {selectedCase.departmentName || '—'} · {selectedCase.designation || '—'} · Proposed LWD: {selectedCase.proposedLastWorkingDay || '—'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canManageCases && selectedCase.status !== 'COMPLETED' && selectedCase.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    disabled={!selectedCase.readyForCompletion}
                    onClick={() => {
                      setCompActualLwd(selectedCase.proposedLastWorkingDay || new Date().toISOString().slice(0, 10));
                      setCompRemarks(selectedCase.hrRemarks || '');
                      setCompleteModal(true);
                    }}
                    title={selectedCase.readyForCompletion ? 'Complete Off-Boarding' : 'Complete all mandatory tasks, approvals, and asset returns first'}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-semibold ${
                      selectedCase.readyForCompletion
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Complete Off-Boarding
                  </button>
                )}
                <button type="button" onClick={() => setSelectedCase(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white">
                  Close
                </button>
              </div>
            </div>

            <div className="px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(['checklist', 'assets', 'recovery', 'interview', 'overview'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCaseTab(t)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${caseTab === t ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {t === 'checklist' ? `Checklist (${selectedCase.completedTasks}/${selectedCase.totalTasks})` :
                     t === 'assets' ? `Asset Clearance (${selectedCase.assetReturns?.length || 0})` :
                     t === 'recovery' ? `Recovery & Settlement` :
                     t === 'interview' ? `Interview & Docs` : 'Notice & Overview'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(selectedCase.assetClearanceStatus || 'PENDING')}`}>
                  Asset Clearance: {formatStatusLabel(selectedCase.assetClearanceStatus || 'PENDING')}
                </span>
                <div className="flex items-center gap-2">
                  <div className="w-24 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-emerald-600" style={{ width: `${selectedCase.completionPercentage}%` }} />
                  </div>
                  <span className="font-semibold text-slate-700">{selectedCase.completionPercentage}%</span>
                </div>
              </div>
            </div>

            {selectedCase.status !== 'COMPLETED' && selectedCase.status !== 'CANCELLED' && selectedCase.blockingReasons && selectedCase.blockingReasons.length > 0 && (
              <div className="mx-6 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>Pending Clearance Requirements ({selectedCase.blockingReasons.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBlockersExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-white transition"
                  >
                    {blockersExpanded ? 'Minimize' : 'Maximize'}
                  </button>
                </div>
                {blockersExpanded && (
                  <div className="text-amber-800 mt-1.5 pl-6 max-h-40 overflow-y-auto">
                    Offboarding cannot be completed until resolved: {selectedCase.blockingReasons.join(', ')}.
                  </div>
                )}
              </div>
            )}

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {caseTab === 'checklist' && (
                <>
                  {canManageCases && selectedCase.status !== 'COMPLETED' && (
                    <form onSubmit={(e) => void handleAddCustomTask(e)} className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-center">
                      <select value={newTaskCategory} onChange={(e) => setNewTaskCategory(e.target.value as OffboardingCategory)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                        {(Object.keys(CATEGORY_LABELS) as OffboardingCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                      </select>
                      <input required value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Add custom task..." className="rounded-lg border border-slate-300 px-2.5 py-1.5 sm:col-span-2 bg-white" />
                      <select value={newTaskDept} onChange={(e) => setNewTaskDept(e.target.value as OffboardingDepartment)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                        {DEPARTMENTS.map((d) => <option key={d} value={d}>{formatStatusLabel(d)}</option>)}
                      </select>
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1"><input type="checkbox" checked={newTaskMandatory} onChange={(e) => setNewTaskMandatory(e.target.checked)} /> Mand.</label>
                        <label className="inline-flex items-center gap-1"><input type="checkbox" checked={newTaskApproval} onChange={(e) => setNewTaskApproval(e.target.checked)} /> Appr.</label>
                        <button type="submit" className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">Add</button>
                      </div>
                    </form>
                  )}
                  {selectedCase.tasks && renderTaskList(selectedCase.tasks, canApproveTasks)}
                </>
              )}

              {caseTab === 'assets' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap gap-3 text-[11px]">
                      <span>Total: <strong>{selectedCase.totalAssets}</strong></span>
                      <span>Returned: <strong className="text-emerald-700">{selectedCase.returnedAssets ?? 0}</strong></span>
                      <span>Pending: <strong className="text-amber-700">{selectedCase.pendingAssets}</strong></span>
                      <span>Awaiting Insp.: <strong className="text-indigo-700">{selectedCase.awaitingInspectionAssets ?? 0}</strong></span>
                      <span>Damaged: <strong className="text-rose-700">{selectedCase.damagedAssets ?? 0}</strong></span>
                      <span>Missing: <strong className="text-rose-900">{selectedCase.missingAssets ?? 0}</strong></span>
                    </div>
                    {canManageAssets && selectedCase.status !== 'COMPLETED' && selectedCase.assetClearanceStatus !== 'CLEARED' && (
                      <button
                        type="button"
                        onClick={() => setClearanceConfirmOpen(true)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Approve Asset Clearance
                      </button>
                    )}
                    {selectedCase.assetClearanceStatus === 'CLEARED' && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Cleared by {selectedCase.assetClearanceApprovedByName || 'Authorized Approver'}
                      </span>
                    )}
                  </div>

                  {(!selectedCase.assetReturns || selectedCase.assetReturns.length === 0) ? (
                    <div className="text-center py-8 text-slate-500">No allocated company assets found for this employee.</div>
                  ) : (
                    selectedCase.assetReturns.map((ar) => {
                      const isFinal = ar.returnStatus === 'RETURNED' || ar.returnStatus === 'DAMAGED' || ar.returnStatus === 'LOST';
                      return (
                        <div key={ar.id} className="rounded-xl border border-slate-200 p-4 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                                <Laptop className="h-4 w-4 text-brand-600" />
                                {ar.assetName} <span className="font-mono text-slate-500">({ar.assetCode})</span>
                                {ar.serialNumber && <span className="text-[11px] text-slate-500">S/N: {ar.serialNumber}</span>}
                              </div>
                              <div className="text-slate-500 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                                <span>Category: <strong>{ar.category}</strong></span>
                                <span>Allocated: <strong>{ar.allocationDate || '—'}</strong></span>
                                <span>Cond. at Alloc: <strong>{ar.conditionAtAllocation ? formatStatusLabel(ar.conditionAtAllocation) : '—'}</strong></span>
                                <span>Asset Status: <strong>{ar.currentAssetStatus ? formatStatusLabel(ar.currentAssetStatus) : '—'}</strong></span>
                                <span>Est. Value: <strong>₹{(ar.estimatedAssetValue ?? 0).toLocaleString()}</strong></span>
                                {(ar.applicableRecoveryAmount ?? 0) > 0 && (
                                  <span className="text-rose-700">Recovery: <strong>₹{ar.applicableRecoveryAmount?.toLocaleString()}</strong></span>
                                )}
                              </div>
                              {ar.returnDate && (
                                <div className="text-[11px] text-slate-500">
                                  Return Date: {ar.returnDate} {ar.inspectedByName ? `· Inspected by ${ar.inspectedByName}` : ''}
                                </div>
                              )}
                              {ar.damageDescription && (
                                <div className="text-rose-700 text-[11px]">Damage / Missing Note: {ar.damageDescription}</div>
                              )}
                              {ar.employeeHandoverNotes && (
                                <div className="text-indigo-700 text-[11px]">Employee Handover Note: {ar.employeeHandoverNotes}</div>
                              )}
                              {ar.remarks && <div className="text-slate-600 text-[11px]">Remarks: {ar.remarks}</div>}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(ar.returnStatus)}`}>
                                {ar.returnStatus === 'LOST' ? 'Missing' : formatStatusLabel(ar.returnStatus)}
                              </span>
                              {ar.hasEvidence && (
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadEvidence(ar)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1"
                                >
                                  <Download className="h-3 w-3" /> Evidence
                                </button>
                              )}
                              {canManageAssets && selectedCase.status !== 'COMPLETED' && !isFinal && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingAssetReturn(ar);
                                    setArStatus(ar.returnStatus === 'PENDING' || ar.returnStatus === 'AWAITING_INSPECTION' ? 'RETURNED' : ar.returnStatus);
                                    setArDate(ar.returnDate || new Date().toISOString().slice(0, 10));
                                    setArCondition('GOOD');
                                    setArRemarks(ar.remarks || '');
                                    setArDamageDesc(ar.damageDescription || '');
                                    setArRepairCost(ar.estimatedRepairCost ? String(ar.estimatedRepairCost) : '');
                                    setArRecoveryAmt(ar.estimatedAssetValue ? String(ar.estimatedAssetValue) : '');
                                    setArEvidenceFile(null);
                                    setArConfirmStep(false);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 font-semibold"
                                >
                                  Inspect & Process
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {caseTab === 'recovery' && (
                <div className="space-y-4">
                  {(!selectedCase.assetRecoveries || selectedCase.assetRecoveries.length === 0) ? (
                    <div className="text-center py-8 text-slate-500">No damaged or missing asset recovery charges for this off-boarding case.</div>
                  ) : (
                    selectedCase.assetRecoveries.map((rec) => (
                      <div key={rec.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="font-semibold text-slate-900 flex items-center gap-2">
                              <IndianRupee className="h-4 w-4 text-rose-600" />
                              {rec.assetName} <span className="font-mono text-slate-500">({rec.assetCode})</span>
                              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                                {formatStatusLabel(rec.reason)}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                              <span>Original Value: <strong>₹{rec.originalAssetValue.toLocaleString()}</strong></span>
                              <span>Est. Repair Cost: <strong>₹{rec.estimatedRepairCost.toLocaleString()}</strong></span>
                              <span className="text-rose-700">Recovery Amount: <strong>₹{rec.recoveryAmount.toLocaleString()}</strong></span>
                              <span>Payment Status: <strong>{formatStatusLabel(rec.paymentStatus)}</strong></span>
                              {rec.recoveryMethod && <span>Method: <strong>{formatStatusLabel(rec.recoveryMethod)}</strong></span>}
                              {rec.recoveryDate && <span>Date: <strong>{rec.recoveryDate}</strong></span>}
                              {rec.settlementReference && <span>Ref: <strong className="font-mono">{rec.settlementReference}</strong></span>}
                            </div>
                            {rec.description && <div className="text-[11px] text-slate-500">Details: {rec.description}</div>}
                            {rec.amountApprovedByName && (
                              <div className="text-[11px] text-emerald-700">
                                Approved by {rec.amountApprovedByName} {rec.approvalRemarks ? `(${rec.approvalRemarks})` : ''}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(rec.chargeStatus)}`}>
                              {formatStatusLabel(rec.chargeStatus)}
                            </span>
                            {canManageRecovery && rec.chargeStatus === 'PENDING_APPROVAL' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setApprovingRecovery(rec);
                                  setRecApproveAmt(String(rec.recoveryAmount));
                                  setRecApproveNotes('');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                              >
                                Approve Amount
                              </button>
                            )}
                            {canManageRecovery && rec.chargeStatus === 'APPROVED' && (
                              <button
                                type="button"
                                onClick={() => void openSettleRecovery(rec)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                              >
                                Settle Charge
                              </button>
                            )}
                          </div>
                        </div>

                        {rec.transactions && rec.transactions.length > 0 && (
                          <div className="border-t border-slate-100 pt-2 space-y-1">
                            <div className="text-[10px] font-semibold text-slate-500 uppercase">Settlement Audit Trail</div>
                            {rec.transactions.map((tx) => (
                              <div key={tx.id} className="text-[11px] text-slate-600 flex flex-wrap justify-between gap-2 bg-slate-50 rounded px-2.5 py-1.5">
                                <span>
                                  {formatStatusLabel(tx.recoveryMethod)} · ₹{tx.amount.toLocaleString()}
                                  {tx.transactionReference ? ` · Ref: ${tx.transactionReference}` : ''}
                                  {tx.notes ? ` · ${tx.notes}` : ''}
                                </span>
                                <span className="text-slate-400">By {tx.recordedByName || 'System'}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}

                  {/* FULL & FINAL SETTLEMENT */}
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">Full & Final Settlement</h4>
                      {selectedCase.finalSettlement && (
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(selectedCase.finalSettlement.status)}`}>
                          {formatStatusLabel(selectedCase.finalSettlement.status)}
                        </span>
                      )}
                    </div>
                    {selectedCase.finalSettlement && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-3 text-[11px]">
                          <div><span className="text-slate-400 block">Outstanding Salary</span><strong>₹{selectedCase.finalSettlement.outstandingSalary.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Unpaid Salary</span><strong>₹{selectedCase.finalSettlement.unpaidSalary.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Leave Encashment</span><strong>₹{selectedCase.finalSettlement.leaveEncashment.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Reimbursements</span><strong>₹{selectedCase.finalSettlement.approvedReimbursements.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Notice Recovery</span><strong className="text-rose-700">-₹{selectedCase.finalSettlement.noticePeriodRecovery.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Asset Recovery</span><strong className="text-rose-700">-₹{selectedCase.finalSettlement.assetRecoveryCharges.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Pending Unverified</span><strong className="text-amber-700">₹{selectedCase.finalSettlement.pendingUnverifiedCharges.toLocaleString()}</strong></div>
                          <div><span className="text-slate-400 block">Net Settlement</span><strong className="text-emerald-700 text-sm">₹{selectedCase.finalSettlement.netFinalSettlement.toLocaleString()}</strong></div>
                        </div>

                        {selectedCase.finalSettlement.assetRecoveryBreakdown && selectedCase.finalSettlement.assetRecoveryBreakdown.length > 0 && (
                          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-700">Asset Recovery Breakdown</span>
                              <span className="text-[10px] text-slate-500">Paid or waived recoveries are excluded from duplicate deduction</span>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-[11px]">
                                <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-100">
                                  <tr>
                                    <th className="px-3 py-1.5 font-semibold">Asset</th>
                                    <th className="px-3 py-1.5 font-semibold">Condition</th>
                                    <th className="px-3 py-1.5 font-semibold">Orig. Value</th>
                                    <th className="px-3 py-1.5 font-semibold">Recovery</th>
                                    <th className="px-3 py-1.5 font-semibold">Settlement Impact</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {selectedCase.finalSettlement.assetRecoveryBreakdown.map((item) => (
                                    <tr key={item.recoveryId}>
                                      <td className="px-3 py-2 font-medium text-slate-900">
                                        {item.assetName} <span className="text-slate-400">({item.assetCode})</span>
                                      </td>
                                      <td className="px-3 py-2">{item.condition || item.reason}</td>
                                      <td className="px-3 py-2">₹{item.originalAssetValue.toLocaleString()}</td>
                                      <td className="px-3 py-2 font-semibold text-rose-700">₹{item.recoveryAmount.toLocaleString()}</td>
                                      <td className="px-3 py-2">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${item.includedInSettlement ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                          {item.statusNote}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {canManageSettlement && selectedCase.finalSettlement?.status !== 'PAID' && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          try {
                            await offboardingApi.saveFinalSettlement(selectedCase.id, {
                              outstandingSalary: fsOutstanding ? Number(fsOutstanding) : undefined,
                              unpaidSalary: fsUnpaid ? Number(fsUnpaid) : undefined,
                              leaveEncashment: fsLeaveEnc ? Number(fsLeaveEnc) : undefined,
                              approvedReimbursements: fsReimb ? Number(fsReimb) : undefined,
                              otherRecoveries: fsOtherRec ? Number(fsOtherRec) : undefined,
                              applicableDeductions: fsDeduct ? Number(fsDeduct) : undefined,
                              remarks: fsRemarks.trim() || undefined,
                              submitForApproval: true,
                            });
                            onNotify('success', 'Final settlement calculated & saved');
                            await refreshCaseDetail(selectedCase.id);
                          } catch (err: unknown) {
                            const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                            onNotify('error', msg || 'Failed to save final settlement');
                          }
                        }}
                        className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white rounded-xl border border-slate-200 p-3"
                      >
                        <input type="number" step="0.01" min={0} value={fsOutstanding} onChange={(e) => setFsOutstanding(e.target.value)} placeholder="Outstanding Salary" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input type="number" step="0.01" min={0} value={fsUnpaid} onChange={(e) => setFsUnpaid(e.target.value)} placeholder="Unpaid Salary" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input type="number" step="0.01" min={0} value={fsLeaveEnc} onChange={(e) => setFsLeaveEnc(e.target.value)} placeholder="Leave Encashment" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input type="number" step="0.01" min={0} value={fsReimb} onChange={(e) => setFsReimb(e.target.value)} placeholder="Reimbursements" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input type="number" step="0.01" min={0} value={fsOtherRec} onChange={(e) => setFsOtherRec(e.target.value)} placeholder="Other Recoveries" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input type="number" step="0.01" min={0} value={fsDeduct} onChange={(e) => setFsDeduct(e.target.value)} placeholder="Other Deductions" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input value={fsRemarks} onChange={(e) => setFsRemarks(e.target.value)} placeholder="Settlement remarks" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <button type="submit" className="px-3 py-1.5 rounded bg-brand-600 text-white font-semibold hover:bg-brand-700">Compute & Save</button>
                      </form>
                    )}
                    {canManageSettlement && selectedCase.finalSettlement && selectedCase.finalSettlement.status !== 'APPROVED' && selectedCase.finalSettlement.status !== 'PAID' && (
                      <button
                        type="button"
                        onClick={() => void offboardingApi.approveFinalSettlement(selectedCase.id).then(() => { onNotify('success', 'Final settlement approved'); void refreshCaseDetail(selectedCase.id); }).catch((err: unknown) => {
                          const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                          onNotify('error', msg || 'Failed to approve settlement');
                        })}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                      >
                        Approve Final Settlement
                      </button>
                    )}
                    {canManageSettlement && selectedCase.finalSettlement?.status === 'APPROVED' && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          try {
                            await offboardingApi.payFinalSettlement(selectedCase.id, { paymentDate: fsPayDate, transactionReference: fsPayRef });
                            onNotify('success', 'Final settlement marked as PAID');
                            await refreshCaseDetail(selectedCase.id);
                          } catch (err: unknown) {
                            const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                            onNotify('error', msg || 'Failed to record payment');
                          }
                        }}
                        className="flex flex-wrap gap-2 items-center"
                      >
                        <input type="date" required value={fsPayDate} onChange={(e) => setFsPayDate(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <input required value={fsPayRef} onChange={(e) => setFsPayRef(e.target.value)} placeholder="Payment Transaction Reference *" className="rounded border border-slate-300 px-2.5 py-1.5" />
                        <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold">Mark Settlement Paid</button>
                      </form>
                    )}
                  </div>
                </div>
              )}

              {caseTab === 'interview' && (
                <div className="space-y-5">
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-slate-900">Exit Interview</h4>
                    {canManageInterview ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          try {
                            await offboardingApi.saveExitInterview(selectedCase.id, {
                              reasonForLeaving: eiReason.trim() || undefined,
                              satisfactionRating: eiRating ? Number(eiRating) : undefined,
                              employeeFeedback: eiFeedback.trim() || undefined,
                              confidentialHrComments: eiConfidential.trim() || undefined,
                              status: eiStatus,
                            });
                            onNotify('success', 'Exit interview saved');
                            await refreshCaseDetail(selectedCase.id);
                          } catch {
                            onNotify('error', 'Failed to save exit interview');
                          }
                        }}
                        className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input value={eiReason} onChange={(e) => setEiReason(e.target.value)} placeholder="Primary reason for leaving..." className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                          <input type="number" min={1} max={10} value={eiRating} onChange={(e) => setEiRating(e.target.value)} placeholder="Satisfaction (1-10)" className="rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                          <select value={eiStatus} onChange={(e) => setEiStatus(e.target.value as ExitInterviewStatus)} className="rounded border border-slate-300 px-2.5 py-1.5 bg-white">
                            <option value="SCHEDULED">Scheduled</option>
                            <option value="COMPLETED">Completed</option>
                            <option value="SKIPPED">Skipped</option>
                          </select>
                        </div>
                        <textarea rows={2} value={eiFeedback} onChange={(e) => setEiFeedback(e.target.value)} placeholder="Employee feedback..." className="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white" />
                        <textarea rows={2} value={eiConfidential} onChange={(e) => setEiConfidential(e.target.value)} placeholder="Confidential HR comments (restricted)..." className="w-full rounded border border-rose-200 px-2.5 py-1.5 bg-white" />
                        <div className="flex justify-end">
                          <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">Save Exit Interview</button>
                        </div>
                      </form>
                    ) : (
                      <div className="text-slate-500">Status: {selectedCase.exitInterview ? formatStatusLabel(selectedCase.exitInterview.status) : 'Not scheduled'}</div>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">Exit Documents</h4>
                      {canManageCases && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDocReplacingId(null);
                              setDocTitle('');
                              setDocCategory('General');
                              setDocDescription('');
                              setDocUploadDate(new Date().toISOString().slice(0, 10));
                              setDocFile(null);
                              setDocUploadOpen(true);
                            }}
                            className="px-3 py-1 rounded bg-brand-600 text-white hover:bg-brand-700 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Upload className="h-3.5 w-3.5" /> Upload Document
                          </button>
                          {(['EXIT_CLEARANCE_CERTIFICATE', 'FINAL_SETTLEMENT_STATEMENT', 'RELIEVING_LETTER', 'EXPERIENCE_LETTER'] as ExitDocumentType[]).map((dt) => (
                            <button
                              key={dt}
                              type="button"
                              onClick={() => void offboardingApi.generateDocument(selectedCase.id, dt).then(() => { onNotify('success', `Generated ${formatStatusLabel(dt)}`); void refreshCaseDetail(selectedCase.id); }).catch((err: unknown) => {
                                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                                onNotify('error', msg || 'Cannot generate document yet');
                              })}
                              className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-medium"
                            >
                              + {formatStatusLabel(dt)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {docUploadOpen && canManageCases && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!docFile) {
                            onNotify('error', 'Please select a file (PDF, DOC, DOCX, JPG, JPEG, PNG)');
                            return;
                          }
                          setDocSaving(true);
                          try {
                            if (docReplacingId) {
                              await offboardingApi.replaceDocument(docReplacingId, docFile, {
                                title: docTitle.trim() || undefined,
                                category: docCategory.trim() || undefined,
                                description: docDescription.trim() || undefined,
                                uploadDate: docUploadDate || undefined,
                              });
                              onNotify('success', 'Document replaced successfully');
                            } else {
                              await offboardingApi.uploadDocument(selectedCase.id, docFile, {
                                title: docTitle.trim() || undefined,
                                category: docCategory.trim() || 'General',
                                description: docDescription.trim() || undefined,
                                uploadDate: docUploadDate || undefined,
                              });
                              onNotify('success', 'Document uploaded successfully');
                            }
                            setDocUploadOpen(false);
                            setDocReplacingId(null);
                            setDocFile(null);
                            await refreshCaseDetail(selectedCase.id);
                          } catch (err: unknown) {
                            const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                            onNotify('error', msg || 'Failed to save document');
                          } finally {
                            setDocSaving(false);
                          }
                        }}
                        className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">
                            {docReplacingId ? 'Replace Exit Document' : 'Upload New Exit Document'}
                          </span>
                          <button type="button" onClick={() => setDocUploadOpen(false)} className="text-xs text-slate-500 hover:text-slate-700">Cancel</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            required={!docReplacingId}
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            placeholder="Document Name *"
                            className="rounded border border-slate-300 px-2.5 py-1.5 bg-white text-xs"
                          />
                          <input
                            value={docCategory}
                            onChange={(e) => setDocCategory(e.target.value)}
                            placeholder="Category (e.g. Clearance, Tax, Relieving)"
                            className="rounded border border-slate-300 px-2.5 py-1.5 bg-white text-xs"
                          />
                          <input
                            type="date"
                            value={docUploadDate}
                            onChange={(e) => setDocUploadDate(e.target.value)}
                            className="rounded border border-slate-300 px-2.5 py-1.5 bg-white text-xs"
                          />
                        </div>
                        <input
                          value={docDescription}
                          onChange={(e) => setDocDescription(e.target.value)}
                          placeholder="Description (optional)"
                          className="w-full rounded border border-slate-300 px-2.5 py-1.5 bg-white text-xs"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="file"
                            required
                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                            onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                            className="text-xs text-slate-600"
                          />
                          <button
                            type="submit"
                            disabled={docSaving}
                            className="px-3.5 py-1.5 rounded bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50"
                          >
                            {docSaving ? 'Saving...' : (docReplacingId ? 'Replace File' : 'Upload File')}
                          </button>
                        </div>
                      </form>
                    )}

                    {(!selectedCase.documents || selectedCase.documents.length === 0) ? (
                      <p className="text-slate-500">No exit documents uploaded or generated yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {selectedCase.documents.map((doc) => (
                          <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-slate-900">{doc.title}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700">
                                  {doc.category || formatStatusLabel(doc.documentType)}
                                </span>
                                {doc.uploadDate && (
                                  <span className="text-[10px] text-slate-400">Date: {doc.uploadDate}</span>
                                )}
                              </div>
                              {doc.description && <p className="text-[11px] text-slate-500 mt-0.5">{doc.description}</p>}
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {doc.filename}{doc.fileSize ? ` · ${(doc.fileSize / 1024).toFixed(1)} KB` : ''}
                                {doc.generatedByName ? ` · By ${doc.generatedByName}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  const blob = await offboardingApi.downloadDocument(doc.id);
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = doc.filename;
                                  a.click();
                                  URL.revokeObjectURL(url);
                                }}
                                className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1 text-[11px] font-medium"
                              >
                                <Download className="h-3.5 w-3.5 text-brand-600" /> Download
                              </button>
                              {canManageCases && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDocReplacingId(doc.id);
                                      setDocTitle(doc.title);
                                      setDocCategory(doc.category || 'General');
                                      setDocDescription(doc.description || '');
                                      setDocUploadDate(doc.uploadDate || new Date().toISOString().slice(0, 10));
                                      setDocFile(null);
                                      setDocUploadOpen(true);
                                    }}
                                    className="px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1 text-[11px]"
                                  >
                                    <Pencil className="h-3 w-3 text-slate-600" /> Replace
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDocDeleteTarget({ id: doc.id, title: doc.title })}
                                    className="px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 inline-flex items-center gap-1 text-[11px]"
                                  >
                                    <Trash2 className="h-3 w-3" /> Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {docDeleteTarget && (
                      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                        <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl space-y-3">
                          <h5 className="text-sm font-bold text-slate-900">Delete Exit Document?</h5>
                          <p className="text-xs text-slate-600">
                            Are you sure you want to delete <strong>{docDeleteTarget.title}</strong>? This action cannot be undone.
                          </p>
                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => setDocDeleteTarget(null)}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await offboardingApi.deleteDocument(docDeleteTarget.id);
                                  onNotify('success', 'Document deleted');
                                  setDocDeleteTarget(null);
                                  await refreshCaseDetail(selectedCase.id);
                                } catch {
                                  onNotify('error', 'Failed to delete document');
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                            >
                              Delete Document
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {caseTab === 'overview' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                      <div><span className="text-slate-400">Exit Type:</span> <strong>{formatStatusLabel(selectedCase.exitType)}</strong> {selectedCase.nonResignationExit && <span className="text-rose-600">(Exception Exit)</span>}</div>
                      <div><span className="text-slate-400">Notice Start Date:</span> <strong>{selectedCase.noticePeriodStartDate || '—'}</strong></div>
                      <div><span className="text-slate-400">Contractual Notice:</span> <strong>{selectedCase.noticePeriodDays ?? '—'} days</strong></div>
                      <div><span className="text-slate-400">Approved LWD:</span> <strong>{selectedCase.approvedLastWorkingDay || selectedCase.proposedLastWorkingDay || '—'}</strong></div>
                      <div><span className="text-slate-400">Remaining Notice:</span> <strong>{selectedCase.remainingNoticeDays ?? 0} days</strong> ({selectedCase.noticePeriodCompleted ? 'Completed/Waived' : 'Active'})</div>
                      {canManageCases && selectedCase.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setNoticeModalOpen(true);
                            setNoticeAction('EXTEND_LWD');
                            setNoticeNewLwd(selectedCase.approvedLastWorkingDay || selectedCase.proposedLastWorkingDay || '');
                            setNoticeBuyout('');
                            setNoticeReason('');
                          }}
                          className="mt-2 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold"
                        >
                          Manage Notice Period / Early Release
                        </button>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                      <div><span className="text-slate-400">Reporting Manager:</span> <strong>{selectedCase.reportingManagerName || '—'}</strong></div>
                      <div><span className="text-slate-400">HR Owner:</span> <strong>{selectedCase.hrOwnerName || '—'}</strong></div>
                      <div><span className="text-slate-400">Exit Reason:</span> <strong>{selectedCase.exitReason || '—'}</strong></div>
                      {selectedCase.exceptionAuthorizationReason && <div><span className="text-slate-400">Auth Reason:</span> <strong>{selectedCase.exceptionAuthorizationReason}</strong></div>}
                      <div><span className="text-slate-400">HR Remarks:</span> <strong>{selectedCase.hrRemarks || '—'}</strong></div>
                    </div>
                  </div>

                  {selectedCase.departmentClearances && selectedCase.departmentClearances.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-semibold text-slate-800">Consolidated Department Clearances</h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {selectedCase.departmentClearances.map((dc) => (
                          <div key={dc.department} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between">
                            <div>
                              <div className="font-semibold text-slate-900">{formatStatusLabel(dc.department)}</div>
                              <div className="text-[11px] text-slate-500">{dc.completedTasks}/{dc.totalTasks} tasks</div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(dc.status)}`}>
                              {formatStatusLabel(dc.status)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REJECT TASK MODAL */}
      {rejectTask && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectNotes.trim()) return;
              void handleApproveTask(rejectTask, false, rejectNotes.trim());
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs"
          >
            <h4 className="text-sm font-bold text-slate-900">Reject Clearance Task</h4>
            <p className="text-slate-500">Task: <strong>{rejectTask.title}</strong></p>
            <textarea required rows={3} value={rejectNotes} onChange={(e) => setRejectNotes(e.target.value)} placeholder="Enter rejection reason for correction..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTask(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">Reject Task</button>
            </div>
          </form>
        </div>
      )}

      {/* INSPECT & PROCESS ASSET RETURN MODAL */}
      {editingAssetReturn && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={(e) => void handleAssetReturnSubmit(e)} className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900">Inspect & Process Asset Return</h4>
            <p className="text-slate-500">
              <strong>{editingAssetReturn.assetName}</strong> ({editingAssetReturn.assetCode}) · Est. Value: ₹{(editingAssetReturn.estimatedAssetValue ?? 0).toLocaleString()}
            </p>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Inspection Disposition *</label>
              <select
                value={arStatus}
                onChange={(e) => { setArStatus(e.target.value as AssetReturnStatus); setArConfirmStep(false); }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white"
              >
                <option value="AWAITING_INSPECTION">Received — Awaiting Inspection</option>
                <option value="RETURNED">Returned in Good Condition (Marks Available)</option>
                <option value="DAMAGED">Returned but Damaged (Generates Recovery)</option>
                <option value="LOST">Missing / Not Returned (Marks Missing & Generates Recovery)</option>
              </select>
            </div>

            {arStatus === 'RETURNED' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Verified Physical Condition</label>
                <select value={arCondition} onChange={(e) => setArCondition(e.target.value as AssetCondition)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="NEW">New</option>
                  <option value="GOOD">Good</option>
                  <option value="FAIR">Fair</option>
                </select>
              </div>
            )}

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Return / Inspection Date</label>
              <input type="date" value={arDate} onChange={(e) => setArDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>

            {(arStatus === 'DAMAGED' || arStatus === 'LOST') && (
              <>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    {arStatus === 'DAMAGED' ? 'Damage Description *' : 'Missing Asset Explanation *'}
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={arDamageDesc}
                    onChange={(e) => setArDamageDesc(e.target.value)}
                    placeholder={arStatus === 'DAMAGED' ? 'Describe physical damage...' : 'Explain circumstances of missing/lost asset...'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {arStatus === 'DAMAGED' && (
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Est. Repair / Replacement Cost (₹)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={arRepairCost}
                        onChange={(e) => setArRepairCost(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </div>
                  )}
                  <div className={arStatus === 'LOST' ? 'col-span-2' : ''}>
                    <label className="font-semibold text-slate-700 block mb-1">Employee Recovery Amount (₹) *</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={arRecoveryAmt}
                      onChange={(e) => setArRecoveryAmt(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Supporting Photo / Inspection Document</label>
                  <input
                    type="file"
                    onChange={(e) => setArEvidenceFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
              </>
            )}

            <textarea rows={2} value={arRemarks} onChange={(e) => setArRemarks(e.target.value)} placeholder="Additional inspection remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />

            {arConfirmStep && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900">
                <strong>Confirm Action:</strong>{' '}
                {arStatus === 'RETURNED'
                  ? 'This will close the allocation and mark the asset AVAILABLE in inventory.'
                  : arStatus === 'DAMAGED'
                  ? 'This will mark the asset DAMAGED / UNDER MAINTENANCE and generate a recovery liability.'
                  : 'This will mark the asset MISSING / LOST (excluded from available inventory) and generate a recovery liability.'}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setEditingAssetReturn(null); setArConfirmStep(false); }} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className={`px-4 py-1.5 rounded-lg text-white font-semibold ${arConfirmStep ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'}`}>
                {arConfirmStep ? 'Confirm & Submit' : (arStatus === 'AWAITING_INSPECTION' ? 'Save' : 'Review & Confirm')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EMPLOYEE HANDOVER MODAL */}
      {handoverAsset && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleEmployeeHandoverSubmit(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Upload className="h-4 w-4 text-brand-600" /> Submit Asset Return Handover
            </h4>
            <p className="text-slate-500">{handoverAsset.assetName} ({handoverAsset.assetCode})</p>
            <textarea
              rows={3}
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              placeholder="Handover details, courier tracking, or explanation..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Supporting Document / Photo (Optional)</label>
              <input type="file" onChange={(e) => setHandoverFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setHandoverAsset(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">Submit for Inspection</button>
            </div>
          </form>
        </div>
      )}

      {/* APPROVE RECOVERY CHARGE MODAL */}
      {approvingRecovery && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleApproveRecovery(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900">Approve Recovery Charge</h4>
            <p className="text-slate-500">{approvingRecovery.assetName} ({approvingRecovery.assetCode}) — {formatStatusLabel(approvingRecovery.reason)}</p>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Approved Recovery Amount (₹) *</label>
              <input type="number" min={0} step="0.01" required value={recApproveAmt} onChange={(e) => setRecApproveAmt(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <textarea rows={2} value={recApproveNotes} onChange={(e) => setRecApproveNotes(e.target.value)} placeholder="Approval remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setApprovingRecovery(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-amber-600 text-white font-semibold">Confirm Approval</button>
            </div>
          </form>
        </div>
      )}

      {/* SETTLE RECOVERY CHARGE MODAL */}
      {settlingRecovery && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSettleRecovery(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900">Settle Asset Recovery Charge</h4>
            <p className="text-slate-600">
              {settlingRecovery.assetName} ({settlingRecovery.assetCode}) · Amount: <strong>₹{settlingRecovery.recoveryAmount.toLocaleString()}</strong>
            </p>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Recovery Method *</label>
              <select value={recSettleMethod} onChange={(e) => setRecSettleMethod(e.target.value as RecoveryMethod)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                <option value="DIRECT_PAYMENT">Direct Payment</option>
                <option value="SALARY_DEDUCTION">Salary Deduction (Payroll Integration)</option>
                <option value="HR_ADJUSTMENT">HR-Approved Recovery Adjustment</option>
              </select>
            </div>
            {recSettleMethod === 'SALARY_DEDUCTION' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Authorize Payroll Record *</label>
                <select required value={recPayrollRecordId} onChange={(e) => setRecPayrollRecordId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="">Select employee payroll record...</option>
                  {payrollOptions.map((p) => (
                    <option key={p.id} value={p.id}>{p.periodLabel} · {p.status} · Net: ₹{p.netSalary.toLocaleString()}</option>
                  ))}
                </select>
              </div>
            )}
            {recSettleMethod === 'DIRECT_PAYMENT' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Payment Transaction Reference *</label>
                <input required value={recSettleRef} onChange={(e) => setRecSettleRef(e.target.value)} placeholder="Receipt / UTR / Bank ref..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            )}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Recovery Date</label>
              <input type="date" value={recSettleDate} onChange={(e) => setRecSettleDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <textarea
              rows={2}
              required={recSettleMethod === 'HR_ADJUSTMENT'}
              value={recSettleNotes}
              onChange={(e) => setRecSettleNotes(e.target.value)}
              placeholder={recSettleMethod === 'HR_ADJUSTMENT' ? 'Mandatory justification for HR adjustment...' : 'Settlement notes...'}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSettlingRecovery(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Confirm Settlement</button>
            </div>
          </form>
        </div>
      )}

      {/* APPROVE ASSET CLEARANCE MODAL */}
      {clearanceConfirmOpen && selectedCase && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleApproveAssetClearance(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Approve Asset Clearance
            </h4>
            <p className="text-slate-600">
              Confirm final asset clearance for <strong>{selectedCase.employeeName}</strong>. All allocated assets must be inspected and any recovery charges must be settled.
            </p>
            <textarea rows={2} value={clearanceRemarks} onChange={(e) => setClearanceRemarks(e.target.value)} placeholder="Asset clearance approval remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setClearanceConfirmOpen(false)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Approve Clearance</button>
            </div>
          </form>
        </div>
      )}

      {/* NOTICE PERIOD ADJUSTMENT MODAL */}
      {noticeModalOpen && selectedCase && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const updated = await offboardingApi.adjustNoticePeriod(selectedCase.id, {
                  action: noticeAction,
                  newLastWorkingDay: noticeNewLwd || undefined,
                  buyoutAmount: noticeBuyout ? Number(noticeBuyout) : undefined,
                  reason: noticeReason.trim(),
                });
                setSelectedCase(updated);
                setNoticeModalOpen(false);
                onNotify('success', 'Notice period updated');
                await loadAll();
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                onNotify('error', msg || 'Failed to update notice period');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs"
          >
            <h4 className="text-sm font-bold text-slate-900">Manage Notice Period</h4>
            <select value={noticeAction} onChange={(e) => setNoticeAction(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="EXTEND_LWD">Extend / Modify Last Working Day</option>
              <option value="APPROVE_EARLY_RELEASE">Approve Early Release</option>
              <option value="WAIVE_NOTICE">Waive Notice Period</option>
              <option value="RECORD_BUYOUT">Record Notice Buyout / Recovery</option>
            </select>
            {noticeAction !== 'RECORD_BUYOUT' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Approved Last Working Day</label>
                <input type="date" value={noticeNewLwd} onChange={(e) => setNoticeNewLwd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            )}
            {noticeAction === 'RECORD_BUYOUT' && (
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Buyout / Notice Recovery Amount (₹)</label>
                <input type="number" min={0} step="0.01" required value={noticeBuyout} onChange={(e) => setNoticeBuyout(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            )}
            <textarea required rows={2} value={noticeReason} onChange={(e) => setNoticeReason(e.target.value)} placeholder="Mandatory explanation for audit history..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNoticeModalOpen(false)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">Save Adjustment</button>
            </div>
          </form>
        </div>
      )}

      {/* COMPLETE OFF-BOARDING MODAL */}
      {completeModal && selectedCase && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleCompleteCase(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" /> Complete Off-Boarding
            </h4>
            <p className="text-slate-600">
              Completing off-boarding for <strong>{selectedCase.employeeName}</strong> will mark their employment as <strong>Exited / Inactive</strong> and revoke active portal access while preserving all historical records.
            </p>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Actual Last Working Day</label>
              <input type="date" required value={compActualLwd} onChange={(e) => setCompActualLwd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <textarea rows={2} value={compRemarks} onChange={(e) => setCompRemarks(e.target.value)} placeholder="Final HR clearance remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCompleteModal(false)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Confirm Exit Completion</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
