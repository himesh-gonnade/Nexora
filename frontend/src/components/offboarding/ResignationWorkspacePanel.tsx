import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { offboardingApi } from '../../api/offboardingApi';
import type {
  ManagerRecommendation,
  OffboardingEmployeePrefill,
  ResignationDashboard,
  ResignationRequestItem,
  ResignationStatus,
} from '../../types/offboarding';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  mode: 'self' | 'manage';
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onOpenOffboardingCase?: (caseId: string) => void;
}

export const ResignationWorkspacePanel: React.FC<Props> = ({
  mode,
  hasPerm,
  onNotify,
  onOpenOffboardingCase,
}) => {
  const canManageResignations = hasPerm('offboarding.resignation.manage') || hasPerm('offboarding.cases.manage');
  const canManagerReview = hasPerm('offboarding.resignation.manager');

  const [loading, setLoading] = useState(true);
  const [prefill, setPrefill] = useState<OffboardingEmployeePrefill | null>(null);
  const [myResignations, setMyResignations] = useState<ResignationRequestItem[]>([]);
  const [dashboard, setDashboard] = useState<ResignationDashboard | null>(null);
  const [resignations, setResignations] = useState<ResignationRequestItem[]>([]);
  const [selected, setSelected] = useState<ResignationRequestItem | null>(null);

  // Filters
  const [fDept, setFDept] = useState('');
  const [fStatus, setFStatus] = useState<'' | ResignationStatus>('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');

  // Employee Submission Form
  const [proposedLwd, setProposedLwd] = useState('');
  const [reason, setReason] = useState('');
  const [explanation, setExplanation] = useState('');
  const [letterFile, setLetterFile] = useState<File | null>(null);
  const [supportFile, setSupportFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Employee Clarification & Withdrawal
  const [clarRespText, setClarRespText] = useState('');
  const [clarRespFile, setClarRespFile] = useState<File | null>(null);
  const [withdrawModal, setWithdrawModal] = useState<ResignationRequestItem | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');

  // HR Review Actions
  const [acceptModal, setAcceptModal] = useState<ResignationRequestItem | null>(null);
  const [accLwd, setAccLwd] = useState('');
  const [accLwdReason, setAccLwdReason] = useState('');
  const [accNoticeDays, setAccNoticeDays] = useState('');
  const [accRemarks, setAccRemarks] = useState('');

  const [declineModal, setDeclineModal] = useState<ResignationRequestItem | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  const [clarModal, setClarModal] = useState<ResignationRequestItem | null>(null);
  const [clarRemarks, setClarRemarks] = useState('');

  const [wdReviewModal, setWdReviewModal] = useState<ResignationRequestItem | null>(null);
  const [wdReviewRemarks, setWdReviewRemarks] = useState('');

  const [amendLwdModal, setAmendLwdModal] = useState<ResignationRequestItem | null>(null);
  const [amendLwdDate, setAmendLwdDate] = useState('');
  const [amendLwdReason, setAmendLwdReason] = useState('');

  // Manager Recommendation
  const [mgrRec, setMgrRec] = useState<ManagerRecommendation>('RECOMMEND_ACCEPTANCE');
  const [mgrComments, setMgrComments] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === 'self') {
        const [pf, list] = await Promise.all([
          offboardingApi.getMyResignationPrefill(),
          offboardingApi.listMyResignations(),
        ]);
        setPrefill(pf);
        setMyResignations(list);
      } else {
        if (canManageResignations) {
          const [dash, list] = await Promise.all([
            offboardingApi.getResignationDashboard(),
            offboardingApi.listResignations({
              department: fDept || undefined,
              status: fStatus || undefined,
              from: fFrom || undefined,
              to: fTo || undefined,
            }),
          ]);
          setDashboard(dash);
          setResignations(list);
        } else if (canManagerReview) {
          setResignations(await offboardingApi.listTeamResignations());
        }
      }
    } catch {
      onNotify('error', 'Failed to load resignation records');
    } finally {
      setLoading(false);
    }
  }, [mode, canManageResignations, canManagerReview, fDept, fStatus, fFrom, fTo, onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const refreshSelected = async (id: string) => {
    const fresh = await offboardingApi.getResignation(id);
    setSelected(fresh);
    await loadData();
  };

  const handleDownloadLetter = async (r: ResignationRequestItem, supportDoc = false) => {
    try {
      const blob = await offboardingApi.downloadResignationLetter(r.id, supportDoc);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch {
      onNotify('error', 'Failed to open resignation document');
    }
  };

  const handleDownloadDoc = async (docId: string, filename: string) => {
    try {
      const blob = await offboardingApi.downloadDocument(docId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      onNotify('error', 'Failed to download document');
    }
  };

  const handleSubmitResignation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!letterFile) {
      onNotify('error', 'Please upload your formal resignation letter in PDF format');
      return;
    }
    setSubmitting(true);
    try {
      await offboardingApi.submitResignation(
        { proposedLastWorkingDay: proposedLwd, reason: reason.trim(), detailedExplanation: explanation.trim() },
        letterFile,
        supportFile
      );
      onNotify('success', 'Resignation request submitted for HR review');
      setProposedLwd('');
      setReason('');
      setExplanation('');
      setLetterFile(null);
      setSupportFile(null);
      await loadData();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to submit resignation request');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
        Loading resignation workspace...
      </div>
    );
  }

  // =========================================================================
  // 1. EMPLOYEE PORTAL: MY RESIGNATION & TRACKING
  // =========================================================================
  if (mode === 'self') {
    const activeReq = myResignations.find(
      (r) => r.status !== 'DECLINED' && r.status !== 'WITHDRAWN'
    );

    return (
      <div className="space-y-6 text-xs">
        {!activeReq && prefill && (
          <form onSubmit={(e) => void handleSubmitResignation(e)} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Submit Formal Resignation Request</h3>
              <p className="text-slate-500 mt-0.5">
                Your resignation request will be reviewed by HR before formal offboarding begins.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 rounded-xl border border-slate-200 p-3">
              <div><span className="text-slate-400 block text-[10px]">Employee ID</span><strong>{prefill.employeeId || '—'}</strong></div>
              <div><span className="text-slate-400 block text-[10px]">Name</span><strong>{prefill.fullName}</strong></div>
              <div><span className="text-slate-400 block text-[10px]">Department</span><strong>{prefill.departmentName || '—'}</strong></div>
              <div><span className="text-slate-400 block text-[10px]">Designation</span><strong>{prefill.designation || '—'}</strong></div>
              <div><span className="text-slate-400 block text-[10px]">Reporting Manager</span><strong>{prefill.reportingManagerName || '—'}</strong></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Submission Date</label>
                <input disabled value={new Date().toISOString().slice(0, 10)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Proposed Last Working Day *</label>
                <input type="date" required value={proposedLwd} onChange={(e) => setProposedLwd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Reason for Resignation *</label>
                <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Career Growth, Relocation..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Detailed Resignation Explanation *</label>
              <textarea required rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Provide formal explanation and transition notes..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Resignation Letter (PDF Mandatory) *</label>
                <input type="file" required accept="application/pdf,.pdf" onChange={(e) => setLetterFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600" />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Supporting Documents (Optional)</label>
                <input type="file" onChange={(e) => setSupportFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600" />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700 disabled:opacity-60">
                <Send className="h-3.5 w-3.5" /> {submitting ? 'Submitting...' : 'Submit Resignation'}
              </button>
            </div>
          </form>
        )}

        {myResignations.map((r) => (
          <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">Resignation Request {r.requestCode}</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(r.status)}`}>
                    {formatStatusLabel(r.status)}
                  </span>
                </div>
                <p className="text-slate-500 mt-0.5">
                  Submitted: {r.submissionDate} · Proposed LWD: {r.proposedLastWorkingDay}
                  {r.approvedLastWorkingDay && <> · <strong>Approved LWD: {r.approvedLastWorkingDay}</strong></>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void handleDownloadLetter(r, false)} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1">
                  <Download className="h-3.5 w-3.5" /> View Letter (PDF)
                </button>
                {(r.status === 'PENDING_HR_REVIEW' || r.status === 'UNDER_REVIEW' || r.status === 'CLARIFICATION_REQUESTED' || r.status === 'ACCEPTED') && (
                  <button
                    type="button"
                    onClick={() => { setWithdrawModal(r); setWithdrawReason(''); }}
                    className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 bg-rose-50 hover:bg-rose-100 font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Request Withdrawal
                  </button>
                )}
              </div>
            </div>

            {/* 10-Step Timeline */}
            {r.timeline && r.timeline.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-800">Resignation & Offboarding Timeline</h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {r.timeline.map((step) => (
                    <div
                      key={step.key}
                      className={`rounded-lg border p-2.5 ${
                        step.status === 'COMPLETED'
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : step.status === 'CURRENT'
                          ? 'border-brand-300 bg-brand-50/70'
                          : 'border-slate-200 bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span>Step {step.stepNumber}</span>
                        {step.status === 'COMPLETED' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> :
                         step.status === 'CURRENT' ? <Clock className="h-3.5 w-3.5 text-brand-600" /> : null}
                      </div>
                      <div className="font-semibold text-slate-900 mt-1">{step.label}</div>
                      {step.details && <div className="text-[10px] text-slate-500 mt-0.5 truncate" title={step.details}>{step.details}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {r.hrDecisionRemarks && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <span className="font-semibold text-slate-700">HR Remarks: </span>
                <span className="text-slate-600">{r.hrDecisionRemarks}</span>
              </div>
            )}

            {/* Clarification Response Box */}
            {r.status === 'CLARIFICATION_REQUESTED' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await offboardingApi.respondClarification(r.id, clarRespText, clarRespFile);
                    onNotify('success', 'Clarification response sent to HR');
                    setClarRespText('');
                    setClarRespFile(null);
                    await loadData();
                  } catch {
                    onNotify('error', 'Failed to send clarification response');
                  }
                }}
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"
              >
                <div className="font-bold text-amber-900 flex items-center gap-1.5">
                  <MessageSquare className="h-4 w-4" /> HR Requested Clarification — Please Respond
                </div>
                <textarea required rows={2} value={clarRespText} onChange={(e) => setClarRespText(e.target.value)} placeholder="Enter your response..." className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input type="file" onChange={(e) => setClarRespFile(e.target.files?.[0] || null)} className="text-xs" />
                  <button type="submit" className="px-4 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700">
                    Submit Clarification Response
                  </button>
                </div>
              </form>
            )}

            {/* Downloadable Documents */}
            {r.documents && r.documents.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-800">Official Documents</h4>
                <div className="flex flex-wrap gap-2">
                  {r.documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => void handleDownloadDoc(doc.id, doc.filename)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5 text-brand-600" /> {doc.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* WITHDRAWAL REQUEST MODAL */}
        {withdrawModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await offboardingApi.requestWithdrawal(withdrawModal.id, withdrawReason);
                  onNotify('success', 'Withdrawal request submitted for HR review');
                  setWithdrawModal(null);
                  await loadData();
                } catch (err: unknown) {
                  const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                  onNotify('error', msg || 'Failed to request withdrawal');
                }
              }}
              className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl"
            >
              <h4 className="text-sm font-bold text-slate-900">Request Resignation Withdrawal</h4>
              <p className="text-slate-500">Request {withdrawModal.requestCode} — HR must review and approve your withdrawal.</p>
              <textarea required rows={3} value={withdrawReason} onChange={(e) => setWithdrawReason(e.target.value)} placeholder="Mandatory reason for withdrawal..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setWithdrawModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">Submit Withdrawal</button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. HR & MANAGER RESIGNATION MANAGEMENT DASHBOARD
  // =========================================================================
  return (
    <div className="space-y-6 text-xs">
      {dashboard && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Total Requests', val: dashboard.totalRequests, cls: 'text-slate-900' },
            { label: 'Pending HR Review', val: dashboard.pendingHrReview, cls: 'text-amber-700' },
            { label: 'Under Review / Clarif.', val: dashboard.underReview, cls: 'text-indigo-700' },
            { label: 'Accepted', val: dashboard.accepted, cls: 'text-emerald-700' },
            { label: 'Declined', val: dashboard.declined, cls: 'text-rose-700' },
            { label: 'Withdrawal Req.', val: dashboard.withdrawalRequested, cls: 'text-orange-700' },
            { label: 'Withdrawn', val: dashboard.withdrawn, cls: 'text-slate-500' },
          ].map((k) => (
            <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-3.5">
              <div className="text-[10px] text-slate-500 font-medium">{k.label}</div>
              <div className={`text-xl font-bold mt-1 ${k.cls}`}>{k.val}</div>
            </div>
          ))}
        </div>
      )}

      {canManageResignations && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <input value={fDept} onChange={(e) => setFDept(e.target.value)} placeholder="Filter department..." className="rounded-lg border border-slate-200 px-3 py-1.5 bg-white" />
          <select value={fStatus} onChange={(e) => setFStatus(e.target.value as '' | ResignationStatus)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">
            <option value="">All Statuses</option>
            <option value="PENDING_HR_REVIEW">Pending HR Review</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="CLARIFICATION_REQUESTED">Clarification Requested</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="DECLINED">Declined</option>
            <option value="WITHDRAWAL_REQUESTED">Withdrawal Requested</option>
            <option value="WITHDRAWN">Withdrawn</option>
          </select>
          <input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white" />
          <input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white" />
        </div>
      )}

      {resignations.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">No resignation requests found.</div>
      ) : (
        <div className="space-y-3">
          {resignations.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold text-brand-700">{r.requestCode}</span>
                  <span className="text-sm font-bold text-slate-900">{r.employeeName}</span>
                  {r.employeeIdCode && <span className="text-slate-500">({r.employeeIdCode})</span>}
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(r.status)}`}>
                    {formatStatusLabel(r.status)}
                  </span>
                  {r.managerRecommendation && (
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                      Mgr: {formatStatusLabel(r.managerRecommendation)}
                    </span>
                  )}
                </div>
                <div className="text-slate-500">
                  {r.departmentName || '—'} · {r.designation || '—'} · Submitted: {r.submissionDate} · Proposed LWD: <strong>{r.proposedLastWorkingDay}</strong>
                  {r.approvedLastWorkingDay && <> · Approved LWD: <strong className="text-emerald-700">{r.approvedLastWorkingDay}</strong></>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void offboardingApi.getResignation(r.id).then(setSelected)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
              >
                Review Profile
              </button>
            </div>
          ))}
        </div>
      )}

      {/* RESIGNATION DETAIL MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-brand-700">{selected.requestCode}</span>
                  <h3 className="text-base font-bold text-slate-900">{selected.employeeName}</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(selected.status)}`}>
                    {formatStatusLabel(selected.status)}
                  </span>
                </div>
                <div className="text-slate-500 mt-0.5">
                  {selected.departmentName || '—'} · {selected.designation || '—'} · Manager: {selected.reportingManagerName || '—'}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {selected.offboardingCaseId && onOpenOffboardingCase && (
                  <button
                    type="button"
                    onClick={() => {
                      const cid = selected.offboardingCaseId!;
                      setSelected(null);
                      onOpenOffboardingCase(cid);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                  >
                    Open Offboarding Case
                  </button>
                )}
                <button type="button" onClick={() => setSelected(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white">Close</button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl border border-slate-200 p-4">
                <div className="space-y-1.5">
                  <div><span className="text-slate-400">Submission Date:</span> <strong>{selected.submissionDate}</strong></div>
                  <div><span className="text-slate-400">Proposed LWD:</span> <strong>{selected.proposedLastWorkingDay}</strong></div>
                  <div><span className="text-slate-400">Approved LWD:</span> <strong>{selected.approvedLastWorkingDay || '—'}</strong></div>
                  <div><span className="text-slate-400">Contractual Notice:</span> <strong>{selected.contractualNoticeDays} days</strong></div>
                </div>
                <div className="space-y-1.5">
                  <div><span className="text-slate-400">Reason:</span> <strong>{selected.reason}</strong></div>
                  <div><span className="text-slate-400">Explanation:</span> <span className="text-slate-700">{selected.detailedExplanation}</span></div>
                  <div className="flex gap-2 pt-1">
                    <button type="button" onClick={() => void handleDownloadLetter(selected, false)} className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5 text-rose-600" /> {selected.letterFilename}
                    </button>
                    {selected.hasSupportDoc && (
                      <button type="button" onClick={() => void handleDownloadLetter(selected, true)} className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1">
                        <Download className="h-3.5 w-3.5" /> {selected.supportDocFilename}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* HR Decision Actions */}
              {canManageResignations && (
                <div className="flex flex-wrap gap-2">
                  {(selected.status === 'PENDING_HR_REVIEW' || selected.status === 'UNDER_REVIEW' || selected.status === 'CLARIFICATION_REQUESTED') && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAcceptModal(selected);
                          setAccLwd(selected.proposedLastWorkingDay);
                          setAccLwdReason('');
                          setAccNoticeDays(String(selected.contractualNoticeDays));
                          setAccRemarks('');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                      >
                        <ShieldCheck className="h-4 w-4" /> Accept Resignation & Start Offboarding
                      </button>
                      <button
                        type="button"
                        onClick={() => { setClarModal(selected); setClarRemarks(''); }}
                        className="px-3.5 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="h-4 w-4" /> Request Clarification
                      </button>
                      <button
                        type="button"
                        onClick={() => { setDeclineModal(selected); setDeclineReason(''); }}
                        className="px-3.5 py-2 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 inline-flex items-center gap-1.5"
                      >
                        <XCircle className="h-4 w-4" /> Decline Resignation
                      </button>
                    </>
                  )}
                  {selected.status === 'WITHDRAWAL_REQUESTED' && (
                    <button
                      type="button"
                      onClick={() => { setWdReviewModal(selected); setWdReviewRemarks(''); }}
                      className="px-3.5 py-2 rounded-lg bg-orange-600 text-white font-semibold hover:bg-orange-700"
                    >
                      Review Withdrawal Request
                    </button>
                  )}
                  {selected.status === 'ACCEPTED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmendLwdModal(selected);
                        setAmendLwdDate(selected.approvedLastWorkingDay || selected.proposedLastWorkingDay);
                        setAmendLwdReason('');
                      }}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold"
                    >
                      Amend Approved LWD
                    </button>
                  )}
                </div>
              )}

              {/* Reporting Manager Recommendation */}
              {canManagerReview && selected.status !== 'DECLINED' && selected.status !== 'WITHDRAWN' && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await offboardingApi.submitManagerReview(selected.id, mgrRec, mgrComments);
                      onNotify('success', 'Manager recommendation saved');
                      setMgrComments('');
                      await refreshSelected(selected.id);
                    } catch (err: unknown) {
                      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                      onNotify('error', msg || 'Failed to save manager recommendation');
                    }
                  }}
                  className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2.5"
                >
                  <div className="font-semibold text-indigo-900">Reporting Manager Recommendation (Advisory)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select value={mgrRec} onChange={(e) => setMgrRec(e.target.value as ManagerRecommendation)} className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5">
                      <option value="RECOMMEND_ACCEPTANCE">Recommend Acceptance</option>
                      <option value="REQUEST_DISCUSSION">Request Discussion</option>
                      <option value="RETENTION_RECOMMENDED">Submit Retention Recommendation</option>
                    </select>
                    <input value={mgrComments} onChange={(e) => setMgrComments(e.target.value)} placeholder="Manager comments..." className="sm:col-span-2 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5" />
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700">
                      Submit Recommendation
                    </button>
                  </div>
                </form>
              )}

              {/* History & Audit Trail */}
              {selected.history && selected.history.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-slate-800">Review & Clarification History</h4>
                  <div className="space-y-1.5">
                    {selected.history.map((h) => (
                      <div key={h.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-900">{formatStatusLabel(h.actionType)}</span>
                          <span className="text-slate-500 ml-2">by {h.actorName} ({h.actorRole})</span>
                          {h.remarks && <div className="text-slate-700 mt-0.5">{h.remarks}</div>}
                        </div>
                        <span className="text-[10px] text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACCEPT RESIGNATION MODAL */}
      {acceptModal && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await offboardingApi.acceptResignation(acceptModal.id, {
                  approvedLastWorkingDay: accLwd || undefined,
                  lwdChangeReason: accLwdReason.trim() || undefined,
                  noticePeriodDays: accNoticeDays ? Number(accNoticeDays) : undefined,
                  hrDecisionRemarks: accRemarks.trim() || undefined,
                });
                onNotify('success', `Resignation accepted and offboarding initiated for ${acceptModal.employeeName}`);
                setAcceptModal(null);
                await refreshSelected(acceptModal.id);
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                onNotify('error', msg || 'Failed to accept resignation');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <h4 className="text-sm font-bold text-slate-900">Accept Resignation & Initiate Offboarding</h4>
            <div>
              <label className="font-semibold block mb-1">Approved Last Working Day *</label>
              <input type="date" required value={accLwd} onChange={(e) => setAccLwd(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            {accLwd && accLwd !== acceptModal.proposedLastWorkingDay && (
              <div>
                <label className="font-semibold text-rose-700 block mb-1">Mandatory Reason for LWD Modification *</label>
                <input required value={accLwdReason} onChange={(e) => setAccLwdReason(e.target.value)} placeholder="Explain why LWD was changed..." className="w-full rounded-lg border border-rose-300 px-3 py-2" />
              </div>
            )}
            <div>
              <label className="font-semibold block mb-1">Notice Period (Days)</label>
              <input type="number" min={0} value={accNoticeDays} onChange={(e) => setAccNoticeDays(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <textarea rows={2} value={accRemarks} onChange={(e) => setAccRemarks(e.target.value)} placeholder="HR acceptance remarks..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAcceptModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">Confirm Acceptance</button>
            </div>
          </form>
        </div>
      )}

      {/* DECLINE MODAL */}
      {declineModal && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await offboardingApi.declineResignation(declineModal.id, declineReason);
                onNotify('success', 'Resignation declined');
                setDeclineModal(null);
                await refreshSelected(declineModal.id);
              } catch (err: unknown) {
                const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
                onNotify('error', msg || 'Failed to decline resignation');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <h4 className="text-sm font-bold text-slate-900">Decline Resignation Request</h4>
            <textarea required rows={3} value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} placeholder="Mandatory reason for declining resignation..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeclineModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">Confirm Decline</button>
            </div>
          </form>
        </div>
      )}

      {/* CLARIFICATION MODAL */}
      {clarModal && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await offboardingApi.requestClarification(clarModal.id, clarRemarks);
                onNotify('success', 'Clarification requested from employee');
                setClarModal(null);
                await refreshSelected(clarModal.id);
              } catch {
                onNotify('error', 'Failed to request clarification');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <h4 className="text-sm font-bold text-slate-900">Request Clarification from Employee</h4>
            <textarea required rows={3} value={clarRemarks} onChange={(e) => setClarRemarks(e.target.value)} placeholder="Specify what clarification or documents are needed..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setClarModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-amber-600 text-white font-semibold">Send Request</button>
            </div>
          </form>
        </div>
      )}

      {/* WITHDRAWAL REVIEW MODAL */}
      {wdReviewModal && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl">
            <h4 className="text-sm font-bold text-slate-900">Review Withdrawal Request</h4>
            <div className="rounded-lg bg-slate-50 p-3 text-slate-700">Employee Reason: {wdReviewModal.withdrawalReason}</div>
            <textarea required rows={2} value={wdReviewRemarks} onChange={(e) => setWdReviewRemarks(e.target.value)} placeholder="HR decision remarks (mandatory)..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setWdReviewModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button
                type="button"
                disabled={!wdReviewRemarks.trim()}
                onClick={() => void offboardingApi.reviewWithdrawal(wdReviewModal.id, false, wdReviewRemarks).then(() => { setWdReviewModal(null); void refreshSelected(wdReviewModal.id); })}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold disabled:opacity-50"
              >
                Decline Withdrawal
              </button>
              <button
                type="button"
                disabled={!wdReviewRemarks.trim()}
                onClick={() => void offboardingApi.reviewWithdrawal(wdReviewModal.id, true, wdReviewRemarks).then(() => { setWdReviewModal(null); void refreshSelected(wdReviewModal.id); })}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
              >
                Approve Withdrawal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AMEND LWD MODAL */}
      {amendLwdModal && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await offboardingApi.amendApprovedLwd(amendLwdModal.id, amendLwdDate, amendLwdReason);
                onNotify('success', 'Approved last working day amended');
                setAmendLwdModal(null);
                await refreshSelected(amendLwdModal.id);
              } catch {
                onNotify('error', 'Failed to amend LWD');
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 space-y-3 shadow-xl"
          >
            <h4 className="text-sm font-bold text-slate-900">Amend Approved Last Working Day</h4>
            <input type="date" required value={amendLwdDate} onChange={(e) => setAmendLwdDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <textarea required rows={2} value={amendLwdReason} onChange={(e) => setAmendLwdReason(e.target.value)} placeholder="Mandatory reason for LWD change..." className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAmendLwdModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-300">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">Save LWD</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
