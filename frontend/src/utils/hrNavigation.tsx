import {
  LayoutDashboard,
  Briefcase,
  Users,
  Calendar,
  FileCheck,
  FileText,
  ClipboardList,
  DollarSign,
  Laptop,
  UserCheck,
  Settings,
  BarChart3,
  Sparkles,
  FolderKanban,
  ClipboardCheck,
  CalendarCheck2,
  Wallet,
  User,
  UserMinus,
} from 'lucide-react';
import type { NavItem } from '../components/AppShell';
import type { CompanyModule } from '../types/platform';

export function buildHrNavItems(
  enabledModules: Map<string, CompanyModule>,
  hasPerm: (code: string) => boolean
): NavItem[] {
  const items: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'employee.profile',
      label: 'Profile',
      icon: <User className="h-4 w-4" />,
    },
  ];

  // Employee Allocated Assets below Profile
  if (
    (hasPerm('onboarding.self.view') || hasPerm('workforce.self.access')) &&
    (enabledModules.has('ASSET_MANAGEMENT') || enabledModules.has('ONBOARDING'))
  ) {
    items.push({
      id: 'employee.assets',
      label: 'Allocated Assets',
      icon: <Laptop className="h-4 w-4" />,
    });
  }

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
    if (hasPerm('hiring.candidates.view')) {
      hiringChildren.push({ id: 'hiring.candidates', label: 'Candidates', icon: <UserCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('hiring.matching.view') || hasPerm('hiring.matching.run')) {
      hiringChildren.push({ id: 'hiring.matching', label: 'AI Candidate Matching', icon: <Sparkles className="h-3.5 w-3.5" /> });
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

  if (enabledModules.has('ONBOARDING')) {
    const onboardingChildren = [];
    if (hasPerm('onboarding.self.view')) {
      onboardingChildren.push({ id: 'onboarding.my', label: 'My Onboarding', icon: <ClipboardList className="h-3.5 w-3.5" /> });
    }
    if (
      hasPerm('onboarding.dashboard.view') ||
      hasPerm('onboarding.tasks.view') ||
      hasPerm('onboarding.documents.view') ||
      hasPerm('onboarding.it.view') ||
      hasPerm('onboarding.payroll.view')
    ) {
      onboardingChildren.push({ id: 'onboarding.dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('hiring.conversion.view') || hasPerm('hiring.conversion.manage') || hasPerm('onboarding.hires.approve')) {
      onboardingChildren.push({ id: 'onboarding.conversion', label: 'Employee Conversion', icon: <UserCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.hires.view') || hasPerm('onboarding.tasks.view') || hasPerm('hiring.conversion.view')) {
      onboardingChildren.push({ id: 'onboarding.hires', label: 'Employees / New Hires', icon: <UserCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.settings.view')) {
      onboardingChildren.push({ id: 'onboarding.settings', label: 'Onboarding Settings', icon: <Settings className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.reports.view')) {
      onboardingChildren.push({ id: 'onboarding.reports', label: 'Reports', icon: <BarChart3 className="h-3.5 w-3.5" /> });
    }

    if (onboardingChildren.length > 0) {
      items.push({
        id: 'mod.onboarding',
        label: 'Onboarding',
        section: 'Assigned Modules',
        icon: <ClipboardList className="h-4 w-4" />,
        children: onboardingChildren,
      });
    }
  }

  if (enabledModules.has('OFFBOARDING')) {
    const obChildren = [];
    if (hasPerm('offboarding.dashboard.view')) {
      obChildren.push({ id: 'offboarding.dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('offboarding.resignation.manage') || hasPerm('offboarding.resignation.manager') || hasPerm('offboarding.cases.manage')) {
      obChildren.push({ id: 'offboarding.resignations', label: 'Resignation Management', icon: <FileText className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('offboarding.cases.view') || hasPerm('offboarding.cases.manage')) {
      obChildren.push({ id: 'offboarding.cases', label: 'Exit Cases', icon: <UserMinus className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('offboarding.tasks.view') || hasPerm('offboarding.tasks.manage')) {
      obChildren.push({ id: 'offboarding.my_tasks', label: 'My Clearance Tasks', icon: <ClipboardCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('offboarding.resignation.self') || hasPerm('offboarding.self.view')) {
      obChildren.push({ id: 'offboarding.my_resignation', label: 'My Resignation', icon: <FileText className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('offboarding.self.view')) {
      obChildren.push({ id: 'offboarding.self', label: 'My Exit Status', icon: <ClipboardList className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('offboarding.settings.view') || hasPerm('offboarding.settings.manage')) {
      obChildren.push({ id: 'offboarding.settings', label: 'Checklist Settings', icon: <Settings className="h-3.5 w-3.5" /> });
    }
    if (obChildren.length > 0) {
      items.push({
        id: 'mod.offboarding',
        label: 'Off-Boarding',
        section: 'Assigned Modules',
        icon: <UserMinus className="h-4 w-4" />,
        children: obChildren,
      });
    }
  }

  if (enabledModules.has('WORKFORCE')) {
    const wfChildren = [];
    if (hasPerm('workforce.self.access')) {
      wfChildren.push({ id: 'workforce.me', label: 'My Workforce', icon: <UserCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('workforce.projects.view') || hasPerm('workforce.projects.manage')) {
      wfChildren.push({ id: 'workforce.projects', label: 'Project & Work Assignment', icon: <FolderKanban className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('workforce.reports.review') || hasPerm('workforce.attendance.view')) {
      wfChildren.push({ id: 'workforce.reports', label: 'Daily Work Reporting', icon: <ClipboardCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('workforce.attendance.view') || hasPerm('workforce.attendance.manage')) {
      wfChildren.push({ id: 'workforce.attendance', label: 'Attendance Management', icon: <CalendarCheck2 className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('workforce.self.access') || hasPerm('workforce.attendance.view') || hasPerm('workforce.attendance.manage')) {
      wfChildren.push({ id: 'workforce.leaves', label: 'Leave Management', icon: <Calendar className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('workforce.payroll.view') || hasPerm('workforce.payroll.manage')) {
      wfChildren.push({ id: 'workforce.payroll', label: 'Payroll & Salary', icon: <Wallet className="h-3.5 w-3.5" /> });
    }
    if (wfChildren.length > 0) {
      items.push({
        id: 'mod.workforce',
        label: 'Workforce Management',
        section: 'Assigned Modules',
        icon: <FolderKanban className="h-4 w-4" />,
        children: wfChildren,
      });
    }
  }

  if (enabledModules.has('ASSET_MANAGEMENT') && (hasPerm('assets.view') || hasPerm('assets.manage'))) {
    items.push({
      id: 'mod.assets',
      label: 'Asset Management',
      section: 'Assigned Modules',
      icon: <Laptop className="h-4 w-4" />,
      children: [
        { id: 'assets.workspace', label: 'Asset Inventory & Tracking', icon: <Laptop className="h-3.5 w-3.5" /> },
      ],
    });
  }

  if (enabledModules.has('ONBOARDING') && (hasPerm('manager.team.view') || hasPerm('manager.approvals.manage'))) {
    items.push({
      id: 'mod.manager',
      label: 'Team & Approvals',
      section: 'Assigned Modules',
      icon: <Users className="h-4 w-4" />,
      children: [
        { id: 'manager.team', label: 'My Team & Approvals', icon: <Users className="h-3.5 w-3.5" /> },
      ],
    });
  }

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
}
