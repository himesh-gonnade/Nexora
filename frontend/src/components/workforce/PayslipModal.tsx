import React from 'react';
import { Download, Printer, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { WfPayrollRecord } from '../../types/workforce';
import { workforceApi } from '../../api/workforceApi';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass, triggerBlobDownload } from '../onboarding/onboardingUtils';

interface Props {
  record: WfPayrollRecord;
  onClose: () => void;
}

export const PayslipModal: React.FC<Props> = ({ record, onClose }) => {
  const gross = record.grossSalary ?? (record.basicSalary + (record.allowances || 0) + record.projectEarnings + record.incentives + record.bonus);
  const totalDeductions = record.deductions + record.leaveDeductions;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden text-xs">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <div className="text-sm font-bold">{record.companyName || 'Nexora ERP'}</div>
            <div className="text-[11px] text-slate-300">Salary Payslip · {record.periodName}</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={() =>
                void workforceApi.downloadPayslip(record.id).then((b) =>
                  triggerBlobDownload(b, `payslip_${record.employeeName}_${record.periodName}.txt`)
                )
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </button>
            <button type="button" onClick={onClose} className="p-1 text-slate-300 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-4">
            <div>
              <div className="text-slate-500">Employee Name</div>
              <div className="font-semibold text-slate-900 mt-0.5">{record.employeeName}</div>
            </div>
            <div>
              <div className="text-slate-500">Employee ID</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">{record.employeeId || '—'}</div>
            </div>
            <div>
              <div className="text-slate-500">Designation</div>
              <div className="font-semibold text-slate-900 mt-0.5">{record.designation || record.departmentName || '—'}</div>
            </div>
            <div>
              <div className="text-slate-500">Payroll Period</div>
              <div className="font-semibold text-slate-900 mt-0.5">{record.periodStart} to {record.periodEnd}</div>
            </div>
            <div>
              <div className="text-slate-500">Compensation Model</div>
              <div className="font-medium text-slate-800 mt-0.5">{formatStatusLabel(record.compensationModel)}</div>
            </div>
            <div>
              <div className="text-slate-500">Payable Days / Hours</div>
              <div className="font-medium text-slate-800 mt-0.5">{record.payableDays}d · {formatDurationHM(Math.round(record.approvedHours * 60))}</div>
            </div>
            <div>
              <div className="text-slate-500">Payment Status</div>
              <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(record.status)}`}>
                {formatStatusLabel(record.status)}
              </span>
            </div>
            <div>
              <div className="text-slate-500">Bank Account</div>
              <div className="font-mono font-medium text-slate-800 mt-0.5 flex items-center gap-1">
                {record.bankAccountMasked || 'Not Verified'}
                {record.bankVerified ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-emerald-50 border-b border-slate-200 font-semibold text-emerald-900">Earnings Breakdown</div>
              <div className="p-4 space-y-2">
                <div className="flex justify-between"><span>Basic Salary</span><span className="font-medium">₹{record.basicSalary.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Allowances</span><span className="font-medium">₹{(record.allowances || 0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Project / Milestone Earnings</span><span className="font-medium">₹{record.projectEarnings.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Incentives &amp; Bonus</span><span className="font-medium">₹{(record.incentives + record.bonus).toLocaleString()}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
                  <span>Gross Salary</span><span>₹{gross.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-rose-50 border-b border-slate-200 font-semibold text-rose-900">Deductions &amp; Adjustments</div>
              <div className="p-4 space-y-2">
                <div className="flex justify-between"><span>Standard Deductions</span><span className="font-medium">₹{record.deductions.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Leave Deductions</span><span className="font-medium">₹{record.leaveDeductions.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Net Adjustments</span><span className="font-medium">₹{record.adjustmentsTotal.toLocaleString()}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-rose-800">
                  <span>Total Deductions</span><span>₹{totalDeductions.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase font-semibold text-indigo-700">Net Salary / Take-Home Pay</div>
              <div className="text-2xl font-bold text-indigo-950">₹{record.netSalary.toLocaleString()}</div>
            </div>
            <div className="text-right text-slate-600">
              {record.annualCtc ? <div>Annual CTC: <strong>₹{record.annualCtc.toLocaleString()}</strong></div> : null}
              {record.paymentDate ? <div>Paid on: <strong>{record.paymentDate}</strong> ({record.paymentReference})</div> : <div>Payment Pending</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
