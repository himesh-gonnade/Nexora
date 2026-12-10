import React, { useMemo } from 'react';
import { CheckSquare, Square, Layers } from 'lucide-react';
import type { CompanyModule, Permission } from '../types/platform';

interface PermissionMatrixProps {
  permissions: Permission[];
  companyModules: CompanyModule[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  disabled?: boolean;
}

interface ModuleGroupMeta {
  code: string;
  label: string;
  order: number;
}

const MODULE_META: Record<string, ModuleGroupMeta> = {
  COMPANY: { code: 'COMPANY', label: 'Core Company Administration', order: 1 },
  HIRING: { code: 'HIRING', label: 'Hiring & Recruitment', order: 2 },
  ONBOARDING: { code: 'ONBOARDING', label: 'Employee Onboarding', order: 3 },
  FINANCE: { code: 'FINANCE', label: 'Finance Management', order: 4 },
  HARDWARE: { code: 'HARDWARE', label: 'Hardware & Asset Management', order: 5 },
};

const FEATURE_LABELS: Record<string, string> = {
  users: 'Users & Employees',
  roles: 'Roles & Permissions',
  modules: 'Module Configuration',
  departments: 'Departments',
  audit: 'Audit Logs',
  jobs: 'Job Openings',
  candidates: 'Candidates & Talent Pools',
  applications: 'Candidate Applications',
  interviews: 'Interviews',
  offers: 'Offer Letters',
  matching: 'AI Candidate Matching',
  dashboard: 'Onboarding Dashboard',
  hires: 'New Hires',
  documents: 'Document Verification',
  agreements: 'Agreements & E-Signatures',
  tasks: 'Onboarding Tasks',
  it: 'IT & Asset Allocation',
  payroll: 'Payroll & Bank Setup',
  orientation: 'Orientation & Training',
  settings: 'Onboarding Settings',
  reports: 'Onboarding Reports',
  records: 'Financial Records',
  assets: 'IT Hardware Assets',
};

function getFeatureKey(permCode: string): string {
  const parts = permCode.split('.');
  return parts.length >= 2 ? parts[1] : 'general';
}

function getActionLabel(perm: Permission): string {
  const parts = perm.code.split('.');
  const action = parts.length >= 3 ? parts[2] : perm.name;
  return perm.name || action.charAt(0).toUpperCase() + action.slice(1);
}

export const PermissionMatrix: React.FC<PermissionMatrixProps> = ({
  permissions,
  companyModules,
  selectedIds,
  onChange,
  disabled = false,
}) => {
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const moduleStatusMap = useMemo(() => {
    const map = new Map<string, boolean>();
    companyModules.forEach((m) => map.set(m.moduleCode, m.enabled));
    return map;
  }, [companyModules]);

  const groupedModules = useMemo(() => {
    const byCategory = new Map<string, Permission[]>();
    for (const p of permissions) {
      const cat = p.category || 'COMPANY';
      const list = byCategory.get(cat) || [];
      list.push(p);
      byCategory.set(cat, list);
    }

    return Array.from(byCategory.entries())
      .map(([category, perms]) => {
        const meta = MODULE_META[category] || { code: category, label: category, order: 99 };
        const featuresMap = new Map<string, Permission[]>();
        for (const perm of perms) {
          const fk = getFeatureKey(perm.code);
          const flist = featuresMap.get(fk) || [];
          flist.push(perm);
          featuresMap.set(fk, flist);
        }

        const features = Array.from(featuresMap.entries()).map(([key, fPerms]) => ({
          key,
          label: FEATURE_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1),
          permissions: fPerms,
        }));

        const isCore = category === 'COMPANY';
        const isAssigned = isCore || moduleStatusMap.has(category);
        const isEnabled = isCore || moduleStatusMap.get(category) === true;

        return {
          category,
          label: meta.label,
          order: meta.order,
          isCore,
          isAssigned,
          isEnabled,
          allPermIds: perms.map((p) => p.id),
          features,
        };
      })
      .sort((a, b) => a.order - b.order);
  }, [permissions, moduleStatusMap]);

  const togglePermission = (id: string) => {
    if (disabled) return;
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const toggleModuleAll = (permIds: string[]) => {
    if (disabled) return;
    const allSelected = permIds.every((id) => selectedSet.has(id));
    if (allSelected) {
      const removeSet = new Set(permIds);
      onChange(selectedIds.filter((id) => !removeSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      permIds.forEach((id) => next.add(id));
      onChange(Array.from(next));
    }
  };

  return (
    <div className="space-y-4">
      {groupedModules.map((mod) => {
        const selectedCount = mod.allPermIds.filter((id) => selectedSet.has(id)).length;
        const allSelected = selectedCount > 0 && selectedCount === mod.allPermIds.length;

        return (
          <div
            key={mod.category}
            className="rounded-xl border border-slate-200 bg-white overflow-hidden"
          >
            {/* Module Header */}
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-brand-600" />
                <span className="font-semibold text-sm text-slate-900">{mod.label}</span>
                {!mod.isCore && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      !mod.isAssigned
                        ? 'bg-slate-200 text-slate-600'
                        : mod.isEnabled
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {!mod.isAssigned ? 'Not Assigned' : mod.isEnabled ? 'Module Active' : 'Module Disabled'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  {selectedCount} / {mod.allPermIds.length} actions
                </span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => toggleModuleAll(mod.allPermIds)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
                  >
                    {allSelected ? (
                      <>
                        <CheckSquare className="h-3.5 w-3.5" /> Unselect All
                      </>
                    ) : (
                      <>
                        <Square className="h-3.5 w-3.5" /> Select All
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Features & Actions Grid */}
            <div className="divide-y divide-slate-100">
              {mod.features.map((feat) => (
                <div
                  key={`${mod.category}-${feat.key}`}
                  className="px-4 py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
                >
                  <div className="md:col-span-4">
                    <div className="text-sm font-medium text-slate-800">{feat.label}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{mod.category.toLowerCase()}.{feat.key}</div>
                  </div>
                  <div className="md:col-span-8 flex flex-wrap gap-2.5">
                    {feat.permissions.map((perm) => {
                      const checked = selectedSet.has(perm.id);
                      return (
                        <label
                          key={perm.id}
                          title={perm.description || perm.code}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                            disabled ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            checked
                              ? 'border-brand-500 bg-brand-50 text-brand-800'
                              : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={checked}
                            onChange={() => togglePermission(perm.id)}
                            className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                          />
                          <span>{getActionLabel(perm)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
