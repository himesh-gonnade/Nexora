import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  GraduationCap,
  Layers,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { platformApi } from '../api/platformApi';
import { orientationTrainingApi, type OrientationTrainingSessionItem } from '../api/orientationTrainingApi';
import { useAuth } from '../context/AuthContext';
import { buildHrNavItems } from '../utils/hrNavigation';

const HiringAtsPanel = lazy(() =>
  import('../components/HiringAtsPanel').then((m) => ({ default: m.HiringAtsPanel }))
);
const JobOpeningsList = lazy(() =>
  import('../components/JobOpeningsList').then((m) => ({ default: m.JobOpeningsList }))
);
const InterviewsPanel = lazy(() =>
  import('../components/InterviewsPanel').then((m) => ({ default: m.InterviewsPanel }))
);
const OfferLettersPanel = lazy(() =>
  import('../components/OfferLettersPanel').then((m) => ({ default: m.OfferLettersPanel }))
);
const AiCandidateMatchingPanel = lazy(() =>
  import('../components/AiCandidateMatchingPanel').then((m) => ({ default: m.AiCandidateMatchingPanel }))
);
const CandidatesSubmodulePanel = lazy(() =>
  import('../components/CandidatesSubmodulePanel').then((m) => ({ default: m.CandidatesSubmodulePanel }))
);
const EmployeeConversionPanel = lazy(() =>
  import('../components/EmployeeConversionPanel').then((m) => ({ default: m.EmployeeConversionPanel }))
);
const ManagerTeamPanel = lazy(() =>
  import('../components/ManagerTeamPanel').then((m) => ({ default: m.ManagerTeamPanel }))
);
const CandidateOnboardingPanel = lazy(() =>
  import('../components/onboarding/CandidateOnboardingPanel').then((m) => ({ default: m.CandidateOnboardingPanel }))
);
const OnboardingModuleWorkspace = lazy(() =>
  import('../components/onboarding/OnboardingModuleWorkspace').then((m) => ({ default: m.OnboardingModuleWorkspace }))
);
const OffboardingModuleWorkspace = lazy(() =>
  import('../components/offboarding/OffboardingModuleWorkspace').then((m) => ({ default: m.OffboardingModuleWorkspace }))
);
const WorkforceProjectsPanel = lazy(() =>
  import('../components/workforce/WorkforceProjectsPanel').then((m) => ({ default: m.WorkforceProjectsPanel }))
);
const WorkforceReportsPanel = lazy(() =>
  import('../components/workforce/WorkforceReportsPanel').then((m) => ({ default: m.WorkforceReportsPanel }))
);
const WorkforceAttendancePanel = lazy(() =>
  import('../components/workforce/WorkforceAttendancePanel').then((m) => ({ default: m.WorkforceAttendancePanel }))
);
const WorkforcePayrollPanel = lazy(() =>
  import('../components/workforce/WorkforcePayrollPanel').then((m) => ({ default: m.WorkforcePayrollPanel }))
);
const AssetManagementPanel = lazy(() =>
  import('../components/assets/AssetManagementPanel').then((m) => ({ default: m.AssetManagementPanel }))
);
const WorkforceSelfServicePanel = lazy(() =>
  import('../components/workforce/WorkforceSelfServicePanel').then((m) => ({ default: m.WorkforceSelfServicePanel }))
);
const EmployeeProfilePanel = lazy(() =>
  import('../components/employee/EmployeeProfilePanel').then((m) => ({ default: m.EmployeeProfilePanel }))
);
const EmployeeAllocatedAssetsPanel = lazy(() =>
  import('../components/employee/EmployeeAllocatedAssetsPanel').then((m) => ({ default: m.EmployeeAllocatedAssetsPanel }))
);
const EmployeeOrientationTrainingPanel = lazy(() =>
  import('../components/employee/EmployeeOrientationTrainingPanel').then((m) => ({ default: m.EmployeeOrientationTrainingPanel }))
);
const HrOrientationTrainingPanel = lazy(() =>
  import('../components/hr/HrOrientationTrainingPanel').then((m) => ({ default: m.HrOrientationTrainingPanel }))
);

