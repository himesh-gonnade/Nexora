import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Save } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { PayrollOnboarding, PayrollSetupStatus } from '../../types/platform';
import { getStatusBadgeClass } from './onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const PayrollBankSetupPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [items, setItems] = useState<PayrollOnboarding[]>([]);
  const [editing, setEditing] = useState<PayrollOnboarding | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await platformApi.listPayrollDetails());
    } catch {
      onNotify('error', 'Failed to load payroll onboarding details');
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await platformApi.updatePayrollDetails(editing.onboardingId, {
        bankName: editing.bankName,
        accountHolderName: editing.accountHolderName,
        accountNumber: accountNumber || undefined,
        ifscOrRoutingCode: editing.ifscOrRoutingCode,
        panNumber: editing.panNumber,
        pfUanNumber: editing.pfUanNumber,
        taxRegime: editing.taxRegime,
        taxDeclarations: editing.taxDeclarations,
        salaryStructureConfirmed: editing.salaryStructureConfirmed,
      });
      setEditing(null);
      setAccountNumber('');
      onNotify('success', 'Payroll & bank details saved');
      await load();
    } catch {
      onNotify('error', 'Failed to save payroll details');
    }
  };

  const handleReview = async (onboardingId: string, status: PayrollSetupStatus) => {
    if (status === 'REJECTED' && !rejectionReason.trim()) {
      onNotify('error', 'Please enter a rejection reason');
      return;
    }
    try {
      await platformApi.reviewPayrollDetails(onboardingId, status, rejectionReason.trim() || undefined);
      setEditing(null);
      setRejectionReason('');
      onNotify('success', `Payroll setup marked as ${status}`);
      await load();
    } catch {
      onNotify('error', 'Failed to review payroll setup');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <span className="font-semibold text-sm text-slate-900">Payroll & Bank Setup (Finance-Restricted)</span>
          <span className="text-xs text-slate-500">Prepares verified employee financial details for Finance/Payroll</span>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">New Hire</th>
              <th className="px-4 py-2.5">Offered CTC</th>
              <th className="px-4 py-2.5">Bank & Account</th>
              <th className="px-4 py-2.5">PAN / PF UAN</th>
              <th className="px-4 py-2.5">Salary Confirmed</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No payroll onboarding records yet.</td></tr>
            ) : (
              items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{p.candidateName}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{p.offeredCtc || '—'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    <div>{p.bankName || 'Not provided'}</div>
                    <div>{p.accountNumberMasked || '—'} · {p.ifscOrRoutingCode || '—'}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    <div>PAN: {p.panNumber || '—'}</div>
                    <div>UAN: {p.pfUanNumber || '—'}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs">{p.salaryStructureConfirmed ? 'Confirmed' : 'Pending'}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(p.status)}`}>{p.status}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => { setEditing({ ...p }); setAccountNumber(''); setRejectionReason(p.rejectionReason || ''); }} className="px-2.5 py-1 rounded border border-slate-300 text-xs hover:bg-slate-50">
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleSave(e)} className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Payroll & Bank Setup — {editing.candidateName}</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <input value={editing.bankName || ''} onChange={(e) => setEditing({ ...editing, bankName: e.target.value })} placeholder="Bank Name" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={editing.accountHolderName || ''} onChange={(e) => setEditing({ ...editing, accountHolderName: e.target.value })} placeholder="Account Holder Name" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder={`Account # (${editing.accountNumberMasked || 'new'})`} className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={editing.ifscOrRoutingCode || ''} onChange={(e) => setEditing({ ...editing, ifscOrRoutingCode: e.target.value })} placeholder="IFSC / Routing Code" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={editing.panNumber || ''} onChange={(e) => setEditing({ ...editing, panNumber: e.target.value })} placeholder="PAN Number" className="rounded-lg border border-slate-300 px-3 py-1.5" />
              <input value={editing.pfUanNumber || ''} onChange={(e) => setEditing({ ...editing, pfUanNumber: e.target.value })} placeholder="PF / UAN Number" className="rounded-lg border border-slate-300 px-3 py-1.5" />
            </div>
            <input value={editing.taxRegime || ''} onChange={(e) => setEditing({ ...editing, taxRegime: e.target.value })} placeholder="Tax Regime (e.g. New / Old)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <textarea value={editing.taxDeclarations || ''} onChange={(e) => setEditing({ ...editing, taxDeclarations: e.target.value })} rows={2} placeholder="Tax declarations..." className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={editing.salaryStructureConfirmed} onChange={(e) => setEditing({ ...editing, salaryStructureConfirmed: e.target.checked })} />
              Salary structure confirmed against offered CTC ({editing.offeredCtc || 'N/A'})
            </label>

            {(hasPerm('onboarding.payroll.approve') || hasPerm('onboarding.payroll.reject')) && (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <input value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} placeholder="Rejection reason (if rejecting)" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
                <div className="flex flex-wrap gap-2">
                  {hasPerm('onboarding.payroll.approve') && (
                    <button type="button" onClick={() => void handleReview(editing.onboardingId, 'APPROVED')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verify & Approve
                    </button>
                  )}
                  {hasPerm('onboarding.payroll.reject') && (
                    <button type="button" onClick={() => void handleReview(editing.onboardingId, 'REJECTED')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs">
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Cancel</button>
              {(hasPerm('onboarding.payroll.edit') || hasPerm('onboarding.payroll.create')) && (
                <button type="submit" className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium">
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
