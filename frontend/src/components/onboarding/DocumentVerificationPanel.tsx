import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Upload, Download, CheckCircle2, XCircle, RotateCcw, History, ArrowLeft, FileText, ChevronRight } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  DocumentVerificationLog,
  OnboardingDocument,
  OnboardingDocumentStatus,
  OnboardingRecord,
} from '../../types/platform';
import { DOCUMENT_CATEGORIES, getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  initialHireId?: string;
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const DocumentVerificationPanel: React.FC<Props> = ({ onboards, initialHireId, hasPerm, onNotify }) => {
  const [docs, setDocs] = useState<OnboardingDocument[]>([]);
  const [selectedHireId, setSelectedHireId] = useState(initialHireId || '');
  const [showAllMode, setShowAllMode] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [reviewDoc, setReviewDoc] = useState<OnboardingDocument | null>(null);
  const [remarks, setRemarks] = useState('');
  const [historyDoc, setHistoryDoc] = useState<OnboardingDocument | null>(null);
  const [historyLogs, setHistoryLogs] = useState<DocumentVerificationLog[]>([]);

  // Upload new document
  const [uploadHireId, setUploadHireId] = useState('');
  const [uploadCategory, setUploadCategory] = useState('IDENTITY_PROOF');
  const [uploadName, setUploadName] = useState('');

  const load = useCallback(async () => {
    try {
      setDocs(await platformApi.listOnboardingDocuments(selectedHireId || undefined));
    } catch {
      onNotify('error', 'Failed to load onboarding documents');
    }
  }, [selectedHireId, onNotify]);

  useEffect(() => {
    if (initialHireId) {
      setSelectedHireId(initialHireId);
      setShowAllMode(false);
    }
  }, [initialHireId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (onboardingId: string, file: File, opts?: { documentId?: string; category?: string; documentName?: string }) => {
    try {
      await platformApi.uploadOnboardingDocument(onboardingId, file, opts);
      onNotify('success', 'Document uploaded securely');
      await load();
    } catch {
      onNotify('error', 'Failed to upload document');
    }
  };

  const handleReview = async (decision: OnboardingDocumentStatus) => {
    if (!reviewDoc) return;
    if ((decision === 'REJECTED' || decision === 'REUPLOAD_REQUESTED') && !remarks.trim()) {
      onNotify('error', 'Please enter a rejection or re-upload reason');
      return;
    }
    try {
      await platformApi.reviewOnboardingDocument(reviewDoc.id, decision, remarks.trim() || undefined);
      onNotify('success', `Document marked as ${decision}`);
      setReviewDoc(null);
      setRemarks('');
      await load();
    } catch {
      onNotify('error', 'Failed to update document verification');
    }
  };

  const openHistory = async (doc: OnboardingDocument) => {
    setHistoryDoc(doc);
    try {
      setHistoryLogs(await platformApi.getDocumentHistory(doc.id));
    } catch {
      setHistoryLogs([]);
    }
  };

  const filtered = docs.filter((d) => !statusFilter || d.status === statusFilter);
  const selectedHire = onboards.find((o) => o.id === selectedHireId) || null;

  const docStatsByHire = useMemo(() => {
    const map = new Map<string, { total: number; pendingUpload: number; awaitingReview: number; approved: number; rejected: number }>();
    for (const d of docs) {
      const cur = map.get(d.onboardingId) || { total: 0, pendingUpload: 0, awaitingReview: 0, approved: 0, rejected: 0 };
      cur.total += 1;
      if (d.status === 'PENDING_UPLOAD') cur.pendingUpload += 1;
      else if (d.status === 'UPLOADED') cur.awaitingReview += 1;
      else if (d.status === 'APPROVED') cur.approved += 1;
      else if (d.status === 'REJECTED' || d.status === 'REUPLOAD_REQUESTED') cur.rejected += 1;
      map.set(d.onboardingId, cur);
    }
    return map;
  }, [docs]);

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    return onboards.filter(
      (o) =>
        !q ||
        o.candidateName.toLowerCase().includes(q) ||
        (o.officialEmail || o.candidateEmail).toLowerCase().includes(q) ||
        o.positionTitle.toLowerCase().includes(q)
    );
  }, [onboards, candidateSearch]);

  if (!selectedHireId && !showAllMode) {
    return (
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Document Verification — Select Candidate</h3>
            <p className="text-xs text-slate-500">Click any candidate/new hire to open and verify their onboarding documents.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={candidateSearch}
              onChange={(e) => setCandidateSearch(e.target.value)}
              placeholder="Search candidate, email, role..."
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-56"
            />
            <button
              type="button"
              onClick={() => setShowAllMode(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              View All Documents ({docs.length})
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Candidate / New Hire</th>
                <th className="px-4 py-3">Position & Department</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Total Docs</th>
                <th className="px-4 py-3">Awaiting Review</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3">Rejected / Pending</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">No onboarding candidates found.</td>
                </tr>
              ) : (
                filteredCandidates.map((hire) => {
                  const st = docStatsByHire.get(hire.id) || { total: 0, pendingUpload: 0, awaitingReview: 0, approved: 0, rejected: 0 };
                  return (
                    <tr
                      key={hire.id}
                      onClick={() => { setSelectedHireId(hire.id); setUploadHireId(hire.id); }}
                      className="hover:bg-brand-50/40 cursor-pointer transition"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 text-sm">{hire.candidateName}</div>
                        <div className="text-slate-500">{hire.officialEmail || hire.candidateEmail}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">{hire.positionTitle}</div>
                        <div className="text-slate-500">{hire.departmentName || '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{hire.startDate}</td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{st.total}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${st.awaitingReview > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                          {st.awaitingReview}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">{st.approved}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-rose-600 font-semibold">{st.rejected}</span>
                        <span className="text-slate-400"> / {st.pendingUpload} pending</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold">
                          <FileText className="h-3.5 w-3.5" /> Open Docs <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap gap-3 items-center">
          <button
            type="button"
            onClick={() => { setSelectedHireId(''); setShowAllMode(false); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Candidates
          </button>
          {selectedHire && (
            <div className="text-xs">
              <div className="font-bold text-slate-900 text-sm">{selectedHire.candidateName}</div>
              <div className="text-slate-500">{selectedHire.positionTitle} · Joining {selectedHire.startDate}</div>
            </div>
          )}
          <select value={selectedHireId} onChange={(e) => setSelectedHireId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
            <option value="">All New Hires</option>
            {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
            <option value="">All Statuses</option>
            <option value="PENDING_UPLOAD">Pending Upload</option>
            <option value="UPLOADED">Uploaded</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="REUPLOAD_REQUESTED">Re-upload Requested</option>
          </select>
        </div>

        {hasPerm('onboarding.documents.create') && onboards.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select value={uploadHireId || onboards[0]?.id || ''} onChange={(e) => setUploadHireId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
              {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName}</option>)}
            </select>
            <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
              {DOCUMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
            <input value={uploadName} onChange={(e) => setUploadName(e.target.value)} placeholder="Document name" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs w-40" />
            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-medium cursor-pointer hover:bg-brand-700">
              <Upload className="h-3.5 w-3.5" /> Upload
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  const targetHire = uploadHireId || onboards[0]?.id;
                  if (file && targetHire) {
                    void handleUpload(targetHire, file, { category: uploadCategory, documentName: uploadName || file.name });
                    setUploadName('');
                  }
                }}
              />
            </label>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">New Hire</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Document</th>
              <th className="px-4 py-3">Version & Dates</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Verified By</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No documents found.</td></tr>
            ) : (
              filtered.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900">{doc.candidateName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{doc.category.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3">
                    <div className="text-slate-900">{doc.documentName}</div>
                    {doc.fileName && <div className="text-xs text-slate-500">{doc.fileName}</div>}
                    {doc.rejectionReason && <div className="text-xs text-rose-600 mt-0.5">Reason: {doc.rejectionReason}</div>}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>v{doc.versionNumber}</div>
                    {doc.uploadedAt && <div>Uploaded: {new Date(doc.uploadedAt).toLocaleDateString()}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(doc.status)}`}>{doc.status}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {doc.verifiedByName ? `${doc.verifiedByName}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    {doc.hasFile && (
                      <button
                        onClick={() => void platformApi.downloadOnboardingDocument(doc.id).then((b) => triggerBlobDownload(b, doc.fileName || 'document'))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 text-xs hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {(hasPerm('onboarding.documents.approve') || hasPerm('onboarding.documents.reject')) && doc.hasFile && (
                      <button
                        onClick={() => { setReviewDoc(doc); setRemarks(''); }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 text-white text-xs hover:bg-brand-700"
                      >
                        Verify
                      </button>
                    )}
                    <button onClick={() => void openHistory(doc)} className="inline-flex items-center p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50">
                      <History className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {reviewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Verify Document: {reviewDoc.documentName}</h3>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
              placeholder="Verification remarks or rejection/re-upload reason..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <button onClick={() => setReviewDoc(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs">Cancel</button>
              {hasPerm('onboarding.documents.reject') && (
                <>
                  <button onClick={() => void handleReview('REUPLOAD_REQUESTED')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs">
                    <RotateCcw className="h-3.5 w-3.5" /> Request Re-upload
                  </button>
                  <button onClick={() => void handleReview('REJECTED')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs">
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </>
              )}
              {hasPerm('onboarding.documents.approve') && (
                <button onClick={() => void handleReview('APPROVED')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {historyDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-semibold text-slate-900">History: {historyDoc.documentName}</h3>
              <button onClick={() => setHistoryDoc(null)} className="text-xs text-slate-500">Close</button>
            </div>
            {historyLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No verification events yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {historyLogs.map((l) => (
                  <div key={l.id} className="text-xs border-l-2 border-slate-200 pl-3 py-1">
                    <div className="font-medium text-slate-800">{l.action}</div>
                    {l.remarks && <div className="text-slate-600">{l.remarks}</div>}
                    <div className="text-slate-400">{l.actedByName || 'System'} · {new Date(l.actedAt).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
