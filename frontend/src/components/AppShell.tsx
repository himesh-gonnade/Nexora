import React, { useEffect, useState } from 'react';
import {
  Building2,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export interface NavSubItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  section?: string;
  children?: NavSubItem[];
}

export interface ToastMessage {
  type: 'success' | 'error';
  text: string;
}

interface AppShellProps {
  title: string;
  subtitle: string;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  toast: ToastMessage | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  toast,
  onDismissToast,
  children,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toastExiting, setToastExiting] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexora_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      localStorage.setItem('nexora_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    setToastExiting(false);
    if (!toast || toast.type !== 'success') return;
    const fadeTimer = window.setTimeout(() => {
      setToastExiting(true);
    }, 4750);
    const dismissTimer = window.setTimeout(() => {
      onDismissToast();
    }, 5000);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(dismissTimer);
    };
  }, [toast, onDismissToast]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const toggleModule = (modId: string, firstChildId?: string) => {
    setExpandedModules((prev) => {
      const nextOpen = !prev[modId];
      if (nextOpen && firstChildId) {
        onTabChange(firstChildId);
      }
      return { ...prev, [modId]: nextOpen };
    });
  };

  const renderNavItems = (closeMobile?: () => void, isCollapsed = false) => {
    let lastSection: string | undefined;
    return navItems.map((item) => {
      const showSectionHeader = item.section && item.section !== lastSection;
      lastSection = item.section;

      const hasChildren = item.children && item.children.length > 0;
      const isChildActive = hasChildren && item.children!.some((c) => c.id === activeTab);
      const isExpanded = expandedModules[item.id] ?? isChildActive;

      return (
        <div key={item.id} className="space-y-1">
          {showSectionHeader &&
            (isCollapsed ? (
              <div className="my-2 border-t border-slate-800" />
            ) : (
              <div className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                {item.section}
              </div>
            ))}

          {hasChildren ? (
            <>
              <button
                type="button"
                title={isCollapsed ? item.label : undefined}
                aria-label={item.label}
                onClick={() => {
                  if (isCollapsed) {
                    setCollapsed(false);
                    setExpandedModules((prev) => ({ ...prev, [item.id]: true }));
                    if (!isChildActive && item.children![0]?.id) {
                      onTabChange(item.children![0].id);
                    }
                  } else {
                    toggleModule(item.id, item.children![0]?.id);
                  }
                }}
                className={`w-full flex items-center ${
                  isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                } rounded-lg text-sm font-medium transition ${
                  isChildActive
                    ? isCollapsed
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
                  <span className="shrink-0">{item.icon}</span>
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!isCollapsed &&
                  (isExpanded ? (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  ))}
              </button>

              {!isCollapsed && isExpanded && (
                <div className="ml-4 pl-3 border-l border-slate-700/80 space-y-1">
                  {item.children!.map((sub) => (
                    <button
                      type="button"
                      key={sub.id}
                      onClick={() => {
                        onTabChange(sub.id);
                        closeMobile?.();
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition ${
                        activeTab === sub.id
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="shrink-0">{sub.icon}</span>
                      <span className="truncate">{sub.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              title={isCollapsed ? item.label : undefined}
              aria-label={item.label}
              onClick={() => {
                onTabChange(item.id);
                closeMobile?.();
              }}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
              } rounded-lg text-sm font-medium transition ${
                activeTab === item.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          )}
        </div>
      );
    });
  };

  return (
    <div className="h-screen overflow-hidden flex bg-slate-50">
      {/* Sidebar Desktop (collapsible) */}
      <aside
        className={`${
          collapsed ? 'w-[68px]' : 'w-56 lg:w-64'
        } h-full bg-slate-900 text-slate-100 hidden md:flex flex-col shrink-0 transition-all duration-200 ease-in-out`}
      >
        <div
          className={`${
            collapsed ? 'px-3 py-4 justify-center' : 'p-5 justify-between'
          } shrink-0 flex items-center gap-2 border-b border-slate-800`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-brand-600 flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-bold text-sm tracking-tight truncate">Nexora SaaS</div>
                <div className="text-[11px] text-slate-400 truncate">{user?.userType}</div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto no-scrollbar">
          {renderNavItems(undefined, collapsed)}
        </nav>

        <div className={`${collapsed ? 'p-3' : 'p-4'} shrink-0 border-t border-slate-800 space-y-2`}>
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center rounded-lg bg-slate-800/70 hover:bg-slate-700 py-2 text-slate-200 transition"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            title={collapsed ? 'Sign Out' : undefined}
            aria-label="Sign Out"
            onClick={() => void handleLogout()}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 py-2 text-xs font-medium text-slate-200 transition"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full bg-slate-900 text-slate-100 flex flex-col z-50">
            <div className="p-4 shrink-0 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-brand-600 flex items-center justify-center">
                  <Building2 className="h-4 w-4 text-white" />
                </div>
                <span className="font-bold text-sm">Nexora SaaS</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto no-scrollbar">
              {renderNavItems(() => setMobileOpen(false))}
            </nav>
            <div className="p-4 shrink-0 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void handleLogout();
                }}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 py-2 text-xs font-medium text-slate-200 transition"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-16 shrink-0 bg-white border-b border-slate-200 px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-600 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base md:text-lg font-semibold text-slate-900 truncate">{title}</h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">{subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="text-right hidden sm:block max-w-[180px] md:max-w-[240px]">
              <div className="text-sm font-medium text-slate-900 truncate">{user?.fullName}</div>
              <div className="text-xs text-slate-500 truncate">{user?.email}</div>
            </div>
            <button
              onClick={() => void handleLogout()}
              className="md:hidden rounded-lg border border-slate-200 p-2 text-slate-600"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {toast && (
          <div
            className={`px-3 sm:px-4 md:px-6 pt-3 sm:pt-4 shrink-0 transition-all duration-300 ${
              toastExiting ? 'opacity-0 -translate-y-1' : 'opacity-100 translate-y-0'
            }`}
          >
            <div
              className={`flex items-center justify-between rounded-xl border px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span className="break-words">{toast.text}</span>
              </div>
              <button onClick={onDismissToast} className="text-xs underline ml-3 shrink-0">
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="p-3 sm:p-4 md:p-6 flex-1 overflow-y-auto overflow-x-hidden min-h-0">{children}</main>
      </div>
    </div>
  );
};
