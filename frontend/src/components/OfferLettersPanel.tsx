import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Calendar,
  DollarSign,
  Eye,
  FileText,
  RefreshCw,
  Send,
  Briefcase,
  MapPin,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import type { JobApplication, JobOpening, OfferLetter } from '../types/platform';
import { formatDisplayDate, formatEmploymentType } from '../utils/jobFormatting';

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

function buildOfferTemplate(params: {
  companyName: string;
  candidateName: string;
  positionTitle: string;
  salaryOffered: string;
  startDate: string;
  location: string;
  employmentType: string;
}): string {
  const {
    companyName,
    candidateName,
    positionTitle,
    salaryOffered,
    startDate,
    location,
    employmentType,
  } = params;

  const formattedDate = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const formattedStart = startDate ? formatDisplayDate(startDate) : '[Start Date]';

  return `${companyName || '[Company Name]'}
Date: ${formattedDate}

To,
${candidateName || '[Candidate Name]'}

Subject: Offer of Employment – ${positionTitle || '[Job Role]'}

Dear ${candidateName || '[Candidate Name]'},

We are pleased to offer you the position of ${positionTitle || '[Job Role]'} (${employmentType || 'Full-time'}) at ${companyName || '[Company Name]'}${location ? `, based in ${location}` : ''}. Your skills, experience, and interview performance stood out, and we are excited to welcome you to our team.

Key Terms of Employment:
• Position / Job Role: ${positionTitle || '[Job Role]'}
• Company: ${companyName || '[Company Name]'}
• Employment Type: ${employmentType || 'Full-time'}
• Work Location: ${location || 'As assigned'}
• Annual Compensation (CTC): ${salaryOffered || '[Salary / Compensation]'}
• Expected Joining Date: ${formattedStart}

Additional Terms & Conditions:
1. Compensation & Benefits: Your compensation package of ${salaryOffered || '[Salary / Compensation]'} will be paid in accordance with company payroll policies and applicable statutory deductions.
2. Confidentiality & Policies: During your employment, you agree to abide by ${companyName || 'the Company'}'s code of conduct, confidentiality, and intellectual property policies.
3. Contingency: This offer is contingent upon successful verification of your credentials and submission of required onboarding documents on or before your joining date.

Please confirm your acceptance of this offer by responding through the Candidate Portal.

We look forward to building great things together!

Sincerely,
Human Resources Team
${companyName || '[Company Name]'}`;
}

