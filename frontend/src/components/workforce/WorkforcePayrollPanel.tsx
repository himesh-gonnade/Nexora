import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, Calculator, Play, Lock, Download, Plus, CheckCircle2, CreditCard, PauseCircle, ExternalLink, FlaskConical, X, AlertCircle } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import { ScrollableTableWrapper } from '../common/ScrollableTableWrapper';
import type {
  CompensationModel,
  WfCompensation,
  WfEmployeeOption,
  WfPayrollPeriod,
  WfPayrollRecord,
  WfProject,
  WfSalaryStructure,
  WfWorkingDaysPreview,
} from '../../types/workforce';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';
import { PayslipModal } from './PayslipModal';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforcePayrollPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'periods' | 'compensation' | 'formulas'>('periods');
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [projects, setProjects] = useState<WfProject[]>([]);
  const [structures, setStructures] = useState<WfSalaryStructure[]>([]);
  const [compensations, setCompensations] = useState<WfCompensation[]>([]);
  const [periods, setPeriods] = useState<WfPayrollPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [records, setRecords] = useState<WfPayrollRecord[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [payslipRecord, setPayslipRecord] = useState<WfPayrollRecord | null>(null);

  // Formula Builder
  const [fName, setFName] = useState('');
  const [fModel, setFModel] = useState<CompensationModel>('MONTHLY_FIXED');
  const [fExpr, setFExpr] = useState('BASIC_SALARY + INCENTIVES + BONUS - DEDUCTIONS');
  const [previewResult, setPreviewResult] = useState<string>('');

  // Formula Testing Modal
  const [testingFormula, setTestingFormula] = useState<{ name: string; expression: string; roundingRule?: string } | null>(null);
  const [testVars, setTestVars] = useState<Record<string, string>>({});
  const [testFieldErrors, setTestFieldErrors] = useState<Record<string, string>>({});
  const [testLoading, setTestLoading] = useState(false);
  const [testOutcome, setTestOutcome] = useState<{ valid: boolean; result?: number; message?: string } | null>(null);

  const extractFormulaVariables = useCallback((expr: string): string[] => {
    const reserved = new Set(['IF', 'MIN', 'MAX', 'ROUND']);
    const matches = expr.toUpperCase().match(/[A-Z_][A-Z0-9_]*/g) || [];
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const token of matches) {
      if (!reserved.has(token) && !seen.has(token)) {
        seen.add(token);
        ordered.push(token);
      }
    }
    return ordered;
  }, []);

  const openTestModal = (name: string, expression: string, roundingRule?: string) => {
    const vars = extractFormulaVariables(expression);
    const initial: Record<string, string> = {};
    vars.forEach((v) => {
      initial[v] = '';
    });
    setTestingFormula({ name, expression, roundingRule });
    setTestVars(initial);
    setTestFieldErrors({});
    setTestOutcome(null);
  };

  const handleRunFormulaTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testingFormula) return;
    const vars = extractFormulaVariables(testingFormula.expression);
    const errs: Record<string, string> = {};
    const numericMap: Record<string, number> = {};
    for (const v of vars) {
      const raw = (testVars[v] ?? '').trim();
      if (!raw) {
        errs[v] = 'Value is required';
        continue;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        errs[v] = 'Enter a valid number';
        continue;
      }
      numericMap[v] = num;
    }
    setTestFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setTestOutcome({ valid: false, message: 'Please provide valid numerical values for all required formula variables.' });
      return;
    }
    setTestLoading(true);
    setTestOutcome(null);
    try {
      const res = await workforceApi.previewFormula(testingFormula.expression, numericMap);
      setTestOutcome(res);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setTestOutcome({ valid: false, message: msg || 'Failed to evaluate formula' });
    } finally {
      setTestLoading(false);
    }
  };

  // Dynamic Compensation Form
  const [cEmp, setCEmp] = useState('');
  const [cStruct, setCStruct] = useState('');
  const [cModel, setCModel] = useState<CompensationModel>('MONTHLY_FIXED');
  const [cMonthly, setCMonthly] = useState('30000');
  const [cAnnualCtc, setCAnnualCtc] = useState('360000');
  const [cMonthlyCtc, setCMonthlyCtc] = useState('30000');
  const [cBasic, setCBasic] = useState('15000');
  const [cHra, setCHra] = useState('6000');
  const [cSpecialAllowances, setCSpecialAllowances] = useState('5000');
  const [cOtherAllowances, setCOtherAllowances] = useState('4000');
  const [cAllowances, setCAllowances] = useState('15000');
  const [cPf, setCPf] = useState('1800');
  const [cPt, setCPt] = useState('200');
  const [cOtherDeductions, setCOtherDeductions] = useState('0');
  const [cDaily, setCDaily] = useState('1000');
  const [cHourly, setCHourly] = useState('150');
  const [cProjectId, setCProjectId] = useState('');
  const [cMilestoneType, setCMilestoneType] = useState('MILESTONE');
  const [cProjectAmt, setCProjectAmt] = useState('0');
  const [cCriteria, setCCriteria] = useState('');
  const [cDeductions, setCDeductions] = useState('2000');
  const [cFreq, setCFreq] = useState('MONTHLY');
  const [cEffective, setCEffective] = useState(new Date().toISOString().slice(0, 10));
  const [missingSalaryWarning, setMissingSalaryWarning] = useState(false);

  // Auto-fetch saved salary structure when HR selects an employee
  useEffect(() => {
    if (!cEmp) {
      setMissingSalaryWarning(false);
      return;
    }
    const activeComp = compensations.find((c) => c.membershipId === cEmp && c.active) || compensations.find((c) => c.membershipId === cEmp);
    if (activeComp) {
      setMissingSalaryWarning(false);
      setCModel(activeComp.compensationModel);
      setCStruct(activeComp.salaryStructureId || '');
      setCMonthly(String(activeComp.monthlyGrossSalary || activeComp.monthlySalary || 0));
      setCAnnualCtc(String(activeComp.annualCtc || 0));
      setCMonthlyCtc(String(activeComp.monthlyCtc || activeComp.monthlySalary || 0));
      setCBasic(String(activeComp.basicSalary || 0));
      setCHra(String(activeComp.hra || 0));
      setCSpecialAllowances(String(activeComp.specialAllowances || 0));
      setCOtherAllowances(String(activeComp.otherAllowances || 0));
      setCAllowances(String(activeComp.allowances || 0));
      setCPf(String(activeComp.providentFund || 0));
      setCPt(String(activeComp.professionalTax || 0));
      setCOtherDeductions(String(activeComp.otherDeductions || 0));
      setCDaily(String(activeComp.dailyRate || 0));
      setCHourly(String(activeComp.hourlyRate || 0));
      setCDeductions(String(activeComp.defaultDeductions || 0));
      setCFreq(activeComp.payrollFrequency || 'MONTHLY');
      setCEffective(activeComp.effectiveFrom || new Date().toISOString().slice(0, 10));
    } else {
      setMissingSalaryWarning(true);
    }
  }, [cEmp, compensations]);

  // New Period
  const [pMonth, setPMonth] = useState('');
  const [pName, setPName] = useState('');
  const [pStart, setPStart] = useState('');
  const [pEnd, setPEnd] = useState('');
  const [pDays, setPDays] = useState('');
  const [daysPreview, setDaysPreview] = useState<WfWorkingDaysPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const handleMonthSelect = (ym: string) => {
    setPMonth(ym);
    if (!ym) return;
    const [yStr, mStr] = ym.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    if (!year || !month) return;
    const lastDay = new Date(year, month, 0).getDate();
    const start = `${yStr}-${mStr}-01`;
    const end = `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`;
    const label = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    setPStart(start);
    setPEnd(end);
    setPName(label);
  };

  useEffect(() => {
    if (!pStart || !pEnd || pEnd < pStart) {
      setDaysPreview(null);
      setPDays('');
      return;
    }
    let active = true;
    setLoadingPreview(true);
    workforceApi
      .previewWorkingDays(pStart, pEnd)
      .then((res) => {
        if (!active) return;
        setDaysPreview(res);
        setPDays(String(res.scheduledWorkingDays));
      })
      .catch(() => {
        if (active) setDaysPreview(null);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [pStart, pEnd]);

  const canManage = hasPerm('workforce.payroll.manage');

  const loadReferenceData = useCallback(async () => {
    try {
      const [emps, projs, structs, comps, pers, vars] = await Promise.all([
        workforceApi.listEmployees(),
        workforceApi.listProjects().catch(() => []),
        workforceApi.listStructures(),
        workforceApi.listCompensations(),
        workforceApi.listPeriods(),
        workforceApi.listFormulaVariables(),
      ]);
      setEmployees(emps);
      setProjects(projs);
      setStructures(structs);
      setCompensations(comps);
      setPeriods(pers);
      setVariables(vars);
      if (pers.length > 0) {
        setSelectedPeriodId((prev) => prev || pers[0].id);
      }
    } catch {
      onNotify('error', 'Failed to load payroll data');
    }
  }, [onNotify]);

  useEffect(() => {
    void loadReferenceData();
  }, [loadReferenceData]);

  const reloadRecords = useCallback(async () => {
    if (!selectedPeriodId) return;
    await workforceApi.listPeriodRecords(selectedPeriodId).then(setRecords).catch(() => setRecords([]));
  }, [selectedPeriodId]);

  useEffect(() => {
    void reloadRecords();
  }, [reloadRecords]);

  const kpis = useMemo(() => {
    const eligible = compensations.filter((c) => c.active).length;
    const pending = records.filter((r) => ['ESTIMATED', 'DRAFT', 'PENDING_REVIEW', 'PENDING_APPROVAL'].includes(r.status)).length;
    const approved = records.filter((r) => ['APPROVED', 'PAID', 'FINALIZED'].includes(r.status)).length;
    const paidCount = records.filter((r) => r.status === 'PAID').length;
    const unpaidCount = records.filter((r) => r.status !== 'PAID').length;
    const totalGross = records.reduce((s, r) => s + (r.grossSalary ?? r.basicSalary), 0);
    const totalNet = records.reduce((s, r) => s + r.netSalary, 0);
    return {
      totalEmployees: employees.length,
      eligible,
      pending,
      approved,
      totalGross,
      totalNet,
      paidCount,
      unpaidCount,
    };
  }, [employees.length, compensations, records]);

  const handlePreview = async () => {
    const res = await workforceApi.previewFormula(fExpr, {
      BASIC_SALARY: 20000, MONTHLY_SALARY: 20000, DAILY_RATE: 800, HOURLY_RATE: 150,
      TOTAL_SCHEDULED_DAYS: 25, APPROVED_PRESENT_DAYS: 22, APPROVED_HALF_DAYS: 2,
      PAYABLE_DAYS: 23, APPROVED_HOURS: 120, APPROVED_PROJECT_EARNINGS: 5000,
      INCENTIVES: 1500, BONUS: 1000, DEDUCTIONS: 500, LEAVE_DEDUCTIONS: 0,
    });
    setPreviewResult(res.valid ? `Valid — Sample Result: ₹${res.result}` : `Error: ${res.message}`);
  };

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await workforceApi.createStructure({ name: fName, compensationModel: fModel, formulaExpression: fExpr });
      setFName('');
      onNotify('success', 'Salary structure & formula saved');
      workforceApi.listStructures().then(setStructures).catch(() => {});
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Invalid formula');
    }
  };

  const handleSaveComp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cEmp) return;
    try {
      await workforceApi.saveCompensation({
        membershipId: cEmp,
        salaryStructureId: cStruct || undefined,
        compensationModel: cModel,
        monthlySalary: cModel === 'MONTHLY_FIXED' ? Number(cMonthly) || 0 : 0,
        monthlyGrossSalary: cModel === 'MONTHLY_FIXED' ? Number(cMonthly) || 0 : 0,
        annualCtc: cModel === 'MONTHLY_FIXED' ? Number(cAnnualCtc) || 0 : 0,
        monthlyCtc: cModel === 'MONTHLY_FIXED' ? Number(cMonthlyCtc) || 0 : 0,
        basicSalary: cModel === 'MONTHLY_FIXED' ? Number(cBasic) || 0 : 0,
        hra: cModel === 'MONTHLY_FIXED' ? Number(cHra) || 0 : 0,
        specialAllowances: cModel === 'MONTHLY_FIXED' ? Number(cSpecialAllowances) || 0 : 0,
        otherAllowances: cModel === 'MONTHLY_FIXED' ? Number(cOtherAllowances) || 0 : 0,
        allowances: Number(cAllowances) || 0,
        providentFund: Number(cPf) || 0,
        professionalTax: Number(cPt) || 0,
        otherDeductions: Number(cOtherDeductions) || 0,
        dailyRate: cModel === 'DAILY_WAGE' ? Number(cDaily) || 0 : 0,
        hourlyRate: cModel === 'HOURLY' ? Number(cHourly) || 0 : 0,
        projectId: cModel === 'PROJECT_BASED' ? cProjectId || undefined : undefined,
        milestonePaymentType: cModel === 'PROJECT_BASED' ? cMilestoneType : undefined,
        projectAmount: cModel === 'PROJECT_BASED' ? Number(cProjectAmt) || 0 : 0,
        completionCriteria: cModel === 'PROJECT_BASED' ? cCriteria : undefined,
        defaultDeductions: Number(cDeductions) || 0,
        payrollFrequency: cFreq,
        effectiveFrom: cEffective,
      });
      onNotify('success', 'Employee compensation updated');
      workforceApi.listCompensations().then(setCompensations).catch(() => {});
    } catch {
      onNotify('error', 'Failed to save compensation');
    }
  };

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pStart && pEnd && pEnd < pStart) {
      onNotify('error', 'End date cannot be earlier than start date');
      return;
    }
    try {
      const created = await workforceApi.createPeriod({
        name: pName,
        startDate: pStart,
        endDate: pEnd,
        scheduledWorkingDays: pDays ? Number(pDays) : undefined,
      });
      setPMonth(''); setPName(''); setPStart(''); setPEnd(''); setPDays(''); setDaysPreview(null);
      setPeriods((prev) => [created, ...prev]);
      setSelectedPeriodId(created.id);
      onNotify('success', 'Payroll period created with policy-calculated working days');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to create payroll period');
    }
  };

  const selectedPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) || null,
    [periods, selectedPeriodId]
  );

  const handleRecordAction = async (action: () => Promise<unknown>, successMsg: string) => {
    try {
      await action();
      onNotify('success', successMsg);
      await reloadRecords();
      workforceApi.listPeriods().then(setPeriods).catch(() => {});
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Action failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Wallet className="h-5 w-5 text-indigo-600" /> Payroll &amp; Salary Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Connected to employee compensation, approved attendance, verified bank accounts, and project milestones.
          </p>
        </div>
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg text-xs">
          {([
            ['periods', 'Payroll Dashboard'],
            ['compensation', 'Employee Compensation'],
            ['formulas', 'Salary Formulas'],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-md font-medium transition ${tab === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'periods' && (
        <div className="space-y-5">
          {/* 8 KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Employees', value: kpis.totalEmployees, cls: 'text-slate-900' },
              { label: 'Eligible for Payroll', value: kpis.eligible, cls: 'text-indigo-700' },
              { label: 'Payroll Pending', value: kpis.pending, cls: 'text-amber-700' },
              { label: 'Payroll Approved', value: kpis.approved, cls: 'text-emerald-700' },
              { label: 'Total Gross Payroll', value: `₹${kpis.totalGross.toLocaleString()}`, cls: 'text-slate-900' },
              { label: 'Total Net Payroll', value: `₹${kpis.totalNet.toLocaleString()}`, cls: 'text-indigo-700' },
              { label: 'Payments Completed', value: kpis.paidCount, cls: 'text-emerald-700' },
              { label: 'Payments Pending', value: kpis.unpaidCount, cls: 'text-rose-700' },
            ].map((k) => (
              <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="text-[11px] font-medium text-slate-500 uppercase">{k.label}</div>
                <div className={`text-lg font-semibold mt-1 tabular-nums ${k.cls}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {canManage && (
            <form onSubmit={(e) => void handleCreatePeriod(e)} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-slate-900">Create Payroll Period (Auto Working-Day Calculation)</div>
                <div className="text-[11px] text-slate-500">Pick a month or custom date range; weekly offs &amp; holidays are excluded automatically.</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Select Month (Optional)</label>
                  <input type="month" value={pMonth} onChange={(e) => handleMonthSelect(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Period Name *</label>
                  <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="e.g. December 2026" className="w-full rounded-lg border border-slate-200 px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Start Date *</label>
                  <input required type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">End Date *</label>
                  <input required type="date" min={pStart || undefined} value={pEnd} onChange={(e) => setPEnd(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">Scheduled Working Days</label>
                  <input type="number" min={1} value={pDays} onChange={(e) => setPDays(e.target.value)} placeholder={loadingPreview ? 'Calculating...' : 'Auto'} className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 bg-slate-50 font-semibold" />
                </div>
                <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">
                  <Plus className="h-3.5 w-3.5" /> Create Period
                </button>
              </div>
              {daysPreview && (
                <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-slate-700">
                  <span>Calendar Days: <strong className="text-slate-900">{daysPreview.totalCalendarDays}</strong></span>
                  <span>Weekly Offs ({daysPreview.weeklyOffPolicy}): <strong className="text-slate-900">{daysPreview.weeklyOffDays}</strong></span>
                  <span>Company Holidays: <strong className="text-slate-900">{daysPreview.companyHolidays}</strong></span>
                  <span>Scheduled Working Days: <strong className="text-indigo-700 text-xs">{daysPreview.scheduledWorkingDays}</strong></span>
                </div>
              )}
            </form>
          )}

          <div className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPeriodId(p.id)}
                className={`rounded-xl border px-4 py-2.5 text-left text-xs transition ${selectedPeriodId === p.id ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 bg-white'}`}
              >
                <div className="font-semibold text-slate-900">{p.name}</div>
                <div className="text-slate-500">{formatStatusLabel(p.status)} · {p.scheduledWorkingDays} working days · ₹{p.totalNetSalary.toLocaleString()}</div>
              </button>
            ))}
          </div>

          {selectedPeriod && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Payroll Period</div>
                <div className="font-bold text-slate-900 mt-0.5">{selectedPeriod.name}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Period Start Date</div>
                <div className="font-semibold text-slate-800 mt-0.5">{selectedPeriod.startDate}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Period End Date</div>
                <div className="font-semibold text-slate-800 mt-0.5">{selectedPeriod.endDate}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Total Calendar Days</div>
                <div className="font-bold text-slate-900 mt-0.5">{selectedPeriod.totalCalendarDays}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  Weekly Off Days {selectedPeriod.weeklyOffPolicy ? `(${selectedPeriod.weeklyOffPolicy})` : ''}
                </div>
                <div className="font-bold text-amber-700 mt-0.5">{selectedPeriod.weeklyOffDays}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Company Holidays</div>
                <div className="font-bold text-sky-700 mt-0.5">{selectedPeriod.companyHolidays}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Scheduled Working Days</div>
                <div className="font-bold text-indigo-700 text-sm mt-0.5">{selectedPeriod.scheduledWorkingDays}</div>
              </div>
            </div>
          )}

          {selectedPeriodId && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">Employee Payroll Records ({records.length})</span>
                {canManage && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRecordAction(() => workforceApi.processPeriod(selectedPeriodId), 'Payroll calculated from approved attendance & compensation')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
                    >
                      <Play className="h-3.5 w-3.5" /> Process Payroll
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRecordAction(() => workforceApi.finalizePeriod(selectedPeriodId), 'Payroll period finalized & locked')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800"
                    >
                      <Lock className="h-3.5 w-3.5" /> Finalize All
                    </button>
                  </div>
                )}
              </div>
              <ScrollableTableWrapper>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Employee</th>
                      <th className="px-4 py-2.5">Model</th>
                      <th className="px-4 py-2.5">Days / Hours</th>
                      <th className="px-4 py-2.5">Gross</th>
                      <th className="px-4 py-2.5">Deductions</th>
                      <th className="px-4 py-2.5">Net Pay</th>
                      <th className="px-4 py-2.5">Bank</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.length === 0 ? (
                      <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-400">No records yet. Click &ldquo;Process Payroll&rdquo; to compute salaries.</td></tr>
                    ) : (
                      records.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/dashboard/hr/workforce/compensation/${r.membershipId}`)}
                              className="font-medium text-indigo-700 hover:underline text-left"
                            >
                              {r.employeeName}
                            </button>
                          </td>
                          <td className="px-4 py-2.5">{formatStatusLabel(r.compensationModel)}</td>
                          <td className="px-4 py-2.5">{r.payableDays}d · {formatDurationHM(Math.round(r.approvedHours * 60))}</td>
                          <td className="px-4 py-2.5">₹{(r.grossSalary ?? r.basicSalary).toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-rose-700">₹{(r.deductions + r.leaveDeductions).toLocaleString()}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">₹{r.netSalary.toLocaleString()}</td>
                          <td className="px-4 py-2.5">
                            {r.bankVerified ? (
                              <span className="font-mono text-emerald-700">{r.bankAccountMasked || 'Verified'}</span>
                            ) : (
                              <span className="text-amber-700">Unverified</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>{formatStatusLabel(r.status)}</span></td>
                          <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                            {canManage && ['ESTIMATED', 'DRAFT', 'PENDING_REVIEW', 'PENDING_APPROVAL', 'ON_HOLD'].includes(r.status) && (
                              <button type="button" onClick={() => void handleRecordAction(() => workforceApi.approveRecord(r.id), 'Payroll approved')} className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                            )}
                            {canManage && ['APPROVED', 'FINALIZED'].includes(r.status) && (
                              <button type="button" onClick={() => void handleRecordAction(() => workforceApi.markRecordPaid(r.id), 'Payment recorded as Paid')} className="inline-flex items-center gap-0.5 text-indigo-700 hover:underline font-medium">
                                <CreditCard className="h-3.5 w-3.5" /> Mark Paid
                              </button>
                            )}
                            {canManage && ['PENDING_APPROVAL', 'PENDING_REVIEW', 'APPROVED'].includes(r.status) && (
                              <button type="button" onClick={() => void handleRecordAction(() => workforceApi.holdRecord(r.id), 'Payroll placed On Hold')} className="inline-flex items-center gap-0.5 text-amber-700 hover:underline font-medium">
                                <PauseCircle className="h-3.5 w-3.5" /> Hold
                              </button>
                            )}
                            <button type="button" onClick={() => setPayslipRecord(r)} className="inline-flex items-center gap-0.5 text-slate-700 hover:text-indigo-700 font-medium">
                              <Download className="h-3.5 w-3.5" /> Payslip
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </ScrollableTableWrapper>
            </div>
          )}
        </div>
      )}

      {tab === 'compensation' && (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={(e) => void handleSaveComp(e)} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
              <div className="font-semibold text-sm text-slate-900">Assign / Auto-Fetch Employee Salary Structure</div>
              {missingSalaryWarning && cEmp && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-800 font-medium">
                  No saved salary structure found for this employee. Configure and save their salary details below before processing payroll.
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Employee *</span>
                  <select required value={cEmp} onChange={(e) => setCEmp(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                    <option value="">Select Employee</option>
                    {employees.map((emp) => <option key={emp.membershipId} value={emp.membershipId}>{emp.fullName}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Compensation Model *</span>
                  <select value={cModel} onChange={(e) => setCModel(e.target.value as CompensationModel)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                    <option value="MONTHLY_FIXED">Fixed Monthly Salary</option>
                    <option value="DAILY_WAGE">Daily Wage</option>
                    <option value="HOURLY">Hourly Wage</option>
                    <option value="PROJECT_BASED">Project-Based Payment</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Effective Date *</span>
                  <input required type="date" value={cEffective} onChange={(e) => setCEffective(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Payment Frequency</span>
                  <select value={cFreq} onChange={(e) => setCFreq(e.target.value)} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                    <option value="MONTHLY">Monthly</option>
                    <option value="BIWEEKLY">Bi-Weekly</option>
                    <option value="MILESTONE">Per Milestone</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-4">
                {cModel === 'MONTHLY_FIXED' && (
                  <>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Monthly Gross Salary (₹) *</span>
                      <input
                        type="number"
                        step="0.01"
                        value={cMonthly}
                        onChange={(e) => {
                          setCMonthly(e.target.value);
                          setCAnnualCtc(String((Number(e.target.value) || 0) * 12));
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                      />
                      <span className="text-[11px] text-slate-500">Example: ₹30,000/mo</span>
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Annual CTC / Package (₹)</span>
                      <input type="number" step="0.01" value={cAnnualCtc} onChange={(e) => { setCAnnualCtc(e.target.value); setCMonthlyCtc(String(Math.round((Number(e.target.value) || 0) / 12))); }} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Monthly CTC (₹)</span>
                      <input type="number" step="0.01" value={cMonthlyCtc} onChange={(e) => setCMonthlyCtc(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Basic Salary (₹)</span>
                      <input type="number" step="0.01" value={cBasic} onChange={(e) => setCBasic(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">HRA (₹)</span>
                      <input type="number" step="0.01" value={cHra} onChange={(e) => setCHra(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Special Allowances (₹)</span>
                      <input type="number" step="0.01" value={cSpecialAllowances} onChange={(e) => setCSpecialAllowances(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Other Allowances (₹)</span>
                      <input type="number" step="0.01" value={cOtherAllowances} onChange={(e) => setCOtherAllowances(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Provident Fund (PF) (₹)</span>
                      <input type="number" step="0.01" value={cPf} onChange={(e) => setCPf(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Professional Tax (PT) (₹)</span>
                      <input type="number" step="0.01" value={cPt} onChange={(e) => setCPt(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Other Deductions (₹)</span>
                      <input type="number" step="0.01" value={cOtherDeductions} onChange={(e) => setCOtherDeductions(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                  </>
                )}

                {cModel === 'DAILY_WAGE' && (
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-medium text-slate-700">Daily Rate (₹) *</span>
                    <input type="number" step="0.01" value={cDaily} onChange={(e) => setCDaily(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    <span className="text-[11px] text-slate-500">Calculation: Payable Days × Daily Rate (e.g. 20 days × ₹1,000 = ₹20,000)</span>
                  </label>
                )}

                {cModel === 'HOURLY' && (
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-medium text-slate-700">Hourly Rate (₹) *</span>
                    <input type="number" step="0.01" value={cHourly} onChange={(e) => setCHourly(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    <span className="text-[11px] text-slate-500">Calculation: Approved Hours × Hourly Rate (e.g. 160h × ₹150 = ₹24,000)</span>
                  </label>
                )}

                {cModel === 'PROJECT_BASED' && (
                  <>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Project</span>
                      <select value={cProjectId} onChange={(e) => setCProjectId(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                        <option value="">Select Project</option>
                        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Payment Type</span>
                      <select value={cMilestoneType} onChange={(e) => setCMilestoneType(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                        <option value="MILESTONE">Milestone-Based</option>
                        <option value="FIXED_PROJECT">Fixed Project</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Project / Milestone Amount (₹)</span>
                      <input type="number" step="0.01" value={cProjectAmt} onChange={(e) => setCProjectAmt(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                      <span className="text-[11px] text-slate-500">Only completed &amp; approved milestones become payable.</span>
                    </label>
                    <label className="space-y-1">
                      <span className="font-medium text-slate-700">Completion Criteria</span>
                      <input value={cCriteria} onChange={(e) => setCCriteria(e.target.value)} placeholder="Deliverables & approval criteria" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                    </label>
                  </>
                )}

                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Allowances (₹)</span>
                  <input type="number" step="0.01" value={cAllowances} onChange={(e) => setCAllowances(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Deductions (₹)</span>
                  <input type="number" step="0.01" value={cDeductions} onChange={(e) => setCDeductions(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Formula Structure</span>
                  <select value={cStruct} onChange={(e) => setCStruct(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2">
                    <option value="">Default Formula</option>
                    {structures.map((s) => <option key={s.id} value={s.id}>{s.name} (v{s.currentVersion})</option>)}
                  </select>
                </label>
                <div className="flex items-end">
                  <button type="submit" className="w-full px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
                    Assign Compensation
                  </button>
                </div>
              </div>
            </form>
          )}

          <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Compensation Model</th>
                  <th className="px-4 py-2.5">Applicable Rate / Salary</th>
                  <th className="px-4 py-2.5">Frequency</th>
                  <th className="px-4 py-2.5">Effective From</th>
                  <th className="px-4 py-2.5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {compensations.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.employeeName}</td>
                    <td className="px-4 py-2.5">{formatStatusLabel(c.compensationModel)}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {c.compensationModel === 'MONTHLY_FIXED'
                        ? `₹${c.monthlySalary.toLocaleString()}/mo (CTC ₹${(c.annualCtc || c.monthlySalary * 12).toLocaleString()})`
                        : c.compensationModel === 'DAILY_WAGE'
                          ? `₹${c.dailyRate.toLocaleString()}/day`
                          : c.compensationModel === 'HOURLY'
                            ? `₹${c.hourlyRate.toLocaleString()}/hr`
                            : `₹${(c.projectAmount || 0).toLocaleString()} (${c.projectName || 'Project'})`}
                    </td>
                    <td className="px-4 py-2.5">{formatStatusLabel(c.payrollFrequency)}</td>
                    <td className="px-4 py-2.5">{c.effectiveFrom}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/hr/workforce/compensation/${c.membershipId}`)}
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                      >
                        View Full Profile <ExternalLink className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableWrapper>
        </div>
      )}

      {tab === 'formulas' && (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={(e) => void handleCreateStructure(e)} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                <Calculator className="h-4 w-4 text-indigo-600" /> Safe Salary Formula Builder
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={fName} onChange={(e) => setFName(e.target.value)} placeholder="Structure Name *" className="rounded-lg border border-slate-200 px-3 py-2" />
                <select value={fModel} onChange={(e) => setFModel(e.target.value as CompensationModel)} className="rounded-lg border border-slate-200 px-3 py-2 bg-white">
                  <option value="MONTHLY_FIXED">Fixed Monthly Salary</option>
                  <option value="DAILY_WAGE">Daily Wage</option>
                  <option value="HOURLY">Hourly Wage</option>
                  <option value="PROJECT_BASED">Project-Based</option>
                </select>
              </div>
              <textarea rows={2} value={fExpr} onChange={(e) => setFExpr(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
              <div className="flex flex-wrap gap-1.5">
                {variables.map((v) => (
                  <button key={v} type="button" onClick={() => setFExpr((prev) => `${prev} ${v}`)} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono text-[11px] hover:bg-indigo-100">
                    {v}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void handlePreview()} className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white font-medium hover:bg-slate-50">Validate &amp; Preview</button>
                <button type="button" onClick={() => openTestModal(fName.trim() || 'Draft Formula', fExpr)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 font-medium hover:bg-indigo-100">
                  <FlaskConical className="h-3.5 w-3.5" /> Test Formula
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Save Structure</button>
                {previewResult && <span className={`font-medium ${previewResult.startsWith('Valid') ? 'text-emerald-700' : 'text-rose-600'}`}>{previewResult}</span>}
              </div>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {structures.map((s) => (
              <div key={s.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900">{s.name}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">v{s.currentVersion} · {formatStatusLabel(s.compensationModel)}</span>
                </div>
                <div className="font-mono text-[11px] bg-slate-50 border border-slate-200 rounded p-2 break-all">{s.formulaExpression}</div>
                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => openTestModal(s.name, s.formulaExpression, s.roundingRule)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 transition"
                  >
                    <FlaskConical className="h-3.5 w-3.5" /> Test Formula
                  </button>
                </div>
              </div>
            ))}
          </div>

          {testingFormula && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-indigo-600" />
                    <h4 className="font-bold text-sm text-slate-900">Test Salary Formula — {testingFormula.name}</h4>
                  </div>
                  <button type="button" onClick={() => setTestingFormula(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <form onSubmit={(e) => void handleRunFormulaTest(e)} className="p-5 space-y-4 text-xs">
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-slate-500 mb-1">Configured Expression</div>
                    <div className="font-mono text-[11px] bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-800 break-all">
                      {testingFormula.expression}
                    </div>
                  </div>

                  {extractFormulaVariables(testingFormula.expression).length === 0 ? (
                    <p className="text-slate-500">This formula does not reference any variables. Click Calculate / Test to evaluate it.</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="text-[11px] font-semibold uppercase text-slate-500">Enter Sample Variable Values</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {extractFormulaVariables(testingFormula.expression).map((v) => (
                          <div key={v}>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {formatStatusLabel(v)} <span className="font-mono text-[10px] text-slate-400">({v})</span> *
                            </label>
                            <input
                              type="number"
                              step="any"
                              value={testVars[v] ?? ''}
                              onChange={(e) => {
                                setTestVars((prev) => ({ ...prev, [v]: e.target.value }));
                                if (testFieldErrors[v]) {
                                  setTestFieldErrors((prev) => {
                                    const next = { ...prev };
                                    delete next[v];
                                    return next;
                                  });
                                }
                              }}
                              placeholder="0"
                              className={`w-full rounded-lg border px-3 py-2 text-xs ${
                                testFieldErrors[v] ? 'border-rose-400 bg-rose-50/40 focus:ring-rose-200' : 'border-slate-300'
                              }`}
                            />
                            {testFieldErrors[v] && <div className="text-[11px] text-rose-600 mt-0.5">{testFieldErrors[v]}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {testOutcome && (
                    <div
                      className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                        testOutcome.valid
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      {testOutcome.valid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        {testOutcome.valid ? (
                          <>
                            <div className="font-semibold">Formula Valid — Calculated Salary Output</div>
                            <div className="text-lg font-bold text-emerald-700 mt-0.5">
                              ₹{(testOutcome.result ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-semibold">Formula Evaluation Error</div>
                            <div className="mt-0.5">{testOutcome.message}</div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setTestingFormula(null)}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={testLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-60"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      {testLoading ? 'Calculating...' : 'Calculate / Test'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {payslipRecord && <PayslipModal record={payslipRecord} onClose={() => setPayslipRecord(null)} />}
    </div>
  );
};
