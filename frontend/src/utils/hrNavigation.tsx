import {
  LayoutDashboard,
  Briefcase,
  Users,
  Calendar,
  FileCheck,
  ClipboardList,
  DollarSign,
  Laptop,
  UserCheck,
  FileSignature,
  ShieldCheck,
  Landmark,
  GraduationCap,
  Settings,
  BarChart3,
  Sparkles,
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
  ];

  if (enabledModules.has('HIRING')) {
    const hiringChildren = [];
    if (hasPerm('hiring.jobs.view') || hasPerm('hiring.jobs.create')) {
      hiringChildren.push({ id: 'hiring.jobs', label: 'Job Openings', icon: <Briefcase className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('hiring.candidates.view')) {
      hiringChildren.push({ id: 'hiring.candidates', label: 'Candidates', icon: <UserCheck className="h-3.5 w-3.5" /> });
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
    if (hasPerm('hiring.conversion.view') || hasPerm('hiring.conversion.manage')) {
      hiringChildren.push({ id: 'hiring.conversion', label: 'Employee Conversion', icon: <UserCheck className="h-3.5 w-3.5" /> });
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
    if (hasPerm('onboarding.dashboard.view') || hasPerm('onboarding.tasks.view')) {
      onboardingChildren.push({ id: 'onboarding.dashboard', label: 'Onboarding Dashboard', icon: <LayoutDashboard className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.hires.view') || hasPerm('onboarding.tasks.view')) {
      onboardingChildren.push({ id: 'onboarding.hires', label: 'New Hires', icon: <UserCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.documents.view')) {
      onboardingChildren.push({ id: 'onboarding.documents', label: 'Document Verification', icon: <ShieldCheck className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.agreements.view')) {
      onboardingChildren.push({ id: 'onboarding.agreements', label: 'Agreements & E-Signatures', icon: <FileSignature className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.tasks.view') || hasPerm('onboarding.tasks.manage')) {
      onboardingChildren.push({ id: 'onboarding.tasks', label: 'Onboarding Tasks', icon: <ClipboardList className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.it.view')) {
      onboardingChildren.push({ id: 'onboarding.it', label: 'IT & Asset Allocation', icon: <Laptop className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.payroll.view')) {
      onboardingChildren.push({ id: 'onboarding.payroll', label: 'Payroll & Bank Setup', icon: <Landmark className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.orientation.view')) {
      onboardingChildren.push({ id: 'onboarding.orientation', label: 'Orientation & Training', icon: <GraduationCap className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.settings.view')) {
      onboardingChildren.push({ id: 'onboarding.settings', label: 'Onboarding Settings', icon: <Settings className="h-3.5 w-3.5" /> });
    }
    if (hasPerm('onboarding.reports.view')) {
      onboardingChildren.push({ id: 'onboarding.reports', label: 'Onboarding Reports', icon: <BarChart3 className="h-3.5 w-3.5" /> });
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

  if (hasPerm('manager.team.view') || hasPerm('manager.approvals.manage')) {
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
