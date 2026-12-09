import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  Calendar,
  FileCheck,
  ClipboardList,
  Plus,
  DollarSign,
  Laptop,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { HiringAtsPanel } from '../components/HiringAtsPanel';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import type {
  CompanyModule,
  EmploymentType,
  Interview,
  JobApplication,
  JobOpening,
  OfferLetter,
  OnboardingRecord,
} from '../types/platform';

export const HrDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [offers, setOffers] = useState<OfferLetter[]>([]);
  const [onboardings, setOnboardings] = useState<OnboardingRecord[]>([]);

  // Create job form
  const [jobTitle, setJobTitle] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [jobLoc, setJobLoc] = useState('Remote');
  const [jobType, setJobType] = useState<EmploymentType>('FULL_TIME');
  const [jobSalary, setJobSalary] = useState('');

  // Send Offer form
  const [offerAppId, setOfferAppId] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerSalary, setOfferSalary] = useState('');
  const [offerStartDate, setOfferStartDate] = useState('');

  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const hasPerm = useCallback((code: string) => perms.has(code), [perms]);

  const enabledModules = useMemo(() => {
    const map = new Map<string, CompanyModule>();
    companyModules.filter((m) => m.enabled).forEach((m) => map.set(m.moduleCode, m));
    return map;
  }, [companyModules]);

  const loadData = useCallback(async () => {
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
      setToast({ type: 'error', text: 'Failed to load workspace data' });
    }
  }, [hasPerm, offerAppId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Build structured navigation: 1) Dashboard, 2) Modules -> Features
  const navItems: NavItem[] = useMemo(() => {
    const items: NavItem[] = [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: <LayoutDashboard className="h-4 w-4" />,
      },
    ];

    // Hiring & Recruitment Module
    if (enabledModules.has('HIRING')) {
      const hiringChildren = [];
      if (hasPerm('hiring.jobs.view') || hasPerm('hiring.jobs.create')) {
        hiringChildren.push({ id: 'hiring.jobs', label: 'Job Openings', icon: <Briefcase className="h-3.5 w-3.5" /> });
      }
      if (hasPerm('hiring.applications.view') || hasPerm('hiring.applications.manage')) {
        hiringChildren.push({ id: 'hiring.applications', label: 'Application Tracking (ATS)', icon: <Users className="h-3.5 w-3.5" /> });
      }
      if (hasPerm('hiring.interviews.manage')) {
        hiringChildren.push({ id: 'hiring.interviews', label: 'Interviews', icon: <Calendar className="h-3.5 w-3.5" /> });
      }
      if (hasPerm('hiring.offers.send') || hasPerm('hiring.applications.view')) {
        hiringChildren.push({ id: 'hiring.offers', label: 'Offer Letters', icon: <FileCheck className="h-3.5 w-3.5" /> });
      }
      if (hiringChildren.length > 0) {
        items.push({
          id: 'mod.hiring',
          label: 'Hiring & Recruitment',
          section: 'Assigned Modules',
          icon: <Briefcase className="h-4 w-4" />,
          children: hiringChildren,
        });
      }
    }

    // Employee Onboarding Module
    if (enabledModules.has('ONBOARDING') && (hasPerm('onboarding.tasks.view') || hasPerm('onboarding.tasks.manage'))) {
      items.push({
        id: 'mod.onboarding',
        label: 'Employee Onboarding',
        section: 'Assigned Modules',
        icon: <ClipboardList className="h-4 w-4" />,
        children: [
          { id: 'onboarding.tasks', label: 'Onboarding Checklists', icon: <ClipboardList className="h-3.5 w-3.5" /> },
        ],
      });
    }

    // Finance Management Module
    if (enabledModules.has('FINANCE') && (hasPerm('finance.records.view') || hasPerm('finance.records.manage'))) {
      items.push({
        id: 'mod.finance',
        label: 'Finance Management',
        section: 'Assigned Modules',
        icon: <DollarSign className="h-4 w-4" />,
        children: [
          { id: 'finance.records', label: 'Financial Records', icon: <DollarSign className="h-3.5 w-3.5" /> },
        ],
      });
    }

    // Hardware & Asset Management Module
    if (enabledModules.has('HARDWARE') && (hasPerm('hardware.assets.view') || hasPerm('hardware.assets.manage'))) {
      items.push({
        id: 'mod.hardware',
        label: 'Hardware & Assets',
        section: 'Assigned Modules',
        icon: <Laptop className="h-4 w-4" />,
        children: [
          { id: 'hardware.assets', label: 'Asset Inventory', icon: <Laptop className="h-3.5 w-3.5" /> },
        ],
      });
    }

    return items;
  }, [enabledModules, hasPerm]);

  const accessibleModules = navItems.filter((item) => item.children && item.children.length > 0);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createJob({
        title: jobTitle,
        description: jobDesc,
        location: jobLoc,
        employmentType: jobType,
        salaryRange: jobSalary,
      });
      setJobTitle('');
      setJobDesc('');
      setJobSalary('');
      setToast({ type: 'success', text: 'Job opening created as DRAFT' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to create job' });
    }
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerAppId) return;
    try {
      await platformApi.sendOffer({
        applicationId: offerAppId,
        positionTitle: offerTitle,
        salaryOffered: offerSalary,
        startDate: offerStartDate,
      });
      setOfferTitle('');
      setOfferSalary('');
      setToast({ type: 'success', text: 'Offer letter sent to candidate' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to send offer letter' });
    }
  };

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
        <div className="space-y-6">
          {hasPerm('hiring.jobs.create') && (
            <form onSubmit={handleCreateJob} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-brand-600" /> Create Job Opening
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Job Title"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={jobLoc}
                  onChange={(e) => setJobLoc(e.target.value)}
                  placeholder="Location"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as EmploymentType)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERNSHIP">Internship</option>
                </select>
                <input
                  value={jobSalary}
                  onChange={(e) => setJobSalary(e.target.value)}
                  placeholder="Salary Range"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                required
                rows={2}
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                placeholder="Job Description"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2">
                Create Job
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {jobs.map((j) => (
              <div key={j.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{j.title}</div>
                    <div className="text-xs text-slate-500">
                      {j.location} · {j.employmentType} {j.salaryRange ? `· ${j.salaryRange}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-brand-50 text-brand-700">
                      {j.applicationCount ?? applications.filter((a) => a.jobId === j.id).length} applicants
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {j.status}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 line-clamp-2">{j.description}</p>
                {hasPerm('hiring.jobs.update') && (
                  <div className="pt-2 flex gap-2">
                    {j.status !== 'PUBLISHED' && (
                      <button
                        onClick={() => void platformApi.updateJobStatus(j.id, 'PUBLISHED').then(loadData)}
                        className="text-xs px-3 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      >
                        Publish
                      </button>
                    )}
                    {j.status === 'PUBLISHED' && (
                      <button
                        onClick={() => void platformApi.updateJobStatus(j.id, 'CLOSED').then(loadData)}
                        className="text-xs px-3 py-1 rounded bg-amber-50 text-amber-700 hover:bg-amber-100"
                      >
                        Close
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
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
        <div className="space-y-3">
          {interviews.length === 0 ? (
            <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
              No interviews scheduled yet. Select a candidate for Interview in the ATS to schedule rounds.
            </div>
          ) : (
            interviews.map((i) => (
              <div key={i.id} className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-slate-900">
                    {i.title} — {i.candidateName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {i.jobTitle} · {i.interviewType} · {new Date(i.scheduledAt).toLocaleString()} · {i.durationMinutes}m
                    {i.interviewerName ? ` · Interviewer: ${i.interviewerName}` : ''}
                  </div>
                  {i.feedback && (
                    <div className="text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded border border-slate-100">
                      Feedback: {i.feedback} {i.rating ? `(${i.rating}/5)` : ''}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {i.meetingLink && (
                    <a
                      href={i.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded bg-brand-50 text-brand-700 text-xs font-medium hover:underline"
                    >
                      Join Link
                    </a>
                  )}
                  <span className="px-2.5 py-1 rounded bg-slate-100 text-xs font-medium">{i.status}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. Hiring & Recruitment -> Offer Letters */}
      {activeTab === 'hiring.offers' && (
        <div className="space-y-6">
          {hasPerm('hiring.offers.send') && (
            <form onSubmit={handleSendOffer} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 max-w-2xl">
              <h2 className="text-base font-semibold text-slate-900">Send Offer Letter</h2>
              {applications.filter((a) => a.stage === 'SELECTED').length === 0 ? (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 p-3 rounded-lg">
                  No candidates are currently in <strong>SELECTED</strong> stage. Advance candidates through Screening and Interview in the ATS first.
                </div>
              ) : (
                <>
                  <select
                    value={offerAppId}
                    onChange={(e) => setOfferAppId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {applications
                      .filter((a) => a.stage === 'SELECTED')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.candidateName} — {a.jobTitle}
                        </option>
                      ))}
                  </select>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <input
                      required
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                      placeholder="Position Title"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      required
                      value={offerSalary}
                      onChange={(e) => setOfferSalary(e.target.value)}
                      placeholder="Salary (e.g. $145,000/yr)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      required
                      type="date"
                      value={offerStartDate}
                      onChange={(e) => setOfferStartDate(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <button type="submit" className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2">
                    Send Offer
                  </button>
                </>
              )}
            </form>
          )}

          <div className="space-y-3">
            {offers.map((o) => (
              <div key={o.id} className="bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-center">
                <div>
                  <div className="font-semibold text-slate-900">
                    {o.candidateName} — {o.positionTitle}
                  </div>
                  <div className="text-xs text-slate-500">
                    Salary: {o.salaryOffered} · Start: {o.startDate}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700">
                  {o.status}
                </span>
              </div>
            ))}
          </div>
        </div>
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
