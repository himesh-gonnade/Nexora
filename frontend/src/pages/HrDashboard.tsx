import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { AiCandidateMatchingPanel } from '../components/AiCandidateMatchingPanel';
import { CandidatesSubmodulePanel } from '../components/CandidatesSubmodulePanel';
import { EmployeeConversionPanel } from '../components/EmployeeConversionPanel';
import { ManagerTeamPanel } from '../components/ManagerTeamPanel';
import { CandidateOnboardingPanel } from '../components/onboarding/CandidateOnboardingPanel';
import { OnboardingModuleWorkspace } from '../components/onboarding/OnboardingModuleWorkspace';
import { WorkforceProjectsPanel } from '../components/workforce/WorkforceProjectsPanel';
import { WorkforceReportsPanel } from '../components/workforce/WorkforceReportsPanel';
import { WorkforceAttendancePanel } from '../components/workforce/WorkforceAttendancePanel';
import { WorkforcePayrollPanel } from '../components/workforce/WorkforcePayrollPanel';
import { WorkforceSelfServicePanel } from '../components/workforce/WorkforceSelfServicePanel';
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
  const activeTab = searchParams.get('tab') || 'dashboard';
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
      if (tab === 'dashboard') {
        setSearchParams({}, { replace: true });
      } else {
        setSearchParams({ tab }, { replace: true });
      }
    },
    [setSearchParams]
  );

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

      if (
        enabledSet.has('ONBOARDING') &&
        (hasPerm('onboarding.tasks.view') ||
          hasPerm('onboarding.hires.view') ||
          hasPerm('onboarding.dashboard.view') ||
          hasPerm('onboarding.documents.view') ||
          hasPerm('onboarding.agreements.view') ||
          hasPerm('onboarding.it.view') ||
          hasPerm('onboarding.orientation.view'))
      ) {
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

  const didAutoRedirectRef = useRef(false);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Auto-redirect newly converted/activated employees with active onboarding to My Onboarding on initial landing
  useEffect(() => {
    if (didAutoRedirectRef.current) return;
    if (searchParams.get('tab')) return;
    if (!hasPerm('onboarding.self.view') || hasPerm('hiring.conversion.view')) return;
    didAutoRedirectRef.current = true;
    void platformApi.getMyOnboardings().then((list) => {
      const hasPending = list.some(
        (o) => o.record.status !== 'COMPLETED' && o.record.status !== 'CANCELLED'
      );
      if (hasPending) {
        setActiveTab('onboarding.my');
      }
    }).catch(() => {});
  }, [hasPerm, searchParams, setActiveTab]);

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
          canDelete={hasPerm('hiring.jobs.delete')}
          onRetry={loadData}
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* 2. Hiring & Recruitment -> Centralized Candidates */}
      {activeTab === 'hiring.candidates' && (
        <CandidatesSubmodulePanel
          jobs={jobs}
          hasPerm={hasPerm}
          onRefreshHiring={loadData}
          onNotify={(type, text) => setToast({ type, text })}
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

      {/* Onboarding -> Employee Conversion */}
      {(activeTab === 'onboarding.conversion' || activeTab === 'hiring.conversion') && (
        <EmployeeConversionPanel
          hasPerm={hasPerm}
          onRefreshHiring={loadData}
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* 2. Hiring & Recruitment -> AI Candidate Matching */}
      {activeTab === 'hiring.matching' && (
        <AiCandidateMatchingPanel
          hasPerm={hasPerm}
          onRefreshHiring={loadData}
          onNavigateTab={setActiveTab}
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* 2. Employee Self-Service Onboarding */}
      {activeTab === 'onboarding.my' && (
        <CandidateOnboardingPanel
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* 2. Employee Onboarding (10 submodules) */}
      {activeTab.startsWith('onboarding.') && activeTab !== 'onboarding.my' && activeTab !== 'onboarding.conversion' && (
        <OnboardingModuleWorkspace
          activeTab={activeTab}
          onboards={onboardings}
          hasPerm={hasPerm}
          onRefresh={loadData}
          onNavigateTab={setActiveTab}
          onNotify={(type, text) => setToast({ type, text })}
        />
      )}

      {/* Workforce Management Module */}
      {activeTab === 'workforce.me' && (
        <WorkforceSelfServicePanel onNotify={(type, text) => setToast({ type, text })} />
      )}
      {activeTab === 'workforce.projects' && (
        <WorkforceProjectsPanel hasPerm={hasPerm} onNotify={(type, text) => setToast({ type, text })} />
      )}
      {activeTab === 'workforce.reports' && (
        <WorkforceReportsPanel hasPerm={hasPerm} onNotify={(type, text) => setToast({ type, text })} />
      )}
      {activeTab === 'workforce.attendance' && (
        <WorkforceAttendancePanel hasPerm={hasPerm} onNotify={(type, text) => setToast({ type, text })} />
      )}
      {activeTab === 'workforce.payroll' && (
        <WorkforcePayrollPanel hasPerm={hasPerm} onNotify={(type, text) => setToast({ type, text })} />
      )}

      {/* 2. Reporting Manager Team & Approvals */}
      {activeTab === 'manager.team' && (
        <ManagerTeamPanel
          hasPerm={hasPerm}
          onNotify={(type, text) => setToast({ type, text })}
        />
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
