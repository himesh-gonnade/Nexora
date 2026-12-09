import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Layers, ShieldAlert, UserPlus, Plus, CheckSquare, Trash2 } from 'lucide-react';
import { AppShell, type ToastMessage } from '../components/AppShell';
import { platformApi } from '../api/platformApi';
import type {
  AuditLog,
  Company,
  CompanyAdminInfo,
  CompanyModule,
  CompanyStatus,
  PlatformModule,
  PlatformStats,
} from '../types/platform';

export const SuperAdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [modules, setModules] = useState<PlatformModule[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Create Company form
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newIndustry, setNewIndustry] = useState('');

  // Company Admins (company-wise list + add + delete)
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [companyAdmins, setCompanyAdmins] = useState<CompanyAdminInfo[]>([]);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Module assignment (company-wise assigned modules + add/remove + custom module)
  const [moduleTargetCompanyId, setModuleTargetCompanyId] = useState<string>('');
  const [assignedModules, setAssignedModules] = useState<CompanyModule[]>([]);
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);

  // Create custom module form
  const [customModCode, setCustomModCode] = useState('');
  const [customModName, setCustomModName] = useState('');
  const [customModDesc, setCustomModDesc] = useState('');
  const [customModDefault, setCustomModDefault] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [s, c, m, a] = await Promise.all([
        platformApi.getPlatformStats(),
        platformApi.listCompanies(),
        platformApi.listAllModules(),
        platformApi.getPlatformAuditLogs(),
      ]);
      setStats(s);
      setCompanies(c);
      setModules(m);
      setAuditLogs(a);
      if (c.length > 0) {
        setSelectedCompanyId((prev) => prev || c[0].id);
        setModuleTargetCompanyId((prev) => prev || c[0].id);
      }
    } catch {
      setToast({ type: 'error', text: 'Failed to load platform data' });
    }
  }, []);

  const loadCompanyAdmins = useCallback(async (companyId: string) => {
    if (!companyId) {
      setCompanyAdmins([]);
      return;
    }
    try {
      setCompanyAdmins(await platformApi.listCompanyAdmins(companyId));
    } catch {
      setToast({ type: 'error', text: 'Failed to load company admins' });
    }
  }, []);

  const loadAssignedModules = useCallback(async (companyId: string) => {
    if (!companyId) {
      setAssignedModules([]);
      return;
    }
    try {
      setAssignedModules(await platformApi.listModulesForCompany(companyId));
    } catch {
      setToast({ type: 'error', text: 'Failed to load assigned modules' });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (selectedCompanyId) void loadCompanyAdmins(selectedCompanyId);
  }, [selectedCompanyId, loadCompanyAdmins]);

  useEffect(() => {
    if (moduleTargetCompanyId) void loadAssignedModules(moduleTargetCompanyId);
  }, [moduleTargetCompanyId, loadAssignedModules]);

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createCompany({ name: newName, domain: newDomain, industry: newIndustry });
      setNewName('');
      setNewDomain('');
      setNewIndustry('');
      setToast({ type: 'success', text: 'Company registered successfully' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to create company' });
    }
  };

  const handleStatusChange = async (id: string, status: CompanyStatus) => {
    try {
      await platformApi.updateCompanyStatus(id, status);
      setToast({ type: 'success', text: `Company status updated to ${status}` });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to update company status' });
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCompanyId) return;
    try {
      await platformApi.createCompanyAdmin(selectedCompanyId, {
        fullName: adminName,
        email: adminEmail,
        password: adminPassword,
      });
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setToast({ type: 'success', text: 'Company Admin created and assigned' });
      await Promise.all([loadData(), loadCompanyAdmins(selectedCompanyId)]);
    } catch {
      setToast({ type: 'error', text: 'Failed to assign Company Admin' });
    }
  };

  const handleDeleteAdmin = async (membershipId: string) => {
    if (!selectedCompanyId) return;
    try {
      await platformApi.deleteCompanyAdmin(selectedCompanyId, membershipId);
      setToast({ type: 'success', text: 'Company Admin removed' });
      await loadCompanyAdmins(selectedCompanyId);
    } catch {
      setToast({ type: 'error', text: 'Failed to remove Company Admin' });
    }
  };

  const handleAssignModules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moduleTargetCompanyId || selectedModuleIds.length === 0) return;
    try {
      await platformApi.assignModulesToCompany(moduleTargetCompanyId, selectedModuleIds);
      setSelectedModuleIds([]);
      setToast({ type: 'success', text: 'Modules assigned to company' });
      await loadAssignedModules(moduleTargetCompanyId);
    } catch {
      setToast({ type: 'error', text: 'Failed to assign modules' });
    }
  };

  const handleRemoveAssignedModule = async (companyModuleId: string) => {
    if (!moduleTargetCompanyId) return;
    try {
      await platformApi.removeModuleFromCompany(moduleTargetCompanyId, companyModuleId);
      setToast({ type: 'success', text: 'Module removed from company' });
      await loadAssignedModules(moduleTargetCompanyId);
    } catch {
      setToast({ type: 'error', text: 'Failed to remove module' });
    }
  };

  const handleCreateCustomModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createCustomModule({
        code: customModCode,
        name: customModName,
        description: customModDesc,
        activeByDefault: customModDefault,
      });
      setCustomModCode('');
      setCustomModName('');
      setCustomModDesc('');
      setCustomModDefault(false);
      setToast({ type: 'success', text: 'Custom module created' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to create custom module (code may already exist)' });
    }
  };

  const assignedModuleIdsSet = new Set(assignedModules.map((am) => am.moduleId));
  const unassignedModules = modules.filter((m) => !assignedModuleIdsSet.has(m.id));

  return (
    <AppShell
      title="Super Admin Control Plane"
      subtitle="Manage tenant companies, platform modules, admins, and audit logs"
      navItems={[
        { id: 'overview', label: 'Companies & Stats', icon: <Building2 className="h-4 w-4" /> },
        { id: 'admins', label: 'Company Admins', icon: <UserPlus className="h-4 w-4" /> },
        { id: 'modules', label: 'Module Management', icon: <Layers className="h-4 w-4" /> },
        { id: 'audit', label: 'Platform Audit Logs', icon: <ShieldAlert className="h-4 w-4" /> },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-medium">Total Companies</div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{stats?.totalCompanies ?? 0}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-medium">Active Companies</div>
              <div className="mt-2 text-2xl font-bold text-emerald-600">{stats?.activeCompanies ?? 0}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-medium">Suspended Companies</div>
              <div className="mt-2 text-2xl font-bold text-amber-600">{stats?.suspendedCompanies ?? 0}</div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 uppercase font-medium">Total Registered Users</div>
              <div className="mt-2 text-2xl font-bold text-brand-600">{stats?.totalUsers ?? 0}</div>
            </div>
          </div>

          <form onSubmit={handleCreateCompany} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-brand-600" /> Register New Company
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Company Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="Domain (e.g. acme.com)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={newIndustry}
                onChange={(e) => setNewIndustry(e.target.value)}
                placeholder="Industry"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2 hover:bg-brand-700"
              >
                Create Company
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Industry</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {companies.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{c.slug}</td>
                    <td className="px-4 py-3 text-slate-600">{c.industry || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-700'
                            : c.status === 'SUSPENDED'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 flex gap-2">
                      {c.status !== 'ACTIVE' && (
                        <button
                          onClick={() => void handleStatusChange(c.id, 'ACTIVE')}
                          className="text-xs px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        >
                          Activate
                        </button>
                      )}
                      {c.status !== 'SUSPENDED' && (
                        <button
                          onClick={() => void handleStatusChange(c.id, 'SUSPENDED')}
                          className="text-xs px-2.5 py-1 rounded bg-amber-50 text-amber-700 hover:bg-amber-100"
                        >
                          Suspend
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleCreateAdmin} className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Create / Assign Company Admin</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Target Company</label>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Full Name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="Admin Email"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="password"
              minLength={8}
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              placeholder="Initial Password (min 8 chars)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2 hover:bg-brand-700"
            >
              Assign Company Admin
            </button>
          </form>

          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Present Company Admins</h2>
              <span className="text-xs text-slate-500">
                {companies.find((c) => c.id === selectedCompanyId)?.name || 'Select a company'}
              </span>
            </div>
            {companyAdmins.length === 0 ? (
              <p className="text-sm text-slate-500">No Company Admins assigned to this company yet.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {companyAdmins.map((admin) => (
                  <div key={admin.membershipId} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{admin.fullName}</div>
                      <div className="text-xs text-slate-500">{admin.email}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Status: {admin.status}
                        {admin.joinedAt ? ` · Joined ${new Date(admin.joinedAt).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => void handleDeleteAdmin(admin.membershipId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'modules' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Company-wise Assigned Modules & Add/Remove */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-brand-600" /> Company Module Assignment
              </h2>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Select Company</label>
                <select
                  value={moduleTargetCompanyId}
                  onChange={(e) => {
                    setModuleTargetCompanyId(e.target.value);
                    setSelectedModuleIds([]);
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                  Currently Assigned Modules ({assignedModules.length})
                </h3>
                {assignedModules.length === 0 ? (
                  <p className="text-sm text-slate-500">No modules assigned to this company.</p>
                ) : (
                  <div className="space-y-2">
                    {assignedModules.map((am) => (
                      <div
                        key={am.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-900">
                            {am.moduleName}{' '}
                            <span className="text-xs font-mono text-slate-400">({am.moduleCode})</span>
                          </div>
                          <div className="text-xs text-slate-500">
                            Status: {am.enabled ? 'Enabled' : 'Disabled'}
                          </div>
                        </div>
                        <button
                          onClick={() => void handleRemoveAssignedModule(am.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleAssignModules} className="pt-4 border-t border-slate-200 space-y-3">
                <h3 className="text-xs font-semibold uppercase text-slate-500">
                  Add Modules to Company
                </h3>
                {unassignedModules.length === 0 ? (
                  <p className="text-xs text-slate-500">All available modules are already assigned to this company.</p>
                ) : (
                  <>
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {unassignedModules.map((m) => (
                        <label
                          key={m.id}
                          className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedModuleIds.includes(m.id)}
                            onChange={(e) =>
                              setSelectedModuleIds((prev) =>
                                e.target.checked ? [...prev, m.id] : prev.filter((id) => id !== m.id)
                              )
                            }
                            className="mt-1"
                          />
                          <div>
                            <div className="text-sm font-medium text-slate-900">
                              {m.name} <span className="text-xs font-mono text-slate-400">({m.code})</span>
                            </div>
                            <div className="text-xs text-slate-500">{m.description}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                    <button
                      type="submit"
                      disabled={selectedModuleIds.length === 0}
                      className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2 hover:bg-brand-700 disabled:opacity-50"
                    >
                      Assign Selected Modules
                    </button>
                  </>
                )}
              </form>
            </div>

            {/* Create Custom Module */}
            <form onSubmit={handleCreateCustomModule} className="bg-white p-6 rounded-xl border border-slate-200 space-y-4 h-fit">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-brand-600" /> Add Custom Module
              </h2>
              <p className="text-xs text-slate-500">
                Register a new enterprise module on the platform so it can be assigned to companies.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Module Code</label>
                <input
                  required
                  value={customModCode}
                  onChange={(e) => setCustomModCode(e.target.value)}
                  placeholder="e.g. PAYROLL or CRM"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Module Name</label>
                <input
                  required
                  value={customModName}
                  onChange={(e) => setCustomModName(e.target.value)}
                  placeholder="e.g. Payroll & Benefits"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={customModDesc}
                  onChange={(e) => setCustomModDesc(e.target.value)}
                  placeholder="Describe the module capabilities..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customModDefault}
                  onChange={(e) => setCustomModDefault(e.target.checked)}
                />
                Enable by default for newly registered companies
              </label>
              <button
                type="submit"
                className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2 hover:bg-brand-700"
              >
                Create Custom Module
              </button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Entity</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700">{log.action}</td>
                  <td className="px-4 py-3 text-slate-700">{log.actorEmail || 'system'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{log.entityType}</td>
                  <td className="px-4 py-3 text-slate-600">{log.metadata}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
};
