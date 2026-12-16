import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Wallet, CalendarCheck2, Briefcase, CheckCircle2, AlertTriangle, Download, Edit3 } from 'lucide-react';
import { workforceApi } from '../api/workforceApi';
import { HrWorkspaceShell } from '../components/HrWorkspaceShell';
import type { CompensationModel, WfEmployeeCompensationProfile, WfPayrollRecord, WfProject } from '../types/workforce';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass } from '../components/onboarding/onboardingUtils';
import { PayslipModal } from '../components/workforce/PayslipModal';
import { EmployeeAllocatedAssetsCard } from '../components/assets/EmployeeAllocatedAssetsCard';

export const EmployeeCompensationProfilePage: React.FC = () => {
  const { membershipId } = useParams<{ membershipId: string }>();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<WfEmployeeCompensationProfile | null>(null);
  const [projects, setProjects] = useState<WfProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [payslipRecord, setPayslipRecord] = useState<WfPayrollRecord | null>(null);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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
  const [cDeductions, setCDeductions] = useState('2000');
  const [cReason, setCReason] = useState('');
  const [cDaily, setCDaily] = useState('1000');
  const [cHourly, setCHourly] = useState('150');
  const [cProjectId, setCProjectId] = useState('');
  const [cMilestoneType, setCMilestoneType] = useState('MILESTONE');
  const [cProjectAmt, setCProjectAmt] = useState('0');
  const [cCriteria, setCCriteria] = useState('');
  const [cFreq, setCFreq] = useState('MONTHLY');
  const [cEffective, setCEffective] = useState(new Date().toISOString().slice(0, 10));

  const load = useCallback(async () => {
    if (!membershipId) return;
    setLoading(true);
    try {
      const [prof, projs] = await Promise.all([
        workforceApi.getEmployeeCompensationProfile(membershipId),
        workforceApi.listProjects().catch(() => []),
      ]);
      setProfile(prof);
      setProjects(projs);
      if (prof.currentCompensation) {
        const cur = prof.currentCompensation;
        setCModel(cur.compensationModel);
        setCMonthly(String(cur.monthlyGrossSalary || cur.monthlySalary || 0));
        setCAnnualCtc(String(cur.annualCtc || (cur.monthlySalary ? cur.monthlySalary * 12 : 0)));
        setCMonthlyCtc(String(cur.monthlyCtc || cur.monthlySalary || 0));
        setCBasic(String(cur.basicSalary || 0));
        setCHra(String(cur.hra || 0));
        setCSpecialAllowances(String(cur.specialAllowances || 0));
        setCOtherAllowances(String(cur.otherAllowances || 0));
        setCAllowances(String(cur.allowances || 0));
        setCPf(String(cur.providentFund || 0));
        setCPt(String(cur.professionalTax || 0));
        setCOtherDeductions(String(cur.otherDeductions || 0));
        setCDaily(String(cur.dailyRate || 0));
        setCHourly(String(cur.hourlyRate || 0));
        setCProjectId(cur.projectId || '');
        setCMilestoneType(cur.milestonePaymentType || 'MILESTONE');
        setCProjectAmt(String(cur.projectAmount || 0));
        setCCriteria(cur.completionCriteria || '');
        setCDeductions(String(cur.defaultDeductions || 0));
        setCFreq(cur.payrollFrequency || 'MONTHLY');
      }
    } catch {
      setMsg({ type: 'error', text: 'Failed to load employee compensation profile' });
    } finally {
      setLoading(false);
    }
  }, [membershipId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!membershipId) return;
    try {
      await workforceApi.saveCompensation({
        membershipId,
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
        revisionReason: cReason.trim() || undefined,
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
      setEditing(false);
      setMsg({ type: 'success', text: 'Compensation updated and historical record preserved' });
      await load();
    } catch {
      setMsg({ type: 'error', text: 'Failed to update compensation' });
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-slate-50 p-8 text-center text-xs text-slate-500">Loading compensation profile...</div>;
  }
  if (!profile) {
    return <div className="min-h-screen bg-slate-50 p-8 text-center text-xs text-rose-600">Employee profile not found.</div>;
  }

  const cur = profile.currentCompensation;
  const att = profile.currentMonthAttendance;
  const latest = profile.latestPayroll;

  return (
    <HrWorkspaceShell
      title={profile.employee.fullName}
      subtitle="Workforce Management · Employee Compensation & Assets"
      activeTab="workforce.payroll"
      toast={msg}
      onDismissToast={() => setMsg(null)}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=workforce.payroll')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Payroll &amp; Compensation
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            <Edit3 className="h-3.5 w-3.5" /> {editing ? 'Cancel Edit' : 'Edit Compensation'}
          </button>
        </div>

        {msg && (
          <div className={`rounded-xl px-4 py-3 text-xs font-medium border ${msg.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
            {msg.text}
          </div>
        )}

        {/* Employee Overview */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{profile.employee.fullName}</h1>
              {profile.employee.employeeId && (
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
                  {profile.employee.employeeId}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(profile.employee.employmentStatus || 'ACTIVE')}`}>
                {formatStatusLabel(profile.employee.employmentStatus || 'ACTIVE')}
              </span>
            </div>
            <div className="text-xs text-slate-600">
              {profile.employee.designation || 'Employee'} · {profile.employee.departmentName || 'Department Pending'}
              {profile.employmentType ? ` · ${formatStatusLabel(profile.employmentType)}` : ''}
              {profile.joiningDate ? ` · Joined ${profile.joiningDate}` : ''}
            </div>
            {profile.assignedProjects.length > 0 && (
              <div className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
                <Briefcase className="h-3.5 w-3.5 text-indigo-600" /> Projects: {profile.assignedProjects.join(', ')}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs space-y-1">
            <div className="text-slate-500">Verified Bank Account</div>
            <div className="font-mono font-semibold text-slate-900 flex items-center gap-1.5">
              {profile.bankAccountMasked || 'Not Verified'}
              {profile.bankVerified ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-sans"><CheckCircle2 className="h-3.5 w-3.5" /> Verified</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700 font-sans"><AlertTriangle className="h-3.5 w-3.5" /> Pending</span>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic Edit Compensation Form */}
        {editing && (
          <form onSubmit={(e) => void handleSave(e)} className="bg-white rounded-2xl border border-indigo-200 p-6 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">Update Compensation (Effective Dated)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Compensation Model</span>
                <select value={cModel} onChange={(e) => setCModel(e.target.value as CompensationModel)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="MONTHLY_FIXED">Fixed Monthly Salary</option>
                  <option value="DAILY_WAGE">Daily Wage</option>
                  <option value="HOURLY">Hourly Wage</option>
                  <option value="PROJECT_BASED">Project-Based Payment</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Effective Date *</span>
                <input required type="date" value={cEffective} onChange={(e) => setCEffective(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Payment Frequency</span>
                <select value={cFreq} onChange={(e) => setCFreq(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                  <option value="MONTHLY">Monthly</option>
                  <option value="BIWEEKLY">Bi-Weekly</option>
                  <option value="MILESTONE">Per Milestone</option>
                </select>
              </label>

              {cModel === 'MONTHLY_FIXED' && (
                <>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Monthly Gross Salary (₹) *</span>
                    <input
                      type="number"
                      step="0.01"
                      value={cMonthly}
                      onChange={(e) => {
                        setCMonthly(e.target.value);
                        setCAnnualCtc(String((Number(e.target.value) || 0) * 12));
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                    <span className="text-[11px] text-slate-400">Example: ₹30,000/month = ₹3,60,000 Annual CTC</span>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Annual CTC / Package (₹)</span>
                    <input
                      type="number"
                      step="0.01"
                      value={cAnnualCtc}
                      onChange={(e) => {
                        setCAnnualCtc(e.target.value);
                        setCMonthlyCtc(String(Math.round((Number(e.target.value) || 0) / 12)));
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Monthly CTC (₹)</span>
                    <input type="number" step="0.01" value={cMonthlyCtc} onChange={(e) => setCMonthlyCtc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Basic Salary (₹)</span>
                    <input type="number" step="0.01" value={cBasic} onChange={(e) => setCBasic(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">HRA (₹)</span>
                    <input type="number" step="0.01" value={cHra} onChange={(e) => setCHra(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Special Allowances (₹)</span>
                    <input type="number" step="0.01" value={cSpecialAllowances} onChange={(e) => setCSpecialAllowances(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Other Allowances (₹)</span>
                    <input type="number" step="0.01" value={cOtherAllowances} onChange={(e) => setCOtherAllowances(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                </>
              )}

              {cModel === 'DAILY_WAGE' && (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Daily Rate (₹) *</span>
                  <input type="number" step="0.01" value={cDaily} onChange={(e) => setCDaily(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  <span className="text-[11px] text-slate-400">Payable Days × Daily Rate (e.g. 20d × ₹1,000 = ₹20,000)</span>
                </label>
              )}

              {cModel === 'HOURLY' && (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">Hourly Rate (₹) *</span>
                  <input type="number" step="0.01" value={cHourly} onChange={(e) => setCHourly(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  <span className="text-[11px] text-slate-400">Approved Hours × Hourly Rate (e.g. 160h × ₹150 = ₹24,000)</span>
                </label>
              )}

              {cModel === 'PROJECT_BASED' && (
                <>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Project</span>
                    <select value={cProjectId} onChange={(e) => setCProjectId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 bg-white">
                      <option value="">Select Project</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Project / Milestone Amount (₹)</span>
                    <input type="number" step="0.01" value={cProjectAmt} onChange={(e) => setCProjectAmt(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-semibold text-slate-700">Completion Criteria</span>
                    <input value={cCriteria} onChange={(e) => setCCriteria(e.target.value)} placeholder="Only completed and approved milestones become payable" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                </>
              )}

              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Provident Fund (PF) (₹)</span>
                <input type="number" step="0.01" value={cPf} onChange={(e) => setCPf(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Professional Tax (PT) (₹)</span>
                <input type="number" step="0.01" value={cPt} onChange={(e) => setCPt(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700">Other Deductions (₹)</span>
                <input type="number" step="0.01" value={cOtherDeductions} onChange={(e) => setCOtherDeductions(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="space-y-1 sm:col-span-3">
                <span className="font-semibold text-slate-700">Revision Reason / Audit Note</span>
                <input value={cReason} onChange={(e) => setCReason(e.target.value)} placeholder="e.g. Annual Appraisal 2026" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">Save New Compensation</button>
            </div>
          </form>
        )}

        {/* 3 Summary Cards: Compensation, Attendance, Payroll */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900"><Wallet className="h-4 w-4 text-indigo-600" /> Compensation Details</div>
            {cur ? (
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-slate-500">Model</span><span className="font-semibold">{formatStatusLabel(cur.compensationModel)}</span></div>
                {cur.compensationModel === 'MONTHLY_FIXED' && (
                  <>
                    <div className="flex justify-between"><span className="text-slate-500">Annual CTC</span><span className="font-semibold">₹{(cur.annualCtc || 0).toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Monthly CTC</span><span className="font-semibold">₹{(cur.monthlyCtc || cur.monthlySalary || 0).toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Monthly Gross</span><span className="font-semibold">₹{(cur.monthlyGrossSalary || cur.monthlySalary || 0).toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Basic Salary</span><span>₹{(cur.basicSalary || 0).toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">HRA</span><span>₹{(cur.hra || 0).toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Special / Other Allowances</span><span>₹{((cur.specialAllowances || 0) + (cur.otherAllowances || 0) || cur.allowances || 0).toLocaleString()}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">PF / PT / Other Deductions</span><span>₹{(cur.providentFund || 0).toLocaleString()} / ₹{(cur.professionalTax || 0).toLocaleString()} / ₹{(cur.otherDeductions || 0).toLocaleString()}</span></div>
                  </>
                )}
                {cur.compensationModel === 'DAILY_WAGE' && (
                  <div className="flex justify-between"><span className="text-slate-500">Daily Rate</span><span className="font-semibold">₹{cur.dailyRate.toLocaleString()}</span></div>
                )}
                {cur.compensationModel === 'HOURLY' && (
                  <div className="flex justify-between"><span className="text-slate-500">Hourly Rate</span><span className="font-semibold">₹{cur.hourlyRate.toLocaleString()}</span></div>
                )}
                {cur.compensationModel === 'PROJECT_BASED' && (
                  <div className="flex justify-between"><span className="text-slate-500">Project Amount</span><span className="font-semibold">₹{(cur.projectAmount || 0).toLocaleString()}</span></div>
                )}
                <div className="flex justify-between"><span className="text-slate-500">Effective From</span><span>{cur.effectiveFrom}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Frequency</span><span>{formatStatusLabel(cur.payrollFrequency)}</span></div>
              </div>
            ) : (
              <div className="text-slate-400">No active compensation assigned yet.</div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-900"><CalendarCheck2 className="h-4 w-4 text-indigo-600" /> Attendance Summary (This Month)</div>
            <div className="grid grid-cols-2 gap-2.5">
              <div><div className="text-slate-500">Present Days</div><div className="font-semibold text-emerald-700 text-sm">{att.presentDays}</div></div>
              <div><div className="text-slate-500">Half Days</div><div className="font-semibold text-amber-700 text-sm">{att.halfDays}</div></div>
              <div><div className="text-slate-500">Absent Days</div><div className="font-semibold text-rose-700 text-sm">{att.absentDays}</div></div>
              <div><div className="text-slate-500">Approved Leaves</div><div className="font-semibold text-indigo-700 text-sm">{att.leaveDays}</div></div>
              <div><div className="text-slate-500">Approved Hours</div><div className="font-semibold text-slate-900 text-sm">{formatDurationHM(Math.round((att.totalApprovedHours || 0) * 60))}</div></div>
              <div><div className="text-slate-500">Payable Days</div><div className="font-semibold text-indigo-700 text-sm">{att.totalPayableDays}</div></div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">Latest Payroll Summary</div>
              {latest && (
                <button type="button" onClick={() => setPayslipRecord(latest)} className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-semibold">
                  <Download className="h-3.5 w-3.5" /> Payslip
                </button>
              )}
            </div>
            {latest ? (
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-slate-500">Period</span><span className="font-semibold">{latest.periodName}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Basic Salary</span><span>₹{latest.basicSalary.toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Allowances</span><span>₹{(latest.allowances || 0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Gross Earnings</span><span className="font-semibold">₹{(latest.grossSalary || latest.basicSalary).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Deductions</span><span className="text-rose-700">-₹{(latest.deductions + latest.leaveDeductions).toLocaleString()}</span></div>
                <div className="flex justify-between border-t border-slate-100 pt-2"><span className="font-semibold text-slate-900">Net Payable</span><span className="font-bold text-indigo-700">₹{latest.netSalary.toLocaleString()}</span></div>
              </div>
            ) : (
              <div className="text-slate-400">No payroll processed yet.</div>
            )}
          </div>
        </div>

        {/* Employee Allocated Assets */}
        <EmployeeAllocatedAssetsCard
          membershipId={membershipId}
          employeeId={profile.employee.employeeId}
          employeeEmail={profile.employee.email}
          onNotify={(type, text) => setMsg({ type, text })}
        />

        {/* Compensation History & Payroll History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">Previous Compensation Records</div>
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr><th className="px-4 py-2">Model</th><th className="px-4 py-2">Rate / Salary</th><th className="px-4 py-2">Effective</th><th className="px-4 py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profile.compensationHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5">{formatStatusLabel(h.compensationModel)}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {h.compensationModel === 'MONTHLY_FIXED' ? `₹${h.monthlySalary.toLocaleString()}/mo`
                        : h.compensationModel === 'DAILY_WAGE' ? `₹${h.dailyRate.toLocaleString()}/day`
                        : h.compensationModel === 'HOURLY' ? `₹${h.hourlyRate.toLocaleString()}/hr`
                        : `₹${(h.projectAmount || 0).toLocaleString()}`}
                    </td>
                    <td className="px-4 py-2.5">{h.effectiveFrom}{h.effectiveTo ? ` → ${h.effectiveTo}` : ''}</td>
                    <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${h.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{h.active ? 'Active' : 'Historical'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">Payroll History</div>
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr><th className="px-4 py-2">Period</th><th className="px-4 py-2">Gross</th><th className="px-4 py-2">Net</th><th className="px-4 py-2">Status</th><th className="px-4 py-2 text-right">Payslip</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profile.payrollHistory.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">No payroll history.</td></tr>
                ) : (
                  profile.payrollHistory.map((pr) => (
                    <tr key={pr.id}>
                      <td className="px-4 py-2.5 font-medium">{pr.periodName}</td>
                      <td className="px-4 py-2.5">₹{(pr.grossSalary || pr.basicSalary).toLocaleString()}</td>
                      <td className="px-4 py-2.5 font-semibold">₹{pr.netSalary.toLocaleString()}</td>
                      <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(pr.status)}`}>{formatStatusLabel(pr.status)}</span></td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => setPayslipRecord(pr)} className="text-indigo-600 hover:underline font-medium">View / Download</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {payslipRecord && <PayslipModal record={payslipRecord} onClose={() => setPayslipRecord(null)} />}
    </HrWorkspaceShell>
  );
};