export const OfferLettersPanel: React.FC<OfferLettersPanelProps> = ({
  applications,
  jobs,
  offers,
  canSendOffers,
  initialApplicationId,
  initialPositionTitle,
  defaultCompanyName,
  onRefresh,
  onNotify,
}) => {
  const selectedCandidates = useMemo(
    () => applications.filter((a) => a.stage === 'SELECTED'),
    [applications]
  );

  const [offerAppId, setOfferAppId] = useState(
    initialApplicationId || selectedCandidates[0]?.id || ''
  );

  const activeApp = useMemo(
    () => selectedCandidates.find((a) => a.id === offerAppId) || selectedCandidates[0] || null,
    [selectedCandidates, offerAppId]
  );

  const linkedJob = useMemo(
    () => (activeApp ? jobs.find((j) => j.id === activeApp.jobId) || null : null),
    [jobs, activeApp]
  );

  const [companyName, setCompanyName] = useState(
    activeApp?.companyName || defaultCompanyName || 'Nexora Organization'
  );
  const [positionTitle, setPositionTitle] = useState(
    initialPositionTitle || activeApp?.jobTitle || ''
  );
  const [salaryOffered, setSalaryOffered] = useState(linkedJob?.salaryRange || '');
  const [startDate, setStartDate] = useState('');
  const [workLocation, setWorkLocation] = useState(linkedJob?.location || 'Remote');
  const [employmentTypeLabel, setEmploymentTypeLabel] = useState(
    linkedJob ? formatEmploymentType(linkedJob.employmentType) : 'Full-time'
  );
  const [terms, setTerms] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);

  // Sync defaults when candidate selection changes
  useEffect(() => {
    if (!offerAppId && selectedCandidates.length > 0) {
      setOfferAppId(selectedCandidates[0].id);
    }
  }, [selectedCandidates, offerAppId]);

  useEffect(() => {
    if (!activeApp) return;
    const job = jobs.find((j) => j.id === activeApp.jobId);
    const nextCompany = activeApp.companyName || defaultCompanyName || 'Nexora Organization';
    const nextRole = initialPositionTitle && offerAppId === initialApplicationId
      ? initialPositionTitle
      : activeApp.jobTitle;
    const nextSalary = job?.salaryRange || salaryOffered || '';
    const nextLoc = job?.location || 'Remote';
    const nextType = job ? formatEmploymentType(job.employmentType) : 'Full-time';

    setCompanyName(nextCompany);
    setPositionTitle(nextRole);
    if (job?.salaryRange) setSalaryOffered(job.salaryRange);
    setWorkLocation(nextLoc);
    setEmploymentTypeLabel(nextType);
    setTerms(
      buildOfferTemplate({
        companyName: nextCompany,
        candidateName: activeApp.candidateName,
        positionTitle: nextRole,
        salaryOffered: nextSalary,
        startDate,
        location: nextLoc,
        employmentType: nextType,
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeApp?.id]);

  const handleRegenerateTemplate = () => {
    if (!activeApp) return;
    setTerms(
      buildOfferTemplate({
        companyName,
        candidateName: activeApp.candidateName,
        positionTitle,
        salaryOffered,
        startDate,
        location: workLocation,
        employmentType: employmentTypeLabel,
      })
    );
    onNotify('success', 'Offer letter template refreshed with current fields');
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    setSubmitting(true);
    try {
      await platformApi.sendOffer({
        applicationId: activeApp.id,
        positionTitle: positionTitle.trim(),
        salaryOffered: salaryOffered.trim(),
        startDate,
        terms: terms.trim() || undefined,
      });
      onNotify('success', `Offer letter sent to ${activeApp.candidateName}`);
      setPositionTitle('');
      setSalaryOffered('');
      setStartDate('');
      setTerms('');
      await onRefresh();
    } catch {
      onNotify('error', 'Failed to send offer letter');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {canSendOffers && (
        <form
          onSubmit={handleSendOffer}
          className="bg-white p-6 rounded-xl border border-slate-200 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Award className="h-4 w-4 text-brand-600" /> Generate & Send Offer Letter
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize company, role, salary, and full offer letter template before sending to the candidate.
              </p>
            </div>
            {activeApp && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRegenerateTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync Fields to Letter
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-xs font-semibold text-brand-700"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {previewMode ? 'Edit Letter' : 'Preview Letter'}
                </button>
              </div>
            )}
          </div>

          {selectedCandidates.length === 0 ? (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 p-3.5 rounded-lg">
              No candidates are currently in <strong>SELECTED</strong> stage. Advance candidates through Screening and Interview in the ATS first.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Candidate *
                  </label>
                  <select
                    value={offerAppId}
                    onChange={(e) => setOfferAppId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {selectedCandidates.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.candidateName} — {a.jobTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" /> Company Name *
                  </label>
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Company Name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5 text-slate-400" /> Job Role / Position Title *
                  </label>
                  <input
                    required
                    value={positionTitle}
                    onChange={(e) => setPositionTitle(e.target.value)}
                    placeholder="Position Title"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <DollarSign className="h-3.5 w-3.5 text-slate-400" /> Salary / Compensation Offered *
                  </label>
                  <input
                    required
                    value={salaryOffered}
                    onChange={(e) => setSalaryOffered(e.target.value)}
                    placeholder="e.g. $145,000/yr or 18 LPA"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" /> Joining / Start Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" /> Location
                    </label>
                    <input
                      value={workLocation}
                      onChange={(e) => setWorkLocation(e.target.value)}
                      placeholder="Location"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Type
                    </label>
                    <input
                      value={employmentTypeLabel}
                      onChange={(e) => setEmploymentTypeLabel(e.target.value)}
                      placeholder="Full-time"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Editable Offer Letter Template / Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {previewMode ? 'Offer Letter Preview' : 'Editable Offer Letter Content'}
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Click &ldquo;Sync Fields to Letter&rdquo; anytime to update placeholders from the fields above
                  </span>
                </div>

                {previewMode ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-800 whitespace-pre-line font-serif leading-relaxed shadow-inner">
                    {terms}
                  </div>
                ) : (
                  <textarea
                    required
                    rows={14}
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  />
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-5 py-2.5 shadow-sm disabled:opacity-50 transition"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Sending Offer...' : 'Send Offer Letter'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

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
            return (
              <div key={o.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {o.candidateName} — {o.positionTitle}
                    </div>
                    <div className="text-xs text-slate-500">
                      {o.companyName} · Salary: {o.salaryOffered} · Start: {o.startDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {o.terms && (
                      <button
                        type="button"
                        onClick={() => setExpandedOfferId(isExpanded ? null : o.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {isExpanded ? 'Hide Letter' : 'View Letter'}
                      </button>
                    )}
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                      {o.status}
                    </span>
                  </div>
                </div>
                {isExpanded && o.terms && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {o.terms}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
