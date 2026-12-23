import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Laptop,
  Plus,
  Search,
  Settings,
  Trash2,
  UserMinus,
  XCircle,
  Pencil,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { offboardingApi } from '../../api/offboardingApi';
import type {
  AssetReturnStatus,
  ExitType,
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
  const canManageAssets = hasPerm('offboarding.assets.manage') || canManageCases || hasPerm('assets.manage');
  const canManageSettings = hasPerm('offboarding.settings.manage');

  const [dashboard, setDashboard] = useState<OffboardingDashboard | null>(null);
  const [cases, setCases] = useState<OffboardingCase[]>([]);
  const [eligibleEmployees, setEligibleEmployees] = useState<OffboardingEmployeePrefill[]>([]);
  const [myTasks, setMyTasks] = useState<OffboardingTask[]>([]);
  const [myCase, setMyCase] = useState<OffboardingCase | null>(null);
  const [templates, setTemplates] = useState<OffboardingChecklistTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters for cases
  const [fDept, setFDept] = useState('');
  const [fEmp, setFEmp] = useState('');
  const [fExitType, setFExitType] = useState<'' | ExitType>('');
  const [fStatus, setFStatus] = useState<'' | OffboardingStatus>('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');

  // Initiate Modal
  const [initiateOpen, setInitiateOpen] = useState(false);
  const [selMembershipId, setSelMembershipId] = useState('');
  const [empSearch, setEmpSearch] = useState('');
  const [iExitType, setIExitType] = useState<ExitType>('RESIGNATION');
  const [iExitReason, setIExitReason] = useState('');
  const [iResigDate, setIResigDate] = useState('');
  const [iProposedLwd, setIProposedLwd] = useState('');
  const [iNoticeDays, setINoticeDays] = useState('30');
  const [iNoticeNotes, setINoticeNotes] = useState('');
  const [iHrRemarks, setIHrRemarks] = useState('');

  // Selected Case Detail Modal
  const [selectedCase, setSelectedCase] = useState<OffboardingCase | null>(null);
  const [caseTab, setCaseTab] = useState<'checklist' | 'assets' | 'overview'>('checklist');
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

  // Asset return update modal
  const [editingAssetReturn, setEditingAssetReturn] = useState<OffboardingAssetReturn | null>(null);
  const [arStatus, setArStatus] = useState<AssetReturnStatus>('RETURNED');
  const [arDate, setArDate] = useState(new Date().toISOString().slice(0, 10));
  const [arRemarks, setArRemarks] = useState('');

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
        const [d, cs] = await Promise.all([
          offboardingApi.getDashboard(),
          offboardingApi.listCases(),
        ]);
        setDashboard(d);
        setCases(cs);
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
  }, [activeTab, fDept, fEmp, fExitType, fStatus, fFrom, fTo, onNotify]);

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
      });
      setInitiateOpen(false);
      setSelMembershipId('');
      setIExitReason('');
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
    try {
      await offboardingApi.updateAssetReturn(editingAssetReturn.id, {
        returnStatus: arStatus,
        returnDate: arDate || undefined,
        remarks: arRemarks.trim() || undefined,
      });
      onNotify('success', 'Asset return status updated');
      setEditingAssetReturn(null);
      setArRemarks('');
      if (selectedCase) await refreshCaseDetail(selectedCase.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update asset return');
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
                    {t.status !== 'APPROVED' && t.status !== 'COMPLETED' && (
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

      {loading ? (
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
                            {c.completedTasks}/{c.totalTasks} tasks · {c.pendingAssets} pending assets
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
                    return (
                      <div key={group.caseId} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                          <div>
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
                          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700">
                            {doneCount} / {group.tasks.length} done
                          </span>
                        </div>
                        {renderTaskList(group.tasks, canApproveTasks)}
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
      )}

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
                <label className="font-semibold text-slate-700 block mb-1">Exit Type *</label>
                <select value={iExitType} onChange={(e) => setIExitType(e.target.value as ExitType)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="RESIGNATION">Resignation</option>
                  <option value="TERMINATION">Termination</option>
                  <option value="RETIREMENT">Retirement</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Notice Period (Days)</label>
                <input type="number" min={0} value={iNoticeDays} onChange={(e) => setINoticeDays(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Resignation / Submission Date</label>
                <input type="date" value={iResigDate} onChange={(e) => setIResigDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Proposed Last Working Day</label>
                <input type="date" value={iProposedLwd} onChange={(e) => setIProposedLwd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <textarea rows={2} value={iExitReason} onChange={(e) => setIExitReason(e.target.value)} placeholder="Resignation / exit reason..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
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
              <div className="flex gap-2">
                {(['checklist', 'assets', 'overview'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCaseTab(t)}
                    className={`px-3 py-1.5 rounded-lg font-semibold ${caseTab === t ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {t === 'checklist' ? `Checklist (${selectedCase.completedTasks}/${selectedCase.totalTasks})` :
                     t === 'assets' ? `Allocated Assets (${selectedCase.assetReturns?.length || 0})` : 'Exit Details'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <div className="w-32 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-emerald-600" style={{ width: `${selectedCase.completionPercentage}%` }} />
                </div>
                <span className="font-semibold text-slate-700">{selectedCase.completionPercentage}%</span>
              </div>
            </div>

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
                <div className="space-y-3">
                  {(!selectedCase.assetReturns || selectedCase.assetReturns.length === 0) ? (
                    <div className="text-center py-8 text-slate-500">No allocated company assets found for this employee.</div>
                  ) : (
                    selectedCase.assetReturns.map((ar) => (
                      <div key={ar.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="font-semibold text-slate-900 flex items-center gap-2">
                            <Laptop className="h-4 w-4 text-brand-600" />
                            {ar.assetName} <span className="font-mono text-slate-500">({ar.assetCode})</span>
                          </div>
                          <div className="text-slate-500">
                            Category: {ar.category} · Allocated: {ar.allocationDate || '—'}
                            {ar.returnDate ? ` · Returned: ${ar.returnDate}` : ''}
                          </div>
                          {ar.remarks && <div className="text-slate-600">Remarks: {ar.remarks}</div>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(ar.returnStatus)}`}>
                            {formatStatusLabel(ar.returnStatus)}
                          </span>
                          {canManageAssets && selectedCase.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAssetReturn(ar);
                                setArStatus(ar.returnStatus === 'PENDING' ? 'RETURNED' : ar.returnStatus);
                                setArDate(ar.returnDate || new Date().toISOString().slice(0, 10));
                                setArRemarks(ar.remarks || '');
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium"
                            >
                              Update Return
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {caseTab === 'overview' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                    <div><span className="text-slate-400">Exit Type:</span> <strong>{formatStatusLabel(selectedCase.exitType)}</strong></div>
                    <div><span className="text-slate-400">Resignation Date:</span> <strong>{selectedCase.resignationDate || '—'}</strong></div>
                    <div><span className="text-slate-400">Proposed LWD:</span> <strong>{selectedCase.proposedLastWorkingDay || '—'}</strong></div>
                    <div><span className="text-slate-400">Actual LWD:</span> <strong>{selectedCase.actualLastWorkingDay || '—'}</strong></div>
                    <div><span className="text-slate-400">Notice Period:</span> <strong>{selectedCase.noticePeriodDays ?? '—'} days</strong></div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                    <div><span className="text-slate-400">Reporting Manager:</span> <strong>{selectedCase.reportingManagerName || '—'}</strong></div>
                    <div><span className="text-slate-400">Exit Reason:</span> <strong>{selectedCase.exitReason || '—'}</strong></div>
                    <div><span className="text-slate-400">Notice Notes:</span> <strong>{selectedCase.noticePeriodNotes || '—'}</strong></div>
                    <div><span className="text-slate-400">HR Remarks:</span> <strong>{selectedCase.hrRemarks || '—'}</strong></div>
                  </div>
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

      {/* UPDATE ASSET RETURN MODAL */}
      {editingAssetReturn && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleAssetReturnSubmit(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900">Update Asset Return</h4>
            <p className="text-slate-500">{editingAssetReturn.assetName} ({editingAssetReturn.assetCode})</p>
            <select value={arStatus} onChange={(e) => setArStatus(e.target.value as AssetReturnStatus)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
              <option value="PENDING">Pending</option>
              <option value="RETURNED">Returned (Marks Available in Asset Mgmt)</option>
              <option value="DAMAGED">Damaged (Flags Maintenance)</option>
              <option value="LOST">Lost (Retires Asset)</option>
            </select>
            <input type="date" value={arDate} onChange={(e) => setArDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <textarea rows={2} value={arRemarks} onChange={(e) => setArRemarks(e.target.value)} placeholder="Return condition / remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingAssetReturn(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">Save</button>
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