const PanelFallback: React.FC = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
    Loading module...
  </div>
);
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
  const navigate = useNavigate();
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
  const [mySessions, setMySessions] = useState<OrientationTrainingSessionItem[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
  }, []);

  const setActiveTab = useCallback(
    (tab: string) => {
      if (tab === 'workforce.leaves') {
        navigate('/dashboard/hr/workforce/leaves');
        return;
      }
      if (tab === 'dashboard') {
        setSearchParams({}, { replace: true });
      } else {
        setSearchParams({ tab }, { replace: true });
      }
    },
    [navigate, setSearchParams]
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
      try {
        sessionStorage.setItem('nexora_hr_modules', JSON.stringify(mods));
      } catch {
        // ignore
      }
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

      if (hasPerm('onboarding.self.view') || hasPerm('workforce.self.access')) {
        orientationTrainingApi.listMySessions().then(setMySessions).catch(() => setMySessions([]));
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

  const navItems: NavItem[] = useMemo(
    () => buildHrNavItems(enabledModules, hasPerm),
    [enabledModules, hasPerm]
  );

  const refreshModules = useCallback(() => {
    void platformApi
      .listOwnCompanyModules()
      .then((mods) => {
        setCompanyModules(mods);
        try {
          sessionStorage.setItem('nexora_hr_modules', JSON.stringify(mods));
        } catch {
          // ignore
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onFocus = () => refreshModules();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshModules();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshModules]);

  const isTabModuleDisabled = useMemo(() => {
    if (companyModules.length === 0 || activeTab === 'dashboard') return false;
    if (activeTab.startsWith('hiring.')) return !enabledModules.has('HIRING');
    if (activeTab === 'onboarding.conversion') {
      return !enabledModules.has('ONBOARDING') && !enabledModules.has('HIRING');
    }
    if (activeTab.startsWith('onboarding.') || activeTab === 'manager.team') {
      return !enabledModules.has('ONBOARDING');
    }
    if (activeTab.startsWith('offboarding.')) return !enabledModules.has('OFFBOARDING');
    if (activeTab.startsWith('workforce.')) return !enabledModules.has('WORKFORCE');
    if (activeTab.startsWith('assets.')) return !enabledModules.has('ASSET_MANAGEMENT');
    if (activeTab.startsWith('finance.')) return !enabledModules.has('FINANCE');
    if (activeTab.startsWith('hardware.')) return !enabledModules.has('HARDWARE');
    return false;
  }, [activeTab, companyModules.length, enabledModules]);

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
      {isTabModuleDisabled && (
        <div className="bg-white p-6 rounded-xl border border-amber-200 bg-amber-50/40 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Module Disabled</h2>
          <p className="text-sm text-slate-600">
            This module is currently disabled for your organization. Contact your administrator to enable access.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
          >
            Back to Dashboard
          </button>
        </div>
      )}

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

          {mySessions.filter((s) => s.status === 'UPCOMING').length > 0 && (
            <div className="bg-white p-5 rounded-xl border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-indigo-600" />
                  Upcoming Orientation &amp; Training Sessions ({mySessions.filter((s) => s.status === 'UPCOMING').length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('onboarding.my')}
                  className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  Open My Onboarding <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mySessions
                  .filter((s) => s.status === 'UPCOMING')
                  .slice(0, 4)
                  .map((s) => {
                    const rawLink = s.meetingLink?.trim() || '';
                    const href = rawLink ? (/^https?:\/\//i.test(rawLink) ? rawLink : `https://${rawLink}`) : '';
                    return (
                      <div key={s.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs flex items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{s.title}</div>
                          <div className="text-slate-600 flex items-center gap-2">
                            <Calendar className="h-3 w-3 text-indigo-500 shrink-0" />
                            <span>{s.sessionDate} · {s.startTime.slice(0, 5)}–{s.endTime.slice(0, 5)}</span>
                          </div>
                          <div className="text-slate-500 truncate">Trainer: {s.trainerName}</div>
                        </div>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 text-white font-semibold shrink-0 hover:bg-indigo-700"
                          >
                            Join <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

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
      {!isTabModuleDisabled && activeTab === 'hiring.jobs' && (
        <JobOpeningsList
          jobs={jobs}
          loading={jobsLoading}
          error={jobsError}
          canCreate={hasPerm('hiring.jobs.create')}
          canDelete={hasPerm('hiring.jobs.delete')}
          onRetry={loadData}
          onNotify={notify}
        />
      )}

      {/* 2. Hiring & Recruitment -> Centralized Candidates */}
      {!isTabModuleDisabled && activeTab === 'hiring.candidates' && (
        <Suspense fallback={<PanelFallback />}>
          <CandidatesSubmodulePanel
            jobs={jobs}
            hasPerm={hasPerm}
            onRefreshHiring={loadData}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* 2. Hiring & Recruitment -> Application Tracking System (ATS) */}
      {!isTabModuleDisabled && (activeTab === 'hiring.applications' || activeTab === 'hiring.ats') && (
        <Suspense fallback={<PanelFallback />}>
          <HiringAtsPanel
            jobs={jobs}
            applications={applications}
            canManageApplications={hasPerm('hiring.applications.manage')}
            canManageInterviews={hasPerm('hiring.interviews.manage')}
            canSendOffers={hasPerm('hiring.offers.send')}
            onRefresh={loadData}
            onNotify={notify}
            onNavigateToOffer={(appId, jobTitle) => {
              setOfferAppId(appId);
              setOfferTitle(jobTitle);
              setActiveTab('hiring.offers');
            }}
          />
        </Suspense>
      )}

      {/* 2. Hiring & Recruitment -> Interviews */}
      {!isTabModuleDisabled && activeTab === 'hiring.interviews' && (
        <Suspense fallback={<PanelFallback />}>
          <InterviewsPanel
            interviews={interviews}
            applications={applications}
            canManageInterviews={hasPerm('hiring.interviews.manage')}
            onRefresh={loadData}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* 2. Hiring & Recruitment -> Offer Letters */}
      {!isTabModuleDisabled && activeTab === 'hiring.offers' && (
        <Suspense fallback={<PanelFallback />}>
          <OfferLettersPanel
            applications={applications}
            jobs={jobs}
            offers={offers}
            canSendOffers={hasPerm('hiring.offers.send')}
            initialApplicationId={offerAppId}
            initialPositionTitle={offerTitle}
            onRefresh={loadData}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Onboarding -> Employee Conversion */}
      {!isTabModuleDisabled && (activeTab === 'onboarding.conversion' || activeTab === 'hiring.conversion') && (
        <Suspense fallback={<PanelFallback />}>
          <EmployeeConversionPanel
            hasPerm={hasPerm}
            onRefreshHiring={loadData}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* 2. Hiring & Recruitment -> AI Candidate Matching */}
      {!isTabModuleDisabled && activeTab === 'hiring.matching' && (
        <Suspense fallback={<PanelFallback />}>
          <AiCandidateMatchingPanel
            hasPerm={hasPerm}
            onRefreshHiring={loadData}
            onNavigateTab={setActiveTab}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Employee Self-Service: Profile, Allocated Assets, Orientation & Training */}
      {activeTab === 'employee.profile' && (
        <Suspense fallback={<PanelFallback />}>
          <EmployeeProfilePanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}
      {activeTab === 'employee.assets' && (
        <Suspense fallback={<PanelFallback />}>
          <EmployeeAllocatedAssetsPanel onNotify={notify} />
        </Suspense>
      )}
      {activeTab === 'employee.orientation' && (
        <Suspense fallback={<PanelFallback />}>
          <EmployeeOrientationTrainingPanel onNotify={notify} />
        </Suspense>
      )}
      {activeTab === 'hr.orientation' && (
        <Suspense fallback={<PanelFallback />}>
          <HrOrientationTrainingPanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}

      {/* 2. Employee Self-Service Onboarding */}
      {!isTabModuleDisabled && activeTab === 'onboarding.my' && (
        <Suspense fallback={<PanelFallback />}>
          <CandidateOnboardingPanel onNotify={notify} onNavigateTab={setActiveTab} />
        </Suspense>
      )}

      {/* 2. Employee Onboarding (10 submodules) */}
      {!isTabModuleDisabled && activeTab.startsWith('onboarding.') && activeTab !== 'onboarding.my' && activeTab !== 'onboarding.conversion' && (
        <Suspense fallback={<PanelFallback />}>
          <OnboardingModuleWorkspace
            activeTab={activeTab}
            onboards={onboardings}
            hasPerm={hasPerm}
            onRefresh={loadData}
            onNavigateTab={setActiveTab}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Employee Off-Boarding Module */}
      {!isTabModuleDisabled && activeTab.startsWith('offboarding.') && (
        <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading off-boarding...</div>}>
          <OffboardingModuleWorkspace
            activeTab={activeTab}
            hasPerm={hasPerm}
            onNotify={notify}
            onNavigateTab={setActiveTab}
          />
        </Suspense>
      )}

      {/* Workforce Management Module */}
      {!isTabModuleDisabled && activeTab === 'workforce.me' && (
        <Suspense fallback={<PanelFallback />}>
          <WorkforceSelfServicePanel onNotify={notify} />
        </Suspense>
      )}
      {!isTabModuleDisabled && activeTab === 'workforce.projects' && (
        <Suspense fallback={<PanelFallback />}>
          <WorkforceProjectsPanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}
      {!isTabModuleDisabled && activeTab === 'workforce.reports' && (
        <Suspense fallback={<PanelFallback />}>
          <WorkforceReportsPanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}
      {!isTabModuleDisabled && activeTab === 'workforce.attendance' && (
        <Suspense fallback={<PanelFallback />}>
          <WorkforceAttendancePanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}
      {!isTabModuleDisabled && activeTab === 'workforce.payroll' && (
        <Suspense fallback={<PanelFallback />}>
          <WorkforcePayrollPanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}
      {!isTabModuleDisabled && activeTab === 'assets.workspace' && (
        <Suspense fallback={<PanelFallback />}>
          <AssetManagementPanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}

      {/* 2. Reporting Manager Team & Approvals */}
      {!isTabModuleDisabled && activeTab === 'manager.team' && (
        <Suspense fallback={<PanelFallback />}>
          <ManagerTeamPanel hasPerm={hasPerm} onNotify={notify} />
        </Suspense>
      )}

      {/* 2. Finance Management */}
      {!isTabModuleDisabled && activeTab === 'finance.records' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-2">
          <h2 className="text-base font-semibold text-slate-900">Finance Management</h2>
          <p className="text-sm text-slate-500">
            Finance module is enabled for your organization and accessible to your role. Financial records, budgets, and expense workflows appear here.
          </p>
        </div>
      )}

      {/* 2. Hardware & Asset Management */}
      {!isTabModuleDisabled && activeTab === 'hardware.assets' && (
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
