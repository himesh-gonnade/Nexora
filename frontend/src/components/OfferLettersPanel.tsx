import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import type { JobApplication, JobOpening, OfferLetter } from '../types/platform';
import { formatCandidateCode, formatDisplayDate } from '../utils/jobFormatting';

interface OfferLettersPanelProps {
  applications: JobApplication[];
  jobs: JobOpening[];
  offers: OfferLetter[];
  canSendOffers: boolean;
  initialApplicationId?: string;
  initialPositionTitle?: string;
  defaultCompanyName?: string;
  onRefresh: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const MAX_OFFER_PDF_BYTES = 5 * 1024 * 1024;

export const OfferLettersPanel: React.FC<OfferLettersPanelProps> = ({
  applications,
  offers,
  canSendOffers,
  initialApplicationId,
  onRefresh,
  onNotify,
}) => {
  const navigate = useNavigate();
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);

  // Upload Offer Letter modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState(initialApplicationId || '');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPositionTitle, setUploadPositionTitle] = useState('');
  const [uploadSalaryOffered, setUploadSalaryOffered] = useState('');
  const [uploadStartDate, setUploadStartDate] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);
  const [submittingUpload, setSubmittingUpload] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  // Replace Offer Letter modal state
  const [replaceTarget, setReplaceTarget] = useState<OfferLetter | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceReason, setReplaceReason] = useState('');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [submittingReplace, setSubmittingReplace] = useState(false);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  // PDF preview modal state
  const [pdfPreview, setPdfPreview] = useState<{ url: string; filename: string } | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const issuedApplicationIds = useMemo(
    () => new Set(offers.map((o) => o.applicationId)),
    [offers]
  );

  const eligibleApplications = useMemo(
    () =>
      applications.filter(
        (a) => a.stage === 'SELECTED' && !issuedApplicationIds.has(a.id)
      ),
    [applications, issuedApplicationIds]
  );

  const selectedApplication = useMemo(
    () => eligibleApplications.find((a) => a.id === selectedAppId) || null,
    [eligibleApplications, selectedAppId]
  );

  const handleGenerateClick = () => {
    const query = initialApplicationId
      ? `?applicationId=${encodeURIComponent(initialApplicationId)}`
      : '';
    navigate(`/dashboard/hr/offers/new${query}`);
  };

  const openUploadModal = () => {
    const defaultApp =
      eligibleApplications.find((a) => a.id === initialApplicationId) ||
      eligibleApplications[0] ||
      null;
    setSelectedAppId(defaultApp?.id || '');
    setUploadPositionTitle(defaultApp?.jobTitle || '');
    setUploadSalaryOffered('');
    setUploadStartDate('');
    setUploadNotes('');
    setUploadFile(null);
    setConfirmSend(false);
    setUploadModalOpen(true);
  };

  const validatePdfSelection = (file: File): boolean => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      onNotify('error', 'Only PDF (.pdf) files are allowed for offer letter upload.');
      return false;
    }
    if (file.size > MAX_OFFER_PDF_BYTES) {
      onNotify('error', 'Offer letter PDF size must not exceed 5 MB.');
      return false;
    }
    return true;
  };

  const openLocalFilePreview = (file: File) => {
    const url = URL.createObjectURL(file);
    setPdfPreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return { url, filename: file.name };
    });
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppId) {
      onNotify('error', 'Please select an eligible candidate application.');
      return;
    }
    if (!uploadFile) {
      onNotify('error', 'Please select a PDF offer letter file.');
      return;
    }
    if (!confirmSend) {
      onNotify('error', 'Please confirm before sending the offer letter to the candidate.');
      return;
    }
    setSubmittingUpload(true);
    try {
      await platformApi.uploadOfferLetter({
        applicationId: selectedAppId,
        file: uploadFile,
        positionTitle: uploadPositionTitle.trim() || undefined,
        salaryOffered: uploadSalaryOffered.trim() || undefined,
        startDate: uploadStartDate || undefined,
        notes: uploadNotes.trim() || undefined,
      });
      onNotify('success', `Offer letter uploaded and sent to ${selectedApplication?.candidateName || 'candidate'}.`);
      setUploadModalOpen(false);
      setUploadFile(null);
      await onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to upload offer letter PDF');
    } finally {
      setSubmittingUpload(false);
    }
  };

  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceTarget || !replaceFile) {
      onNotify('error', 'Please select a replacement PDF file.');
      return;
    }
    if (!confirmReplace) {
      onNotify('error', 'Please confirm replacing the offer letter.');
      return;
    }
    setSubmittingReplace(true);
    try {
      await platformApi.replaceOfferLetter(
        replaceTarget.id,
        replaceFile,
        replaceReason.trim() || undefined
      );
      onNotify('success', `Updated offer letter PDF sent to ${replaceTarget.candidateName}.`);
      setReplaceTarget(null);
      setReplaceFile(null);
      setReplaceReason('');
      setConfirmReplace(false);
      await onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to replace offer letter PDF');
    } finally {
      setSubmittingReplace(false);
    }
  };

  const handleCompanyOfferView = async (offer: OfferLetter) => {
    if (!offer.hasUploadedFile) {
      setExpandedOfferId(expandedOfferId === offer.id ? null : offer.id);
      return;
    }
    try {
      const blob = await platformApi.downloadCompanyOfferLetter(offer.id, true);
      const url = URL.createObjectURL(blob);
      setPdfPreview((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { url, filename: offer.fileName || 'Offer_Letter.pdf' };
      });
    } catch {
      onNotify('error', 'Failed to open offer letter PDF');
    }
  };

  const handleCompanyOfferDownload = async (offer: OfferLetter) => {
    try {
      const blob = await platformApi.downloadCompanyOfferLetter(offer.id, false);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeTitle = offer.positionTitle.replace(/[^a-zA-Z0-9_-]+/g, '_');
      link.download = offer.hasUploadedFile
        ? offer.fileName || `Offer_Letter_${safeTitle}.pdf`
        : `Offer_Letter_${safeTitle}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      onNotify('error', 'Failed to download offer letter');
    }
  };

  const handleResend = async (offer: OfferLetter) => {
    setResendingId(offer.id);
    try {
      await platformApi.resendOfferNotification(offer.id);
      onNotify('success', `Offer notification resent to ${offer.candidateName}.`);
      await onRefresh();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to resend offer notification');
    } finally {
      setResendingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar with Generate & Upload Offer Letter Buttons */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-brand-600" /> Offer Letters
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {eligibleApplications.length > 0
              ? `${eligibleApplications.length} ${eligibleApplications.length === 1 ? 'candidate is' : 'candidates are'} in SELECTED stage and ready for an offer letter.`
              : 'Generate or manually upload individual PDF offer letters and track candidate responses.'}
          </p>
        </div>

        {canSendOffers && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openUploadModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold px-4 py-2.5 transition"
            >
              <Upload className="h-4 w-4" />
              Upload Offer Letter
            </button>
            <button
              type="button"
              onClick={handleGenerateClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition"
            >
              <Plus className="h-4 w-4" />
              Generate Offer Letter
            </button>
          </div>
        )}
      </div>

      {/* Issued Offer Letters */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Issued Offer Letters ({offers.length})
        </h3>
        {offers.length === 0 ? (
          <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
            No offer letters have been issued yet.
          </div>
        ) : (
          offers.map((o) => {
            const isExpanded = expandedOfferId === o.id;
            const isRejected = o.status === 'REJECTED' || o.status === 'DECLINED';
            const isUploaded = o.offerType === 'UPLOADED' || Boolean(o.hasUploadedFile);
            const displayStatus = o.status === 'PENDING' && o.viewedAt ? 'VIEWED' : o.status === 'PENDING' ? 'SENT' : o.status;
            return (
              <div key={o.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {formatCandidateCode(o.applicationId)}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {o.candidateName}
                      </span>
                      <span className="text-xs text-slate-500">— {o.positionTitle}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          isUploaded
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {isUploaded ? 'Uploaded PDF' : 'Generated'}
                        {o.versionNumber && o.versionNumber > 1 ? ` · v${o.versionNumber}` : ''}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-2 gap-y-0.5">
                      <span>{o.companyName}</span>
                      <span>· Salary: {o.salaryOffered}</span>
                      <span>· Joining: {formatDisplayDate(o.startDate)}</span>
                      <span>· Issued: {formatDisplayDate(o.uploadedAt || o.sentAt)}</span>
                      {o.fileName && <span>· File: {o.fileName}</span>}
                      {o.viewedAt && <span>· Viewed: {formatDisplayDate(o.viewedAt)}</span>}
                      {o.respondedAt && <span>· Responded: {formatDisplayDate(o.respondedAt)}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCompanyOfferView(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {o.hasUploadedFile ? 'View PDF' : isExpanded ? 'Hide Letter' : 'View Letter'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCompanyOfferDownload(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                    {canSendOffers && o.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={resendingId === o.id}
                        onClick={() => void handleResend(o)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {resendingId === o.id ? 'Sending...' : 'Resend'}
                      </button>
                    )}
                    {canSendOffers && o.status !== 'ACCEPTED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplaceTarget(o);
                          setReplaceFile(null);
                          setReplaceReason('');
                          setConfirmReplace(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Replace PDF
                      </button>
                    )}
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        o.status === 'ACCEPTED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : isRejected
                            ? 'bg-red-50 text-red-700'
                            : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {displayStatus}
                    </span>
                  </div>
                </div>
                {isRejected && o.rejectionReason && (
                  <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs text-red-800">
                    <span className="font-semibold">Candidate Rejection Reason:</span>{' '}
                    {o.rejectionReason}
                  </div>
                )}
                {isExpanded && o.terms && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 whitespace-pre-line">
                    {o.terms}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Upload Offer Letter Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Upload Offer Letter (PDF)</h3>
                <p className="text-xs text-slate-500">
                  Upload a candidate-specific PDF offer letter. It will be linked only to the selected candidate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {eligibleApplications.length === 0 ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
                No candidates are currently in the <strong>SELECTED</strong> stage without an existing offer letter.
                Move a candidate to SELECTED in ATS first, or use <strong>Replace PDF</strong> on an existing pending offer.
              </div>
            ) : (
              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Candidate (SELECTED stage) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={selectedAppId}
                    onChange={(e) => {
                      const appId = e.target.value;
                      setSelectedAppId(appId);
                      const found = eligibleApplications.find((a) => a.id === appId);
                      if (found) setUploadPositionTitle(found.jobTitle);
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Choose candidate...</option>
                    {eligibleApplications.map((a) => (
                      <option key={a.id} value={a.id}>
                        {formatCandidateCode(a.id)} · {a.candidateName} ({a.jobTitle})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedApplication && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-slate-900">
                      {selectedApplication.candidateName} · {formatCandidateCode(selectedApplication.id)}
                    </div>
                    <div className="text-slate-600">
                      Email: {selectedApplication.candidateEmail} · Job: {selectedApplication.jobTitle}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Position Title
                    </label>
                    <input
                      value={uploadPositionTitle}
                      onChange={(e) => setUploadPositionTitle(e.target.value)}
                      placeholder="e.g. Senior Backend Engineer"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Compensation Summary (Optional)
                    </label>
                    <input
                      value={uploadSalaryOffered}
                      onChange={(e) => setUploadSalaryOffered(e.target.value)}
                      placeholder="e.g. ₹12,00,000 / year"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Joining Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={uploadStartDate}
                      onChange={(e) => setUploadStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Offer Letter PDF <span className="text-rose-500">*</span>
                  </label>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Accepted format: PDF (.pdf) only, maximum 5 MB.
                  </p>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f && validatePdfSelection(f)) {
                        setUploadFile(f);
                      } else {
                        e.target.value = '';
                      }
                    }}
                    className="hidden"
                  />
                  {uploadFile ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
                        <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{uploadFile.name}</span>
                        <span className="text-[11px] text-emerald-700">
                          ({(uploadFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openLocalFilePreview(uploadFile)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-white text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => uploadInputRef.current?.click()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadFile(null);
                            if (uploadInputRef.current) uploadInputRef.current.value = '';
                          }}
                          className="text-rose-600 hover:text-rose-800 p-1"
                          title="Remove selected file"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => uploadInputRef.current?.click()}
                      className="w-full rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50 py-5 text-xs font-semibold text-slate-600 hover:text-indigo-700 flex items-center justify-center gap-2 transition"
                    >
                      <Upload className="h-4 w-4" /> Select Offer Letter PDF
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cover / Notes for Candidate (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    placeholder="Optional instructions or welcome message..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmSend}
                    onChange={(e) => setConfirmSend(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I confirm this PDF offer letter belongs specifically to{' '}
                    <strong>{selectedApplication?.candidateName || 'this candidate'}</strong> and should be sent immediately.
                  </span>
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUploadModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingUpload || !uploadFile || !confirmSend}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {submittingUpload ? 'Uploading & Sending...' : 'Confirm & Send Offer Letter'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Replace Offer Letter PDF Modal */}
      {replaceTarget && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Replace Offer Letter PDF</h3>
                <p className="text-xs text-slate-500">
                  Candidate: <strong>{replaceTarget.candidateName}</strong> ({replaceTarget.positionTitle})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReplaceSubmit} className="space-y-4">
              <input
                ref={replaceInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && validatePdfSelection(f)) {
                    setReplaceFile(f);
                  } else {
                    e.target.value = '';
                  }
                }}
                className="hidden"
              />

              {replaceFile ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs">
                  <span className="font-medium text-emerald-900 truncate">{replaceFile.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openLocalFilePreview(replaceFile)}
                      className="text-emerald-700 font-semibold hover:underline"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => replaceInputRef.current?.click()}
                      className="text-slate-700 font-semibold hover:underline"
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => replaceInputRef.current?.click()}
                  className="w-full rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50 py-5 text-xs font-semibold text-slate-600 flex items-center justify-center gap-2"
                >
                  <Upload className="h-4 w-4" /> Select New Offer Letter PDF (max 5 MB)
                </button>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Replacement (for audit log)
                </label>
                <input
                  value={replaceReason}
                  onChange={(e) => setReplaceReason(e.target.value)}
                  placeholder="e.g. Updated compensation breakdown"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmReplace}
                  onChange={(e) => setConfirmReplace(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  I confirm issuing this updated PDF (version {(replaceTarget.versionNumber || 1) + 1}) and notifying{' '}
                  <strong>{replaceTarget.candidateName}</strong>.
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReplaceTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReplace || !replaceFile || !confirmReplace}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submittingReplace ? 'Replacing...' : 'Replace & Notify Candidate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      {pdfPreview && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <FileText className="h-4 w-4 text-indigo-600" />
                <span>{pdfPreview.filename}</span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={pdfPreview.url}
                  download={pdfPreview.filename}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreview.url);
                    setPdfPreview(null);
                  }}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100 p-4">
              <iframe
                src={pdfPreview.url}
                title={pdfPreview.filename}
                className="w-full h-full rounded-lg bg-white border border-slate-200"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
