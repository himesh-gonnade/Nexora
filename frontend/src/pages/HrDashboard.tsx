import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Layers,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { HiringAtsPanel } from '../components/HiringAtsPanel';
import { JobOpeningsList } from '../components/JobOpeningsList';
import { InterviewsPanel } from '../components/InterviewsPanel';
import { OfferLettersPanel } from '../components/OfferLettersPanel';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import { buildHrNavItems } from '../utils/hrNavigation';
import type {
  CompanyModule,
  Interview,
  JobApplication,
  JobOpening,
  OfferLetter,
  OnboardingRecord,
} from '../types/platform';

export const HrDashboard: React.FC = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'dashboard';
  const [activeTab, setActiveTabState] = useState(initialTab);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [offers, setOffers] = useState<OfferLetter[]>([]);
  const [onboardings, setOnboardings] = useState<OnboardingRecord[]>([]);

  const setActiveTab = useCallback(
    (tab: string) => {
      setActiveTabState(tab);
      if (tab === 'dashboard') {
        setSearchParams({}, { replace: true });
      } else {
        setSearchParams({ tab }, { replace: true });
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && paramTab !== activeTab) {
      setActiveTabState(paramTab);
    }
  }, [searchParams, activeTab]);

  // Send Offer preselection from ATS
  const [offerAppId, setOfferAppId] = useState(searchParams.get('offerAppId') || '');
  const [offerTitle, setOfferTitle] = useState(searchParams.get('offerTitle') || '');

  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const hasPerm = useCallback((code: string) => perms.has(code), [perms]);

  const enabledModules = useMemo(() => {
    const map = new Map<string, CompanyModule>();
    companyModules.filter((m) => m.enabled).forEach((m) => map.set(m.moduleCode, m));
    return map;
  }, [companyModules]);

  const loadData = useCallback(async () => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const mods = await platformApi.listOwnCompanyModules();
      setCompanyModules(mods);
      const enabledSet = new Set(mods.filter((m) => m.enabled).map((m) => m.moduleCode));

      if (enabledSet.has('HIRING')) {
        const [j, a, i, o] = await Promise.all([
          hasPerm('hiring.jobs.view') ? platformApi.listCompanyJobs() : Promise.resolve([]),
          hasPerm('hiring.applications.view') ? platformApi.listCompanyApplications() : Promise.resolve([]),
          hasPerm('hiring.interviews.manage') ? platformApi.listCompanyInterviews() : Promise.resolve([]),
          hasPerm('hiring.offers.send') || hasPerm('hiring.applications.view')
            ? platformApi.listCompanyOffers()
            : Promise.resolve([]),
        ]);
        setJobs(j);
        setApplications(a);
        setInterviews(i);
        setOffers(o);
        const selectedApps = a.filter((app) => app.stage === 'SELECTED');
        if (selectedApps.length > 0 && !offerAppId) {
          setOfferAppId(selectedApps[0].id);
        }
      }

      if (enabledSet.has('ONBOARDING') && hasPerm('onboarding.tasks.view')) {
        setOnboardings(await platformApi.listOnboardings());
      } else {
        setOnboardings([]);
      }
    } catch {
      setJobsError('Failed to load workspace job openings. Please try again.');
      setToast({ type: 'error', text: 'Failed to load workspace data' });
    } finally {
      setJobsLoading(false);
    }
  }, [hasPerm, offerAppId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Build structured navigation: 1) Dashboard, 2) Modules -> Features
  const navItems: NavItem[] = useMemo(
    () => buildHrNavItems(enabledModules, hasPerm),
    [enabledModules, hasPerm]
  );

  const accessibleModules = navItems.filter((item) => item.children && item.children.length > 0);

  return (
    <AppShell
      title="Employee Workspace"
      subtitle={`Role: ${user?.roles.join(', ') || 'Member'} · Access your dashboard and assigned modules`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {/* 1. Personalized Dashboard */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-medium">Assigned Role(s)</div>
              <div className="mt-2 text-base font-bold text-slate-900">
                {user?.roles.join(', ') || 'Employee'}
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-medium">Accessible Modules</div>
              <div className="mt-2 text-2xl font-bold text-brand-600">{accessibleModules.length}</div>
            </div>
            {enabledModules.has('HIRING') && hasPerm('hiring.jobs.view') && (
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500 uppercase font-medium">Published Jobs</div>
                <div className="mt-2 text-2xl font-bold text-slate-900">
                  {jobs.filter((j) => j.status === 'PUBLISHED').length}
                </div>
              </div>
            )}
            {enabledModules.has('HIRING') && hasPerm('hiring.applications.view') && (
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500 uppercase font-medium">Active Applications</div>
                <div className="mt-2 text-2xl font-bold text-emerald-600">{applications.length}</div>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-600" /> Your Assigned Modules
            </h2>
            {accessibleModules.length === 0 ? (
              <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
                No module permissions are currently assigned to your role. Contact your Company Admin to grant access.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {accessibleModules.map((mod) => (
                  <div key={mod.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5 font-semibold text-slate-900">
                        <span className="p-2 rounded-lg bg-brand-50 text-brand-600">{mod.icon}</span>
                        <span>{mod.label}</span>
                      </div>
                      <span className="text-xs text-slate-500">{mod.children?.length} features</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {mod.children?.map((feat) => (
                        <button
                          key={feat.id}
                          onClick={() => setActiveTab(feat.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-brand-50 text-xs font-medium text-slate-700 hover:text-brand-700 border border-slate-200 transition"
                        >
                          <span>{feat.label}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Hiring & Recruitment -> Job Openings */}
      {activeTab === 'hiring.jobs' && (
        <JobOpeningsList
          jobs={jobs}
          loading={jobsLoading}
          error={jobsError}
          canCreate={hasPerm('hiring.jobs.create')}
          onRetry={loadData}
        />
      )}

      {/* 2. Hiring & Recruitment -> Application Tracking System (ATS) */}
      {activeTab === 'hiring.applications' && (
        <HiringAtsPanel
          jobs={jobs}
          applications={applications}
          canManageApplications={hasPerm('hiring.applications.manage')}
          canManageInterviews={hasPerm('hiring.interviews.manage')}
          canSendOffers={hasPerm('hiring.offers.send')}
          onRefresh={loadData}
          onNotify={(type, text) => setToast({ type, text })}
          onNavigateToOffer={(appId, jobTitle) => {
            setOfferAppId(appId);
            setOfferTitle(jobTitle);
            setActiveTab('hiring.offers');
          }}
        />
      )}

      {/* 2. Hiring & Recruitment -> Interviews */}
      {activeTab === 'hiring.interviews' && (
        <InterviewsPanel
          interviews={interviews}
          applications={applications}
          canManageInterviews={hasPerm('hiring.interviews.manage')}
          onRefresh={loadData}
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* 2. Hiring & Recruitment -> Offer Letters */}
      {activeTab === 'hiring.offers' && (
        <OfferLettersPanel
          applications={applications}
          jobs={jobs}
          offers={offers}
          canSendOffers={hasPerm('hiring.offers.send')}
          initialApplicationId={offerAppId}
          initialPositionTitle={offerTitle}
          onRefresh={loadData}
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* 2. Employee Onboarding -> Checklists */}
      {activeTab === 'onboarding.tasks' && (
        <div className="space-y-4">
          {onboardings.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No active onboarding records yet.
            </div>
          ) : (
            onboardings.map((rec) => (
              <div key={rec.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {rec.candidateName} — {rec.positionTitle}
                    </div>
                    <div className="text-xs text-slate-500">Start Date: {rec.startDate}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 text-xs font-semibold">
                    {rec.status}
                  </span>
                </div>
                <div className="space-y-2">
                  {rec.tasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-sm border-t border-slate-100 pt-2">
                      <span>{t.title}</span>
                      <button
                        disabled={!hasPerm('onboarding.tasks.manage')}
                        onClick={() =>
                          void platformApi
                            .updateOnboardingTaskStatus(t.id, t.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED')
                            .then(loadData)
                        }
                        className={`px-2.5 py-1 rounded text-xs font-medium ${
                          t.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {t.status}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. Finance Management */}
      {activeTab === 'finance.records' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">Finance Management</h2>
          <p className="text-sm text-slate-500">
            Finance module is enabled for your organization and accessible to your role. Financial records, budgets, and expense workflows appear here.
          </p>
        </div>
      )}

      {/* 2. Hardware & Asset Management */}
      {activeTab === 'hardware.assets' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">Hardware & Asset Management</h2>
          <p className="text-sm text-slate-500">
            Hardware & Asset Management module is enabled for your organization and accessible to your role. IT asset inventory and device assignments appear here.
          </p>
        </div>
      )}
    </AppShell>
  );
};
