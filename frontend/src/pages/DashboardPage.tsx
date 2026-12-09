import React from 'react';
import { Building2, LogOut, ShieldCheck, Users, Briefcase, Layers } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface DashboardPageProps {
  portalTitle: string;
  subtitle: string;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ portalTitle, subtitle }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-slate-100 hidden md:flex flex-col">
        <div className="p-5 flex items-center gap-3 border-b border-slate-800">
          <div className="h-9 w-9 rounded-lg bg-brand-600 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-sm">Nexora SaaS</div>
            <div className="text-xs text-slate-400">{user?.userType}</div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 text-sm">
          <div className="px-3 py-2 rounded-lg bg-brand-600/20 text-brand-100 font-medium flex items-center gap-2">
            <Layers className="h-4 w-4" />
            Overview
          </div>
          {user?.userType === 'SUPER_ADMIN' && (
            <>
              <div className="px-3 py-2 text-slate-400 flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Companies (Phase 3)
              </div>
              <div className="px-3 py-2 text-slate-400 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" />
                Platform Modules (Phase 6)
              </div>
            </>
          )}
          {user?.userType === 'COMPANY_USER' && (
            <>
              <div className="px-3 py-2 text-slate-400 flex items-center gap-2">
                <Users className="h-4 w-4" />
                Users & Roles (Phase 4)
              </div>
              <div className="px-3 py-2 text-slate-400 flex items-center gap-2">
                <Briefcase className="h-4 w-4" />
                Hiring Module (Phase 7)
              </div>
            </>
          )}
          {user?.userType === 'CANDIDATE' && (
            <div className="px-3 py-2 text-slate-400 flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              Job Board (Phase 7)
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <button
            onClick={() => void handleLogout()}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 py-2 text-xs font-medium text-slate-200 transition"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">{portalTitle}</h1>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm font-medium text-slate-900">{user?.fullName}</div>
              <div className="text-xs text-slate-500">{user?.email}</div>
            </div>
            <button
              onClick={() => void handleLogout()}
              className="md:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs font-medium text-slate-500 uppercase">Account Type</div>
              <div className="mt-2 text-xl font-bold text-slate-900">{user?.userType}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs font-medium text-slate-500 uppercase">Assigned Roles</div>
              <div className="mt-2 text-sm font-semibold text-brand-700">
                {user?.roles.length ? user.roles.join(', ') : 'None'}
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs font-medium text-slate-500 uppercase">Active Tenant Context</div>
              <div className="mt-2 text-sm font-mono text-slate-700">
                {user?.activeCompanyId || 'Global / Platform Scope'}
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900 mb-2">
              Effective Permissions ({user?.permissions.length ?? 0})
            </h2>
            {user?.permissions.length ? (
              <div className="flex flex-wrap gap-2">
                {user.permissions.map((perm) => (
                  <span
                    key={perm}
                    className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-mono"
                  >
                    {perm}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Standard self-service permissions active for your account.
              </p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
