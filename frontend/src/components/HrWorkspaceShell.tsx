import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import type { CompanyModule } from '../types/platform';
import { buildHrNavItems } from '../utils/hrNavigation';
import { AppShell, type ToastMessage } from './AppShell';

interface HrWorkspaceShellProps {
  title: string;
  subtitle: string;
  activeTab: string;
  toast: ToastMessage | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

export const HrWorkspaceShell: React.FC<HrWorkspaceShellProps> = ({
  title,
  subtitle,
  activeTab,
  toast,
  onDismissToast,
  children,
}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const hasPerm = useCallback((code: string) => perms.has(code), [perms]);

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>(() => {
    try {
      const raw = sessionStorage.getItem('nexora_hr_modules');
      return raw ? (JSON.parse(raw) as CompanyModule[]) : [];
    } catch {
      return [];
    }
  });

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
    refreshModules();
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

  const enabledModules = useMemo(() => {
    const map = new Map<string, CompanyModule>();
    companyModules.filter((m) => m.enabled).forEach((m) => map.set(m.moduleCode, m));
    return map;
  }, [companyModules]);

  const navItems = useMemo(() => buildHrNavItems(enabledModules, hasPerm), [enabledModules, hasPerm]);

  return (
    <AppShell
      title={title}
      subtitle={subtitle}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(tabId) => navigate(`/dashboard/hr?tab=${tabId}`)}
      toast={toast}
      onDismissToast={onDismissToast}
    >
      {children}
    </AppShell>
  );
};
