import {
  LayoutDashboard,
  Briefcase,
  Users,
  Calendar,
  FileCheck,
  ClipboardList,
  DollarSign,
  Laptop,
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
