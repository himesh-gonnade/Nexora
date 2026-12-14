import React, { useCallback, useEffect, useState } from 'react';
import { Wallet, Calculator, Play, Lock, Download, Plus } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type {
  CompensationModel,
  WfCompensation,
  WfEmployeeOption,
  WfPayrollPeriod,
  WfPayrollRecord,
  WfSalaryStructure,
} from '../../types/workforce';
import { formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforcePayrollPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [tab, setTab] = useState<'periods' | 'compensation' | 'formulas'>('periods');
  const [employees, setEmployees] = useState<WfEmployeeOption[]>([]);
  const [structures, setStructures] = useState<WfSalaryStructure[]>([]);
  const [compensations, setCompensations] = useState<WfCompensation[]>([]);
  const [periods, setPeriods] = useState<WfPayrollPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [records, setRecords] = useState<WfPayrollRecord[]>([]);
  const [variables, setVariables] = useState<string[]>([]);

  // Formula Builder
  const [fName, setFName] = useState('');
  const [fModel, setFModel] = useState<CompensationModel>('MONTHLY_FIXED');
  const [fExpr, setFExpr] = useState('BASIC_SALARY + INCENTIVES + BONUS - DEDUCTIONS');
  const [previewResult, setPreviewResult] = useState<string>('');

  // Assign Compensation
  const [cEmp, setCEmp] = useState('');
  const [cStruct, setCStruct] = useState('');
  const [cModel, setCModel] = useState<CompensationModel>('MONTHLY_FIXED');
  const [cMonthly, setCMonthly] = useState('0');
  const [cDaily, setCDaily] = useState('0');
  const [cHourly, setCHourly] = useState('0');
  const [cEffective, setCEffective] = useState(new Date().toISOString().slice(0, 10));

  // New Period
  const [pName, setPName] = useState('');
  const [pStart, setPStart] = useState('');
  const [pEnd, setPEnd] = useState('');
  const [pDays, setPDays] = useState('25');

  const canManage = hasPerm('workforce.payroll.manage');

  const loadAll = useCallback(async () => {
    try {
      const [emps, structs, comps, pers, vars] = await Promise.all([
        workforceApi.listEmployees(),
        workforceApi.listStructures(),
        workforceApi.listCompensations(),
        workforceApi.listPeriods(),
        workforceApi.listFormulaVariables(),
      ]);
      setEmployees(emps);
      setStructures(structs);
      setCompensations(comps);
      setPeriods(pers);
      setVariables(vars);
      if (pers.length > 0 && !selectedPeriodId) setSelectedPeriodId(pers[0].id);
    } catch {
      onNotify('error', 'Failed to load payroll data');
    }
  }, [onNotify, selectedPeriodId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedPeriodId) return;
    void workforceApi.listPeriodRecords(selectedPeriodId).then(setRecords).catch(() => setRecords([]));
  }, [selectedPeriodId]);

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
      await loadAll();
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
        monthlySalary: Number(cMonthly) || 0,
        dailyRate: Number(cDaily) || 0,
        hourlyRate: Number(cHourly) || 0,
        effectiveFrom: cEffective,
      });
      onNotify('success', 'Employee compensation updated');
      await loadAll();
    } catch {
      onNotify('error', 'Failed to save compensation');
    }
  };

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await workforceApi.createPeriod({ name: pName, startDate: pStart, endDate: pEnd, scheduledWorkingDays: Number(pDays) || 25 });
      setPName(''); setPStart(''); setPEnd('');
      setSelectedPeriodId(created.id);
      onNotify('success', 'Payroll period created');
      await loadAll();
    } catch {
      onNotify('error', 'Failed to create payroll period');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Wallet className="h-5 w-5 text-indigo-600" /> Payroll &amp; Salary Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Supports Monthly Fixed, Daily Wage, Hourly, and Project-Based payments with a safe formula builder.</p>
        </div>
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg text-xs">
          {([
            ['periods', 'Payroll Periods'],
            ['compensation', 'Employee Compensation'],
            ['formulas', 'Formula Builder'],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-md font-medium transition ${tab === id ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'periods' && (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={(e) => void handleCreatePeriod(e)} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
              <input required value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Period name (e.g. Dec 2026)" className="rounded-lg border border-slate-200 px-3 py-1.5" />
              <input required type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
              <input required type="date" value={pEnd} onChange={(e) => setPEnd(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
              <input type="number" value={pDays} onChange={(e) => setPDays(e.target.value)} placeholder="Working days" className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
              <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium"><Plus className="h-3.5 w-3.5" /> Create Period</button>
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
                <div className="text-slate-500">{p.status} · ₹{p.totalNetSalary.toLocaleString()}</div>
              </button>
            ))}
          </div>

          {selectedPeriodId && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">Employee Payroll Records ({records.length})</span>
                {canManage && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void workforceApi.processPeriod(selectedPeriodId).then((r) => { setRecords(r); onNotify('success', 'Payroll processed from approved attendance & milestones'); return loadAll(); })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium"
                    >
                      <Play className="h-3.5 w-3.5" /> Process Payroll
                    </button>
                    <button
                      type="button"
                      onClick={() => void workforceApi.finalizePeriod(selectedPeriodId).then(() => { onNotify('success', 'Payroll finalized & locked'); return workforceApi.listPeriodRecords(selectedPeriodId).then(setRecords); })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium"
                    >
                      <Lock className="h-3.5 w-3.5" /> Finalize All
                    </button>
                  </div>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Employee</th>
                      <th className="px-4 py-2.5">Model</th>
                      <th className="px-4 py-2.5">Days / Hours</th>
                      <th className="px-4 py-2.5">Base</th>
                      <th className="px-4 py-2.5">Projects</th>
                      <th className="px-4 py-2.5">Net Salary</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.length === 0 ? (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No records yet. Click &ldquo;Process Payroll&rdquo; to compute salaries.</td></tr>
                    ) : (
                      records.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">{r.employeeName}</td>
                          <td className="px-4 py-2.5">{formatStatusLabel(r.compensationModel)}</td>
                          <td className="px-4 py-2.5">{r.payableDays}d · {r.approvedHours}h</td>
                          <td className="px-4 py-2.5">₹{r.basicSalary.toLocaleString()}</td>
                          <td className="px-4 py-2.5">₹{r.projectEarnings.toLocaleString()}</td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">₹{r.netSalary.toLocaleString()}</td>
                          <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>{formatStatusLabel(r.status)}</span></td>
                          <td className="px-4 py-2.5 text-right">
                            <button type="button" onClick={() => void workforceApi.downloadPayslip(r.id).then((b) => triggerBlobDownload(b, `payslip_${r.employeeName}.txt`))} className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium">
                              <Download className="h-3.5 w-3.5" /> Download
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
        </div>
      )}

      {tab === 'compensation' && (
        <div className="space-y-5">
          {canManage && (
            <form onSubmit={(e) => void handleSaveComp(e)} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <select required value={cEmp} onChange={(e) => setCEmp(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                <option value="">Select Employee *</option>
                {employees.map((emp) => <option key={emp.membershipId} value={emp.membershipId}>{emp.fullName}</option>)}
              </select>
              <select value={cModel} onChange={(e) => setCModel(e.target.value as CompensationModel)} className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                <option value="MONTHLY_FIXED">Fixed Monthly Salary</option>
                <option value="DAILY_WAGE">Daily Wage</option>
                <option value="HOURLY">Hourly Payment</option>
                <option value="PROJECT_BASED">Project-Based Payment</option>
              </select>
              <select value={cStruct} onChange={(e) => setCStruct(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-2 bg-white">
                <option value="">Default Formula</option>
                {structures.map((s) => <option key={s.id} value={s.id}>{s.name} (v{s.currentVersion})</option>)}
              </select>
              <input type="date" value={cEffective} onChange={(e) => setCEffective(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-2" />
              <input type="number" step="0.01" value={cMonthly} onChange={(e) => setCMonthly(e.target.value)} placeholder="Monthly ₹" className="rounded-lg border border-slate-200 px-2.5 py-2" />
              <input type="number" step="0.01" value={cDaily} onChange={(e) => setCDaily(e.target.value)} placeholder="Daily Rate ₹" className="rounded-lg border border-slate-200 px-2.5 py-2" />
              <input type="number" step="0.01" value={cHourly} onChange={(e) => setCHourly(e.target.value)} placeholder="Hourly Rate ₹" className="rounded-lg border border-slate-200 px-2.5 py-2" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium">Assign Compensation</button>
            </form>
          )}
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Employee</th>
                  <th className="px-4 py-2.5">Model</th>
                  <th className="px-4 py-2.5">Rates</th>
                  <th className="px-4 py-2.5">Formula Structure</th>
                  <th className="px-4 py-2.5">Effective</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {compensations.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{c.employeeName}</td>
                    <td className="px-4 py-2.5">{formatStatusLabel(c.compensationModel)}</td>
                    <td className="px-4 py-2.5">₹{c.monthlySalary}/mo · ₹{c.dailyRate}/d · ₹{c.hourlyRate}/h</td>
                    <td className="px-4 py-2.5">{c.salaryStructureName || 'Default'}</td>
                    <td className="px-4 py-2.5">{c.effectiveFrom}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                  <option value="HOURLY">Hourly Payment</option>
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
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700">Save Structure</button>
                {previewResult && <span className={`font-medium ${previewResult.startsWith('Valid') ? 'text-emerald-700' : 'text-rose-600'}`}>{previewResult}</span>}
              </div>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {structures.map((s) => (
              <div key={s.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900">{s.name}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">v{s.currentVersion} · {formatStatusLabel(s.compensationModel)}</span>
                </div>
                <div className="font-mono text-[11px] bg-slate-50 border border-slate-200 rounded p-2">{s.formulaExpression}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
