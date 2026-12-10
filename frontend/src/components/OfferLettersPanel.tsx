import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, FileText, Plus } from 'lucide-react';
import type { JobApplication, JobOpening, OfferLetter } from '../types/platform';
import { formatDisplayDate } from '../utils/jobFormatting';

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

export const OfferLettersPanel: React.FC<OfferLettersPanelProps> = ({
  applications,
  offers,
  canSendOffers,
  initialApplicationId,
}) => {
  const navigate = useNavigate();
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);

  const selectedCount = useMemo(
    () => applications.filter((a) => a.stage === 'SELECTED').length,
    [applications]
  );

  const handleGenerateClick = () => {
    const query = initialApplicationId
      ? `?applicationId=${encodeURIComponent(initialApplicationId)}`
      : '';
    navigate(`/dashboard/hr/offers/new${query}`);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar with Generate Offer Letter Button */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-brand-600" /> Offer Letters
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {selectedCount > 0
              ? `${selectedCount} ${selectedCount === 1 ? 'candidate is' : 'candidates are'} in SELECTED stage and ready for an offer letter.`
              : 'Track issued offer letters and candidate responses.'}
          </p>
        </div>

        {canSendOffers && (
          <button
            type="button"
            onClick={handleGenerateClick}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-4 py-2.5 shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            Generate Offer Letter
          </button>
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
            return (
              <div key={o.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {o.candidateName} — {o.positionTitle}
                    </div>
                    <div className="text-xs text-slate-500">
                      {o.companyName} · Salary: {o.salaryOffered} · Joining Date:{' '}
                      {formatDisplayDate(o.startDate)}
                      {o.respondedAt ? ` · Responded: ${formatDisplayDate(o.respondedAt)}` : ''}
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
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        o.status === 'ACCEPTED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : isRejected
                            ? 'bg-red-50 text-red-700'
                            : 'bg-brand-50 text-brand-700'
                      }`}
                    >
                      {o.status}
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
