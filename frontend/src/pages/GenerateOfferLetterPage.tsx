import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Calendar,
  IndianRupee,
  Eye,
  MapPin,
  Pencil,
  RefreshCw,
  Send,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import { buildHrNavItems } from '../utils/hrNavigation';
import { formatDisplayDate, formatEmploymentType } from '../utils/jobFormatting';
import type { CompanyModule, JobApplication, JobOpening } from '../types/platform';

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
  const formattedStart = startDate ? formatDisplayDate(startDate) : '[Joining Date]';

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
3. Contingency: This offer is contingent upon successful verification of your credentials and submission of required onboarding documents on or before ${formattedStart}.

Please confirm your acceptance of this offer by responding through the Candidate Portal.

We look forward to building great things together!

Sincerely,
Human Resources Team
${companyName || '[Company Name]'}`;
}

export const GenerateOfferLetterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const initialAppId = searchParams.get('applicationId') || '';

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [offerAppId, setOfferAppId] = useState(initialAppId);
  const [companyName, setCompanyName] = useState('Nexora Organization');
  const [positionTitle, setPositionTitle] = useState('');
  const [salaryOffered, setSalaryOffered] = useState('');
  const [startDate, setStartDate] = useState('');
  const [workLocation, setWorkLocation] = useState('Remote');
  const [employmentTypeLabel, setEmploymentTypeLabel] = useState('Full-time');
  const [terms, setTerms] = useState('');
  const [termsManuallyEdited, setTermsManuallyEdited] = useState(false);

  const [step, setStep] = useState<'EDIT' | 'PREVIEW'>('EDIT');
  const [submitting, setSubmitting] = useState(false);

  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const hasPerm = useCallback((code: string) => perms.has(code), [perms]);

  const enabledModules = useMemo(() => {
    const map = new Map<string, CompanyModule>();
    companyModules.filter((m) => m.enabled).forEach((m) => map.set(m.moduleCode, m));
    return map;
  }, [companyModules]);

  const navItems: NavItem[] = useMemo(
    () => buildHrNavItems(enabledModules, hasPerm),
    [enabledModules, hasPerm]
  );

  const selectedCandidates = useMemo(
    () => applications.filter((a) => a.stage === 'SELECTED'),
    [applications]
  );

  const activeApp = useMemo(
    () => selectedCandidates.find((a) => a.id === offerAppId) || selectedCandidates[0] || null,
    [selectedCandidates, offerAppId]
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [mods, apps, jobList] = await Promise.all([
          platformApi.listOwnCompanyModules(),
          platformApi.listCompanyApplications(),
          platformApi.listCompanyJobs(),
        ]);
        setCompanyModules(mods);
        setApplications(apps);
        setJobs(jobList);
        const selected = apps.filter((a) => a.stage === 'SELECTED');
        if (initialAppId && selected.some((a) => a.id === initialAppId)) {
          setOfferAppId(initialAppId);
        } else if (selected.length > 0) {
          setOfferAppId(selected[0].id);
        }
      } catch {
        setToast({ type: 'error', text: 'Failed to load candidates and job details' });
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [initialAppId]);

  // Populate defaults when selected candidate changes
  useEffect(() => {
    if (!activeApp) return;
    const job = jobs.find((j) => j.id === activeApp.jobId);
    setCompanyName(activeApp.companyName || 'Nexora Organization');
    setPositionTitle(activeApp.jobTitle || '');
    setSalaryOffered(job?.salaryRange || '');
    setWorkLocation(job?.location || 'Remote');
    setEmploymentTypeLabel(job ? formatEmploymentType(job.employmentType) : 'Full-time');
    setTermsManuallyEdited(false);
  }, [activeApp, jobs]);

  // Live-sync form fields (including Joining Date!) directly into offer letter unless manually overridden
  useEffect(() => {
    if (!activeApp || termsManuallyEdited) return;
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
  }, [
    activeApp,
    companyName,
    positionTitle,
    salaryOffered,
    startDate,
    workLocation,
    employmentTypeLabel,
    termsManuallyEdited,
  ]);

  const handleResyncTemplate = () => {
    if (!activeApp) return;
    setTermsManuallyEdited(false);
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
    setToast({ type: 'success', text: 'Offer letter synced with current fields' });
  };

  const handleGoToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    if (!positionTitle.trim() || !salaryOffered.trim() || !startDate || !terms.trim()) {
      setToast({ type: 'error', text: 'Please fill in all required offer fields and letter content.' });
      return;
    }
    setStep('PREVIEW');
  };

  const handleConfirmSend = async () => {
    if (!activeApp) return;
    setSubmitting(true);
    try {
      await platformApi.sendOffer({
        applicationId: activeApp.id,
        positionTitle: positionTitle.trim(),
        salaryOffered: salaryOffered.trim(),
        startDate,
        terms: terms.trim(),
      });
      navigate('/dashboard/hr?tab=hiring.offers', { replace: true });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setToast({ type: 'error', text: msg || 'Failed to send offer letter' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleNavChange = (tabId: string) => {
    if (tabId === 'dashboard') {
      navigate('/dashboard/hr');
    } else {
      navigate(`/dashboard/hr?tab=${encodeURIComponent(tabId)}`);
    }
  };

  return (
    <AppShell
      title="Generate Offer Letter"
      subtitle={`Role: ${user?.roles.join(', ') || 'Member'} · Hiring & Recruitment`}
      navItems={navItems}
      activeTab="hiring.offers"
      onTabChange={handleNavChange}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard/hr?tab=hiring.offers')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Offer Letters
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={`px-3 py-1 rounded-full ${
                step === 'EDIT'
                  ? 'bg-brand-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              1. Compose Offer
            </span>
            <span className="text-slate-300">→</span>
            <span
              className={`px-3 py-1 rounded-full ${
                step === 'PREVIEW'
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              2. Final Preview & Send
            </span>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-sm text-slate-500">
            Loading selected candidates...
          </div>
        ) : selectedCandidates.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-3">
            <div className="text-sm font-semibold text-slate-900">
              No candidates currently in SELECTED stage
            </div>
            <p className="text-xs text-slate-500">
              Only candidates who have completed all selection stages and reached the{' '}
              <strong>SELECTED</strong> stage can receive an offer letter.
            </p>
            <button
              type="button"
              onClick={() => navigate('/dashboard/hr?tab=hiring.applications')}
              className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
            >
              Go to ATS Applications
            </button>
          </div>
        ) : step === 'EDIT' ? (
          <form
            onSubmit={handleGoToPreview}
            className="bg-white p-6 rounded-xl border border-slate-200 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Award className="h-4 w-4 text-brand-600" /> Prepare Offer Letter
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Joining date, compensation, and role details automatically reflect in the offer letter below.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResyncTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset / Sync Fields to Letter
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Candidate *
                </label>
                <select
                  value={activeApp?.id || ''}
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <IndianRupee className="h-3.5 w-3.5 text-slate-400" /> Salary / Compensation Offered (INR) *
                </label>
                <input
                  required
                  value={salaryOffered}
                  onChange={(e) => setSalaryOffered(e.target.value)}
                  placeholder="e.g. ₹12,00,000 / year or ₹85,000 / month"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <input
                    value={employmentTypeLabel}
                    onChange={(e) => setEmploymentTypeLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Offer Letter Content
                </label>
                <span className="text-[11px] text-slate-400">
                  {termsManuallyEdited
                    ? 'Custom edits active (click Reset / Sync above to re-apply template)'
                    : 'Auto-synced with fields above (including Joining Date)'}
                </span>
              </div>
              <textarea
                required
                rows={15}
                value={terms}
                onChange={(e) => {
                  setTermsManuallyEdited(true);
                  setTerms(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => navigate('/dashboard/hr?tab=hiring.offers')}
                className="px-4 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-5 py-2.5 shadow-sm transition"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview Offer Letter →
              </button>
            </div>
          </form>
        ) : (
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Eye className="h-4 w-4 text-brand-600" /> Final Offer Letter Preview
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Review the final offer letter carefully. You can go back to edit or confirm & send to the candidate.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                Ready to Send
              </span>
            </div>

            {activeApp && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="text-slate-400 font-semibold uppercase">Candidate</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{activeApp.candidateName}</div>
                  <div className="text-slate-500">{activeApp.candidateEmail}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold uppercase">Position</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{positionTitle}</div>
                  <div className="text-slate-500">{companyName}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold uppercase">Compensation</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{salaryOffered}</div>
                </div>
                <div>
                  <div className="text-slate-400 font-semibold uppercase">Joining Date</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {formatDisplayDate(startDate)}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 text-sm text-slate-800 whitespace-pre-line font-serif leading-relaxed shadow-inner">
              {terms}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('EDIT')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Pencil className="h-3.5 w-3.5" />
                ← Back to Edit
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmSend()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-5 py-2.5 shadow-sm disabled:opacity-50 transition"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Sending Offer Letter...' : 'Confirm & Send Offer Letter'}
              </button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
};
