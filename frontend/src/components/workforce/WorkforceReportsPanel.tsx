import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, CheckCircle2, XCircle } from 'lucide-react';
import { workforceApi } from '../../api/workforceApi';
import type { WfWorkReport } from '../../types/workforce';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const WorkforceReportsPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [reports, setReports] = useState<WfWorkReport[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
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

  const handleReview = async (entryId: string, status: 'APPROVED' | 'REJECTED') => {
    let feedback = '';
    if (status === 'REJECTED') {
      feedback = window.prompt('Enter rejection reason / feedback:') || '';
      if (!feedback.trim()) return;
    }
    try {
      await workforceApi.reviewEntry(entryId, status, feedback.trim() || undefined);
      onNotify('success', `Entry ${status.toLowerCase()} — attendance recalculated`);
      await load();
    } catch {
      onNotify('error', 'Failed to review work entry');
    }
  };

  const handleAmend = async (report: WfWorkReport) => {
    const minsStr = window.prompt(`New approved minutes (current: ${report.approvedMinutes}):`, String(report.approvedMinutes));
    if (minsStr === null) return;
    const reason = window.prompt('Enter required amendment reason:') || '';
    if (!reason.trim()) return;
    try {
      await workforceApi.amendReport(report.id, Number(minsStr), reason.trim());
      onNotify('success', 'Report amended and attendance updated');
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
          <p className="text-xs text-slate-500 mt-0.5">Approving work entries automatically recalculates employee attendance for that date.</p>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white">
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="APPROVED">Approved</option>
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
                  <span className="text-slate-500 ml-2">{rep.workDate} · Total {(rep.totalMinutes / 60).toFixed(2)}h · Approved {(rep.approvedMinutes / 60).toFixed(2)}h</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(rep.status)}`}>{formatStatusLabel(rep.status)}</span>
                  {canReview && rep.status === 'APPROVED' && (
                    <button type="button" onClick={() => void handleAmend(rep)} className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-medium">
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
                        {e.projectName ? `${e.projectName}` : formatStatusLabel(e.activityType)}
                        {e.taskTitle ? ` · ${e.taskTitle}` : ''}
                        <span className="text-indigo-600 ml-2">{(e.durationMinutes / 60).toFixed(2)}h ({e.durationMinutes} min)</span>
                      </div>
                      <div className="text-slate-600">{e.description}</div>
                      {e.feedback && <div className="text-rose-600 italic">Feedback: {e.feedback}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${getStatusBadgeClass(e.status)}`}>{formatStatusLabel(e.status)}</span>
                      {canReview && rep.status !== 'FINALIZED' && e.status === 'PENDING' && (
                        <>
                          <button type="button" onClick={() => void handleReview(e.id, 'APPROVED')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button type="button" onClick={() => void handleReview(e.id, 'REJECTED')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium hover:bg-rose-700">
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
    </div>
  );
};
