import React, { useCallback, useEffect, useState } from 'react';
import { platformApi } from '../../api/platformApi';
import type { CompanyUser, Department, OnboardingRecord } from '../../types/platform';
import { OnboardingDashboardPanel } from './OnboardingDashboardPanel';
import { NewHiresPanel } from './NewHiresPanel';
import { DocumentVerificationPanel } from './DocumentVerificationPanel';
import { AgreementsPanel } from './AgreementsPanel';
import { OnboardingTasksPanel } from './OnboardingTasksPanel';
import { ItAssetAllocationPanel } from './ItAssetAllocationPanel';
import { PayrollBankSetupPanel } from './PayrollBankSetupPanel';
import { OrientationTrainingPanel } from './OrientationTrainingPanel';
import { OnboardingSettingsPanel } from './OnboardingSettingsPanel';
import { OnboardingReportsPanel } from './OnboardingReportsPanel';

interface Props {
  activeTab: string;
  onboards: OnboardingRecord[];
  hasPerm: (code: string) => boolean;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const OnboardingModuleWorkspace: React.FC<Props> = ({
  activeTab,
  onboards,
  hasPerm,
  onRefresh,
  onNavigateTab,
  onNotify,
}) => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);

  const loadContext = useCallback(async () => {
    try {
      const [depts, users] = await Promise.all([
        platformApi.listDepartments(),
        hasPerm('company.users.view') ? platformApi.listCompanyUsers() : Promise.resolve([]),
      ]);
      setDepartments(depts);
      setCompanyUsers(users);
    } catch {
      // Auxiliary lookups are optional for restricted roles
    }
  }, [hasPerm]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  switch (activeTab) {
    case 'onboarding.dashboard':
      return <OnboardingDashboardPanel departments={departments} onNavigateTab={onNavigateTab} />;
    case 'onboarding.hires':
      return (
        <NewHiresPanel
          onboards={onboards}
          departments={departments}
          companyUsers={companyUsers}
          hasPerm={hasPerm}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      );
    case 'onboarding.documents':
      return <DocumentVerificationPanel onboards={onboards} hasPerm={hasPerm} onNotify={onNotify} />;
    case 'onboarding.agreements':
      return <AgreementsPanel onboards={onboards} hasPerm={hasPerm} onNotify={onNotify} />;
    case 'onboarding.tasks':
      return (
        <OnboardingTasksPanel
          onboards={onboards}
          companyUsers={companyUsers}
          hasPerm={hasPerm}
          onRefresh={onRefresh}
          onNavigateTab={onNavigateTab}
          onNotify={onNotify}
        />
      );
    case 'onboarding.it':
      return <ItAssetAllocationPanel onboards={onboards} hasPerm={hasPerm} onNotify={onNotify} />;
    case 'onboarding.payroll':
      return <PayrollBankSetupPanel hasPerm={hasPerm} onNotify={onNotify} />;
    case 'onboarding.orientation':
      return (
        <OrientationTrainingPanel
          onboards={onboards}
          companyUsers={companyUsers}
          hasPerm={hasPerm}
          onNotify={onNotify}
        />
      );
    case 'onboarding.settings':
      return (
        <OnboardingSettingsPanel
          departments={departments}
          companyUsers={companyUsers}
          hasPerm={hasPerm}
          onNotify={onNotify}
        />
      );
    case 'onboarding.reports':
      return <OnboardingReportsPanel departments={departments} hasPerm={hasPerm} onNotify={onNotify} />;
    default:
      return null;
  }
};
