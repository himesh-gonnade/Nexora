import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Lock,
  PauseCircle,
  Play,
  Wallet,
} from 'lucide-react';
import { workforceApi } from '../api/workforceApi';
import { HrWorkspaceShell } from '../components/HrWorkspaceShell';
import { ScrollableTableWrapper } from '../components/common/ScrollableTableWrapper';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass } from '../components/onboarding/onboardingUtils';
import { PayslipModal } from '../components/workforce/PayslipModal';
import { useAuth } from '../context/AuthContext';
import type { WfPayrollPeriod, WfPayrollRecord } from '../types/workforce';

export const PayrollPeriodDetailsPage: React.FC = () => {
  const { periodId } = useParams<{ periodId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManage = useMemo(
    () => (user?.permissions || []).includes('workforce.payroll.manage'),
    [user]
  );

  const [period, setPeriod] = useState<WfPayrollPeriod | null>(null);
  const [records, setRecords] = useState<WfPayrollRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [payslipRecord, setPayslipRecord] = useState<WfPayrollRecord | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadPeriodAndRecords = useCallback(async () => {
    if (!periodId) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    try {
      const [allPeriods, periodRecords] = await Promise.all([
        workforceApi.listPeriods(),
        workforceApi.listPeriodRecords(periodId).catch(() => [] as WfPayrollRecord[]),
      ]);
      const matched = allPeriods.find((p) => p.id === periodId) || null;
      if (!matched) {
        setNotFound(true);
        setPeriod(null);
        setRecords([]);
      } else {
        setPeriod(matched);
        setRecords(periodRecords);
      }
    } catch {
      setToast({ type: 'error', text: 'Failed to load payroll period details' });
    } finally {
      setLoading(false);
    }
  }, [periodId]);

  useEffect(() => {
    void loadPeriodAndRecords();
  }, [loadPeriodAndRecords]);

  const handleAction = async (action: () => Promise<unknown>, successMsg: string) => {
    setActionBusy(true);
    try {
      await action();
      setToast({ type: 'success', text: successMsg });
      await loadPeriodAndRecords();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Action failed' });
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <HrWorkspaceShell
      title={period ? `Payroll Period — ${period.name}` : 'Payroll Period Details'}
      subtitle="Period summary, employee payroll calculations, approvals, and payslips"
      activeTab="workforce.payroll"
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=workforce.payroll')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Payroll Dashboard
          </button>

          {period && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-indigo-600" /> {period.name}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(period.status)}`}>
                {formatStatusLabel(period.status)}
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading payroll period details...
          </div>
        ) : notFound || !period ? (
          <div className="bg-white rounded-2xl border border-rose-200 p-10 text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-rose-500 mx-auto" />
            <div className="text-sm font-semibold text-slate-900">Payroll Period Not Found</div>
            <p className="text-xs text-slate-500">
              The requested payroll period ID is invalid or no longer exists.
            </p>
            <button
              type="button"
              onClick={() => navigate('/dashboard/hr?tab=workforce.payroll')}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
            >
              Return to Payroll Dashboard
            </button>
          </div>
        ) : (
          <>
            {/* A. Payroll Period Summary */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Payroll Period</div>
                <div className="font-bold text-slate-900 mt-0.5">{period.name}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Period Start Date</div>
                <div className="font-semibold text-slate-800 mt-0.5">{period.startDate}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Period End Date</div>
                <div className="font-semibold text-slate-800 mt-0.5">{period.endDate}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Total Calendar Days</div>
                <div className="font-bold text-slate-900 mt-0.5">{period.totalCalendarDays}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">
                  Weekly Off Days {period.weeklyOffPolicy ? `(${period.weeklyOffPolicy})` : ''}
                </div>
                <div className="font-bold text-amber-700 mt-0.5">{period.weeklyOffDays}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Company Holidays</div>
                <div className="font-bold text-sky-700 mt-0.5">{period.companyHolidays}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Scheduled Working Days</div>
                <div className="font-bold text-indigo-700 text-sm mt-0.5">{period.scheduledWorkingDays}</div>
              </div>
            </div>

            {/* B & C. Employee Payroll Records & Payroll Actions */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">
                  Employee Payroll Records ({records.length}) — {period.name}
                </span>
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        void handleAction(
                          () => workforceApi.processPeriod(period.id),
                          'Payroll calculated from approved attendance & compensation'
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" /> {actionBusy ? 'Processing...' : 'Process Payroll'}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy || period.status === 'FINALIZED'}
                      onClick={() =>
                        void handleAction(
                          () => workforceApi.finalizePeriod(period.id),
                          'Payroll period finalized & locked'
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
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
                      <tr>
                        <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                          No payroll records yet for {period.name}. Click &ldquo;Process Payroll&rdquo; to compute salaries.
                        </td>
                      </tr>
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
                          <td className="px-4 py-2.5">
                            {r.payableDays}d · {formatDurationHM(Math.round(r.approvedHours * 60))}
                          </td>
                          <td className="px-4 py-2.5">₹{(r.grossSalary ?? r.basicSalary).toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-rose-700">
                            ₹{(r.deductions + r.leaveDeductions).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            ₹{r.netSalary.toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5">
                            {r.bankVerified ? (
                              <span className="font-mono text-emerald-700">
                                {r.bankAccountMasked || 'Verified'}
                              </span>
                            ) : (
                              <span className="text-amber-700">Unverified</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(r.status)}`}>
                              {formatStatusLabel(r.status)}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                            {canManage && r.status !== 'APPROVED' && r.status !== 'PAID' && r.status !== 'FINALIZED' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAction(() => workforceApi.approveRecord(r.id), 'Payroll record approved')
                                }
                                className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline font-medium"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                            )}
                            {canManage && (r.status === 'APPROVED' || r.status === 'FINALIZED') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAction(() => workforceApi.markRecordPaid(r.id), 'Payroll marked as Paid')
                                }
                                className="inline-flex items-center gap-0.5 text-indigo-700 hover:underline font-medium"
                              >
                                Mark Paid
                              </button>
                            )}
                            {canManage && r.status !== 'PAID' && r.status !== 'ON_HOLD' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAction(() => workforceApi.holdRecord(r.id), 'Payroll placed On Hold')
                                }
                                className="inline-flex items-center gap-0.5 text-amber-700 hover:underline font-medium"
                              >
                                <PauseCircle className="h-3.5 w-3.5" /> Hold
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPayslipRecord(r)}
                              className="inline-flex items-center gap-0.5 text-slate-700 hover:text-indigo-700 font-medium"
                            >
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
          </>
        )}
      </div>

      {payslipRecord && <PayslipModal record={payslipRecord} onClose={() => setPayslipRecord(null)} />}
    </HrWorkspaceShell>
  );
};
