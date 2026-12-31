import React, { useCallback, useEffect, useState } from 'react';
import { Users, Shield, Building, Layers, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { AppShell, type ToastMessage } from '../components/AppShell';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { ScrollableTableWrapper } from '../components/common/ScrollableTableWrapper';
import { PermissionMatrix } from '../components/PermissionMatrix';
import { platformApi } from '../api/platformApi';
import type {
  AuditLog,
  Company,
  CompanyModule,
  CompanyUser,
  Department,
  Permission,
  Role,
} from '../types/platform';

export const CompanyAdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState('users');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [profile, setProfile] = useState<Company | null>(null);
  const [users, setUsers] = useState<CompanyUser[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [modules, setModules] = useState<CompanyModule[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Invite user form
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteDeptId, setInviteDeptId] = useState('');

  // Create / Edit Role state
  const [isCreatingRole, setIsCreatingRole] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [editingPermIds, setEditingPermIds] = useState<string[]>([]);
  const [deletingRole, setDeletingRole] = useState<Role | null>(null);
  const [busyDeleteRole, setBusyDeleteRole] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [rolePermIds, setRolePermIds] = useState<string[]>([]);

  // Create Dept form & selected department
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [p, u, d, r, perms, mods, logs] = await Promise.all([
        platformApi.getCompanyProfile(),
        platformApi.listCompanyUsers(),
        platformApi.listDepartments(),
        platformApi.listCompanyRoles(),
        platformApi.listCompanyPermissions(),
        platformApi.listOwnCompanyModules(),
        platformApi.getCompanyAuditLogs(),
      ]);
      setProfile(p);
      setUsers(u);
      setDepartments(d);
      setRoles(r);
      setPermissions(perms);
      setModules(mods);
      setAuditLogs(logs);
      if (r.length > 0) {
        setInviteRoleId((prev) => prev || r[0].id);
        setSelectedRoleId((prev) => {
          const targetId = prev && r.some((role) => role.id === prev) ? prev : r[0].id;
          const targetRole = r.find((role) => role.id === targetId);
          if (targetRole) {
            setEditingPermIds(targetRole.permissions.map((p) => p.id));
          }
          return targetId;
        });
      }
    } catch {
      setToast({ type: 'error', text: 'Failed to load company workspace data' });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.inviteCompanyUser({
        fullName: inviteName,
        email: inviteEmail,
        password: invitePassword,
        departmentId: inviteDeptId || undefined,
        roleIds: inviteRoleId ? [inviteRoleId] : undefined,
      });
      setInviteName('');
      setInviteEmail('');
      setInvitePassword('');
      setToast({ type: 'success', text: 'User invited to company' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to invite user' });
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await platformApi.createRole({
        name: roleName,
        description: roleDesc,
        permissionIds: rolePermIds,
      });
      setRoleName('');
      setRoleDesc('');
      setRolePermIds([]);
      setIsCreatingRole(false);
      setSelectedRoleId(created.id);
      setEditingPermIds(created.permissions.map((p) => p.id));
      setToast({ type: 'success', text: `Role "${created.name}" created with structured permissions` });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to create role' });
    }
  };

  const handleSelectRole = (role: Role) => {
    setIsCreatingRole(false);
    setSelectedRoleId(role.id);
    setEditingPermIds(role.permissions.map((p) => p.id));
  };

  const handleSaveRolePermissions = async () => {
    if (!selectedRoleId) return;
    try {
      await platformApi.updateRolePermissions(selectedRoleId, editingPermIds);
      setToast({ type: 'success', text: 'Role permissions saved successfully' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to update role permissions' });
    }
  };

  const handleDeleteRole = async (roleId: string) => {
    try {
      await platformApi.deleteRole(roleId);
      setSelectedRoleId(null);
      setToast({ type: 'success', text: 'Custom role deleted' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to delete role' });
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createDepartment({ name: deptName, code: deptCode });
      setDeptName('');
      setDeptCode('');
      setToast({ type: 'success', text: 'Department created' });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to create department' });
    }
  };

  const handleToggleModule = async (cm: CompanyModule) => {
    try {
      await platformApi.updateOwnCompanyModuleStatus(cm.id, !cm.enabled);
      setToast({ type: 'success', text: `${cm.moduleName} ${!cm.enabled ? 'enabled' : 'disabled'}` });
      await loadData();
    } catch {
      setToast({ type: 'error', text: 'Failed to update module status' });
    }
  };

  // Group users by role code for role-wise display
  const usersByRole = roles.map((role) => ({
    role,
    members: users.filter((u) => u.roles.includes(role.code)),
  }));
  const unassignedRoleUsers = users.filter((u) => u.roles.length === 0);

  const selectedDept = departments.find((d) => d.id === selectedDeptId) || null;
  const selectedDeptUsers = selectedDeptId ? users.filter((u) => u.departmentId === selectedDeptId) : [];

  return (
    <AppShell
      title={profile ? `${profile.name} — Admin Console` : 'Company Admin Console'}
      subtitle="Manage users, custom roles, permissions, departments, and company modules"
      navItems={[
        { id: 'users', label: 'Company Users', icon: <Users className="h-4 w-4" /> },
        { id: 'roles', label: 'Roles & Permissions', icon: <Shield className="h-4 w-4" /> },
        { id: 'departments', label: 'Departments', icon: <Building className="h-4 w-4" /> },
        { id: 'modules', label: 'Modules', icon: <Layers className="h-4 w-4" /> },
        { id: 'audit', label: 'Audit Logs', icon: <FileText className="h-4 w-4" /> },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase">Company Users</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{users.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase">Active Modules</div>
          <div className="mt-1 text-2xl font-bold text-brand-600">{modules.filter((m) => m.enabled).length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase">Company Roles</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{roles.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-xs text-slate-500 uppercase">Departments</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{departments.length}</div>
        </div>
      </div>

      {activeTab === 'users' && (
        <div className="space-y-6">
          <form onSubmit={handleInviteUser} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-brand-600" /> Invite Company User / Employee
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <input
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Full Name"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="password"
                minLength={8}
                value={invitePassword}
                onChange={(e) => setInvitePassword(e.target.value)}
                placeholder="Password"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={inviteRoleId}
                onChange={(e) => setInviteRoleId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                value={inviteDeptId}
                onChange={(e) => setInviteDeptId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">No Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2 hover:bg-brand-700"
            >
              Invite User
            </button>
          </form>

          {/* Role-wise Users Display */}
          <div className="space-y-4">
            {usersByRole.map(({ role, members }) => (
              <div key={role.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-900 text-sm">{role.name}</span>
                    <span className="ml-2 text-xs font-mono text-slate-500">({role.code})</span>
                  </div>
                  <span className="text-xs font-medium text-slate-600">
                    {members.length} {members.length === 1 ? 'user' : 'users'}
                  </span>
                </div>
                {members.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-slate-400">No users assigned to this role.</div>
                ) : (
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2 font-medium">Employee</th>
                        <th className="px-4 py-2 font-medium">Email</th>
                        <th className="px-4 py-2 font-medium">Department</th>
                        <th className="px-4 py-2 font-medium">Reporting Manager</th>
                        <th className="px-4 py-2 font-medium">Status</th>
                        <th className="px-4 py-2 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {members.map((u) => (
                        <tr key={`${role.id}-${u.membershipId}`}>
                          <td className="px-4 py-2.5">
                            <div className="font-medium text-slate-900 flex items-center gap-1.5">
                              <span>{u.fullName}</span>
                              {u.employeeId && (
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  {u.employeeId}
                                </span>
                              )}
                            </div>
                            {u.designation && <div className="text-xs text-slate-500">{u.designation}</div>}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                          <td className="px-4 py-2.5">
                            <select
                              value={u.departmentId || ''}
                              onChange={(e) => {
                                const deptId = e.target.value;
                                if (!deptId) return;
                                void platformApi
                                  .updateCompanyUser(u.membershipId, { departmentId: deptId })
                                  .then(() => {
                                    setToast({ type: 'success', text: 'Department updated' });
                                    void loadData();
                                  })
                                  .catch(() => setToast({ type: 'error', text: 'Failed to update department' }));
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-xs bg-white text-slate-700"
                            >
                              <option value="">{u.departmentName || '— Unassigned —'}</option>
                              {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value={u.reportingManagerId || ''}
                              onChange={(e) => {
                                const mgrId = e.target.value;
                                if (!mgrId) return;
                                void platformApi
                                  .updateCompanyUser(u.membershipId, { reportingManagerId: mgrId })
                                  .then(() => {
                                    setToast({ type: 'success', text: 'Reporting manager updated' });
                                    void loadData();
                                  })
                                  .catch(() => setToast({ type: 'error', text: 'Failed to update reporting manager' }));
                              }}
                              className="rounded border border-slate-200 px-2 py-1 text-xs bg-white text-slate-700"
                            >
                              <option value="">{u.reportingManagerName || '— Unassigned —'}</option>
                              {users
                                .filter((cand) => cand.userId !== u.userId)
                                .map((cand) => (
                                  <option key={cand.userId} value={cand.userId}>
                                    {cand.fullName}
                                  </option>
                                ))}
                            </select>
                          </td>
                          <td className="px-4 py-2.5 text-xs font-semibold">
                            <div>{u.status}</div>
                            {u.accountActivationStatus && u.accountActivationStatus !== 'ACTIVATED' && (
                              <div className="text-[10px] text-amber-700">{u.accountActivationStatus}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              onClick={() =>
                                void platformApi
                                  .updateCompanyUserStatus(
                                    u.membershipId,
                                    u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
                                  )
                                  .then(loadData)
                              }
                              className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200"
                            >
                              {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}

            {unassignedRoleUsers.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-700">
                  Unassigned Role ({unassignedRoleUsers.length})
                </div>
                <div className="divide-y divide-slate-100">
                  {unassignedRoleUsers.map((u) => (
                    <div key={u.membershipId} className="px-4 py-2.5 text-sm flex justify-between">
                      <span>
                        {u.fullName} ({u.email})
                      </span>
                      <span className="text-xs font-semibold">{u.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Role List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Company Roles ({roles.length})</h2>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingRole(true);
                    setRoleName('');
                    setRoleDesc('');
                    setRolePermIds([]);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-3.5 w-3.5" /> New Role
                </button>
              </div>

              <div className="space-y-2">
                {roles.map((r) => {
                  const isActive = !isCreatingRole && selectedRoleId === r.id;
                  const assignedUserCount = users.filter((u) => u.roles.includes(r.code)).length;
                  return (
                    <button
                      type="button"
                      key={r.id}
                      onClick={() => handleSelectRole(r)}
                      className={`w-full text-left p-3.5 rounded-xl border transition ${
                        isActive
                          ? 'border-brand-600 bg-brand-50/60 ring-1 ring-brand-500'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900">{r.name}</span>
                        {r.system ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">System</span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-100 text-brand-700">Custom</span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-slate-400 mt-0.5">{r.code}</div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100">
                        <span>{assignedUserCount} user{assignedUserCount === 1 ? '' : 's'}</span>
                        <span>{r.permissions.length} permissions</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Structured Module -> Feature -> Action Matrix */}
          <div className="lg:col-span-8">
            {isCreatingRole ? (
              <form onSubmit={handleCreateRole} className="space-y-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-900">Create New Role</h2>
                    <button
                      type="button"
                      onClick={() => setIsCreatingRole(false)}
                      className="text-xs text-slate-500 hover:text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      required
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      placeholder="Role Name (e.g. Employee, Technical Recruiter)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      value={roleDesc}
                      onChange={(e) => setRoleDesc(e.target.value)}
                      placeholder="Role Description"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <PermissionMatrix
                  permissions={permissions}
                  companyModules={modules}
                  selectedIds={rolePermIds}
                  onChange={setRolePermIds}
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-600 text-white text-sm font-semibold px-5 py-2.5 hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" /> Create Role with Selected Permissions
                  </button>
                </div>
              </form>
            ) : (
              (() => {
                const activeRole = roles.find((r) => r.id === selectedRoleId);
                if (!activeRole) {
                  return (
                    <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-500">
                      Select a role on the left or click &ldquo;New Role&rdquo; to configure module permissions.
                    </div>
                  );
                }

                const isCompanyAdminSystem = activeRole.system && activeRole.code === 'COMPANY_ADMIN';
                const roleUsers = users.filter((u) => u.roles.includes(activeRole.code));

                return (
                  <div className="space-y-4">
                    <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-base font-semibold text-slate-900">{activeRole.name}</h2>
                            <span className="text-xs font-mono text-slate-400">({activeRole.code})</span>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${activeRole.system ? 'bg-slate-100 text-slate-600' : 'bg-brand-100 text-brand-700'}`}>
                              {activeRole.system ? 'System Role' : 'Custom Role'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {activeRole.description || 'Configure module and feature-level actions for this role.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {!activeRole.system && (
                            <button
                              type="button"
                              onClick={() => setDeletingRole(activeRole)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete Role
                            </button>
                          )}
                          {!isCompanyAdminSystem && (
                            <button
                              type="button"
                              onClick={() => void handleSaveRolePermissions()}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                            >
                              <Save className="h-3.5 w-3.5" /> Save Permissions
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Assigned Users Summary */}
                      <div className="pt-3 border-t border-slate-100">
                        <div className="text-xs font-semibold text-slate-700 mb-2">
                          Assigned Users ({roleUsers.length})
                        </div>
                        {roleUsers.length === 0 ? (
                          <p className="text-xs text-slate-400">No users currently assigned to this role.</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {roleUsers.map((u) => (
                              <div
                                key={u.membershipId}
                                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                              >
                                <span className="font-medium text-slate-800">{u.fullName}</span>
                                <span className="text-slate-400">({u.email})</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <PermissionMatrix
                      permissions={permissions}
                      companyModules={modules}
                      selectedIds={editingPermIds}
                      onChange={setEditingPermIds}
                      disabled={isCompanyAdminSystem}
                    />
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {activeTab === 'departments' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateDept} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-3">
            <input
              required
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="Department Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value)}
              placeholder="Code (e.g. ENG)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-brand-600 text-white text-sm font-semibold px-4 py-2">
              Add Department
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {departments.map((d) => {
              const deptCount = users.filter((u) => u.departmentId === d.id).length;
              const isSelected = selectedDeptId === d.id;
              return (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => setSelectedDeptId(isSelected ? null : d.id)}
                  className={`text-left bg-white p-4 rounded-xl border transition ${
                    isSelected ? 'border-brand-600 ring-2 ring-brand-500/20' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-slate-900">{d.name}</div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {deptCount} {deptCount === 1 ? 'user' : 'users'}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 mt-1">{d.code}</div>
                  <div className="text-[11px] text-brand-600 mt-2">
                    {isSelected ? 'Click to hide users' : 'Click to view users'}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDept && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Users in {selectedDept.name} ({selectedDept.code})
                </h3>
                <span className="text-xs text-slate-500">{selectedDeptUsers.length} members</span>
              </div>
              {selectedDeptUsers.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">No users are currently assigned to this department.</div>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-2 font-medium">Name</th>
                      <th className="px-4 py-2 font-medium">Email</th>
                      <th className="px-4 py-2 font-medium">Roles</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedDeptUsers.map((u) => (
                      <tr key={u.membershipId}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{u.fullName}</td>
                        <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-brand-700">{u.roles.join(', ')}</td>
                        <td className="px-4 py-2.5 text-xs font-semibold">{u.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'modules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modules.map((m) => (
            <div key={m.id} className="bg-white p-5 rounded-xl border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900">{m.moduleName}</div>
                <div className="text-xs text-slate-500">{m.description}</div>
              </div>
              <button
                onClick={() => void handleToggleModule(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  m.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {m.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'audit' && (
        <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Details</th>
                <th className="px-4 py-3 font-medium">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700">{log.action}</td>
                  <td className="px-4 py-3 text-slate-700">{log.actorEmail}</td>
                  <td className="px-4 py-3 text-slate-600">{log.metadata}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollableTableWrapper>
      )}

      <ConfirmDeleteModal
        open={Boolean(deletingRole)}
        title="Delete Custom Role"
        message={`Are you sure you want to delete the custom role "${deletingRole?.name}" (${deletingRole?.code})? Users assigned to this role will lose its permissions.`}
        confirmLabel="Confirm Delete"
        busy={busyDeleteRole}
        onCancel={() => setDeletingRole(null)}
        onConfirm={async () => {
          if (!deletingRole) return;
          setBusyDeleteRole(true);
          try {
            await handleDeleteRole(deletingRole.id);
            setDeletingRole(null);
          } finally {
            setBusyDeleteRole(false);
          }
        }}
      />
    </AppShell>
  );
};
