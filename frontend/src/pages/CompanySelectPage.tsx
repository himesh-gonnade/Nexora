import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ChevronRight } from 'lucide-react';
import { resolveDashboardRoute, useAuth } from '../context/AuthContext';

export const CompanySelectPage: React.FC = () => {
  const { user, memberships, selectCompany, logout } = useAuth();
  const navigate = useNavigate();
  const [selectingId, setSelectingId] = useState<string | null>(null);

  const handleSelect = async (companyId: string) => {
    setSelectingId(companyId);
    try {
      await selectCompany(companyId);
      navigate(resolveDashboardRoute(user, false), { replace: true });
    } finally {
      setSelectingId(null);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
        <h2 className="text-2xl font-bold text-slate-900 mb-1">Select Organization</h2>
        <p className="text-sm text-slate-500 mb-6">
          Your account belongs to multiple companies. Choose which workspace to enter.
        </p>

        <div className="space-y-3">
          {memberships.map((m) => (
            <button
              key={m.companyId}
              disabled={selectingId !== null}
              onClick={() => void handleSelect(m.companyId)}
              className="w-full flex items-center justify-between p-4 rounded-xl border border-slate-200 hover:border-brand-500 hover:bg-brand-50/40 transition text-left"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-brand-100 text-brand-700 flex items-center justify-center">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">{m.companyName}</div>
                  <div className="text-xs text-slate-500">Roles: {m.roles.join(', ') || 'Member'}</div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400" />
            </button>
          ))}
        </div>

        <button
          onClick={() => void logout()}
          className="mt-6 w-full text-center text-sm text-slate-500 hover:text-slate-700"
        >
          Sign out and use another account
        </button>
      </div>
    </div>
  );
};
