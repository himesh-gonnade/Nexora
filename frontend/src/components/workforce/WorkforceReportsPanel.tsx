import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type { WfWorkReport, WorkEntryStatus } from '../../types/workforce';
import { formatDurationHM, formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforceReportsPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [reports, setReports] = useState<WfWorkReport[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [reviewModal, setReviewModal] = useState<{ entryId: string; mode: 'REJECTED' | 'CORRECTION_REQUESTED' } | null>(null);
  const [reviewReason, setReviewReason] = useState('');

  const [amendModal, setAmendModal] = useState<WfWorkReport | null>(null);
  const [amendHours, setAmendHours] = useState('0');
  const [amendMinutes, setAmendMinutes] = useState('0');
  const [amendReason, setAmendReason] = useState('');

  const canReview = hasPerm('workforce.reports.review');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await workforceApi.listReports();
      setReports(list);
    } catch {
      onNotify('error', 'Failed to load daily work reports');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReview = async (entryId: string, status: WorkEntryStatus, feedback?: string) => {
    try {
      await workforceApi.reviewEntry(entryId, status, feedback);
      onNotify('success', `Entry ${formatStatusLabel(status)} — attendance recalculated`);
      setReviewModal(null);
      setReviewReason('');
      await load();
    } catch {
      onNotify('error', 'Failed to review work entry');
    }
  };

  const handleAmendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendModal) return;
    const h = Number(amendHours || 0);
    const m = Number(amendMinutes || 0);
    if (!Number.isInteger(h) || h < 0 || !Number.isInteger(m) || m < 0 || m > 59) {
      onNotify('error', 'Enter valid hours (>= 0) and minutes (0-59)');
      return;
    }
    if (!amendReason.trim()) {
      onNotify('error', 'Amendment reason is required');
      return;
    }
    try {
      await workforceApi.amendReport(amendModal.id, h * 60 + m, amendReason.trim());
      onNotify('success', 'Report amended and attendance recalculated');
      setAmendModal(null);
      setAmendReason('');
      await load();
    } catch {
      onNotify('error', 'Failed to amend report');
    }
  };

  const filtered = reports.filter((r) => !statusFilter || r.status === statusFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-indigo-600" /> Daily Work Report Review
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Only approved work reports contribute to attendance and hourly payroll calculations.
          </p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white">
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
          <option value="CORRECTION_REQUESTED">Correction Requested</option>
          <option value="REJECTED">Rejected</option>
          <option value="DRAFT">Draft</option>
        </select>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">Loading work reports...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">No daily work reports found.</div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rep) => (
            <div key={rep.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-sm font-semibold text-slate-900">{rep.employeeName}</span>
                  <span className="text-slate-500 ml-2">
                    Submitted Date: <strong>{rep.workDate}</strong> · Total Working Time: <strong>{formatDurationHM(rep.totalMinutes)}</strong> · Approved: <strong className="text-emerald-700">{formatDurationHM(rep.approvedMinutes)}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(rep.status)}`}>
                    {formatStatusLabel(rep.status)}
                  </span>
                  {canReview && rep.status === 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmendModal(rep);
                        setAmendHours(String(Math.floor(rep.approvedMinutes / 60)));
                        setAmendMinutes(String(rep.approvedMinutes % 60));
                        setAmendReason('');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium"
                    >
                      Amend
                    </button>
                  )}
                </div>
              </div>
              <div className="divide-y divide-slate-100">
                {rep.entries.map((e) => (
                  <div key={e.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-medium text-slate-900">
                        {e.projectName ? e.projectName : formatStatusLabel(e.activityType)}
                        {e.taskTitle ? ` · ${e.taskTitle}` : ''}
                        <span className="text-indigo-600 ml-2 font-semibold">{formatDurationHM(e.durationMinutes)}</span>
                      </div>
                      <div className="text-slate-600">{e.description}</div>
                      {e.feedback && <div className="text-rose-600 italic">Feedback: {e.feedback}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(e.status)}`}>
                        {formatStatusLabel(e.status)}
                      </span>
                      {canReview && rep.status !== 'FINALIZED' && e.status === 'PENDING' && (
                        <>
                          <button type="button" onClick={() => void handleReview(e.id, 'APPROVED')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => { setReviewModal({ entryId: e.id, mode: 'CORRECTION_REQUESTED' }); setReviewReason(''); }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-white font-medium hover:bg-amber-600"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Request Correction
                          </button>
                          <button
                            type="button"
                            onClick={() => { setReviewModal({ entryId: e.id, mode: 'REJECTED' }); setReviewReason(''); }}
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
          ))}
        </div>
      )}

      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reviewReason.trim()) return;
              void handleReview(reviewModal.entryId, reviewModal.mode, reviewReason.trim());
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <h3 className="text-base font-semibold text-slate-900">
              {reviewModal.mode === 'REJECTED' ? 'Reject Work Entry' : 'Request Correction'}
            </h3>
            <textarea
              required
              rows={3}
              value={reviewReason}
              onChange={(e) => setReviewReason(e.target.value)}
              placeholder="Enter reason / feedback for employee..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">Confirm</button>
            </div>
          </form>
        </div>
      )}

      {amendModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={(e) => void handleAmendSubmit(e)} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-base font-semibold text-slate-900">Amend Approved Working Time</h3>
            <p className="text-slate-500">
              Employee: <strong>{amendModal.employeeName}</strong> ({amendModal.workDate})
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Hours</span>
                <input type="number" min={0} max={24} value={amendHours} onChange={(e) => setAmendHours(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Minutes (0-59)</span>
                <input type="number" min={0} max={59} value={amendMinutes} onChange={(e) => setAmendMinutes(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5" />
              </label>
            </div>
            <textarea
              required
              rows={2}
              value={amendReason}
              onChange={(e) => setAmendReason(e.target.value)}
              placeholder="Mandatory reason for amendment..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAmendModal(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">Save Amendment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
