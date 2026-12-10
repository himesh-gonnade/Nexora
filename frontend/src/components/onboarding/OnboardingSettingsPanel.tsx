import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Plus, Save, Trash2 } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CompanyUser,
  Department,
  EmploymentType,
  OnboardingDepartment,
  OnboardingDocumentConfig,
  OnboardingLifecycleStage,
  OnboardingSettings,
  OnboardingTemplate,
  TaskPriority,
} from '../../types/platform';
import { DOCUMENT_CATEGORIES } from './onboardingUtils';

interface Props {
  departments: Department[];
  companyUsers: CompanyUser[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const OnboardingSettingsPanel: React.FC<Props> = ({ departments, companyUsers, hasPerm, onNotify }) => {
  const [settings, setSettings] = useState<OnboardingSettings | null>(null);
  const [templates, setTemplates] = useState<OnboardingTemplate[]>([]);
  const [docConfigs, setDocConfigs] = useState<OnboardingDocumentConfig[]>([]);

  // New template state
  const [tplName, setTplName] = useState('');
  const [tplDeptId, setTplDeptId] = useState('');
  const [tplDesignation, setTplDesignation] = useState('');
  const [tplEmpType, setTplEmpType] = useState<EmploymentType | ''>('');
  const [tplDefault, setTplDefault] = useState(false);
  const [tplTaskTitle, setTplTaskTitle] = useState('');
  const [tplTaskDept, setTplTaskDept] = useState<OnboardingDepartment>('HR');

  // New doc config state
  const [docCategory, setDocCategory] = useState('IDENTITY_PROOF');
  const [docName, setDocName] = useState('');
  const [docMandatory, setDocMandatory] = useState(true);

  const load = useCallback(async () => {
    try {
      const [s, tpls, dcs] = await Promise.all([
        platformApi.getOnboardingSettings(),
        platformApi.listOnboardingTemplates(),
        platformApi.listDocumentConfigs(),
      ]);
      setSettings(s);
      setTemplates(tpls);
      setDocConfigs(dcs);
    } catch {
      onNotify('error', 'Failed to load onboarding settings');
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      setSettings(await platformApi.updateOnboardingSettings(settings));
      onNotify('success', 'Onboarding workflow & notification settings saved');
    } catch {
      onNotify('error', 'Failed to save settings');
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createOnboardingTemplate({
        name: tplName,
        departmentId: tplDeptId || undefined,
        designation: tplDesignation || undefined,
        employmentType: (tplEmpType as EmploymentType) || undefined,
        defaultTemplate: tplDefault,
        tasks: tplTaskTitle.trim()
          ? [{
              title: tplTaskTitle.trim(),
              assignedDepartment: tplTaskDept,
              priority: 'MEDIUM' as TaskPriority,
              dueDaysOffset: 0,
              approvalRequired: false,
              stage: 'PRE_JOINING' as OnboardingLifecycleStage,
              sortOrder: 1,
            }]
          : [],
      });
      setTplName('');
      setTplDesignation('');
      setTplTaskTitle('');
      onNotify('success', 'Onboarding template created');
      await load();
    } catch {
      onNotify('error', 'Failed to create template');
    }
  };

  const handleCreateDocConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createDocumentConfig({
        category: docCategory,
        documentName: docName,
        mandatory: docMandatory,
        verificationRequired: true,
      });
      setDocName('');
      onNotify('success', 'Document configuration added');
      await load();
    } catch {
      onNotify('error', 'Failed to add document configuration');
    }
  };

  return (
    <div className="space-y-6">
      {settings && (
        <form onSubmit={(e) => void handleSaveSettings(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Workflow, Notification & Default Owner Configuration</h3>
            {hasPerm('onboarding.settings.edit') && (
              <button type="submit" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
                <Save className="h-3.5 w-3.5" /> Save Settings
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.autoStartOnOfferAccept} onChange={(e) => setSettings({ ...settings, autoStartOnOfferAccept: e.target.checked })} />
              Auto-start onboarding on offer acceptance
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.allowActivationWithNonCriticalTasks} onChange={(e) => setSettings({ ...settings, allowActivationWithNonCriticalTasks: e.target.checked })} />
              Allow Core HR activation with non-critical tasks pending
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.emailNotificationsEnabled} onChange={(e) => setSettings({ ...settings, emailNotificationsEnabled: e.target.checked })} />
              Email notifications enabled
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.inAppNotificationsEnabled} onChange={(e) => setSettings({ ...settings, inAppNotificationsEnabled: e.target.checked })} />
              In-app notifications enabled
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.taskAssignmentAlerts} onChange={(e) => setSettings({ ...settings, taskAssignmentAlerts: e.target.checked })} />
              Task assignment alerts
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={settings.overdueNotifications} onChange={(e) => setSettings({ ...settings, overdueNotifications: e.target.checked })} />
              Overdue task notifications
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Default HR Owner</label>
              <select value={settings.defaultHrOwnerId || ''} onChange={(e) => setSettings({ ...settings, defaultHrOwnerId: e.target.value || undefined })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white text-xs">
                <option value="">None</option>
                {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Default IT Owner</label>
              <select value={settings.defaultItOwnerId || ''} onChange={(e) => setSettings({ ...settings, defaultItOwnerId: e.target.value || undefined })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white text-xs">
                <option value="">None</option>
                {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Default Finance Owner</label>
              <select value={settings.defaultFinanceOwnerId || ''} onChange={(e) => setSettings({ ...settings, defaultFinanceOwnerId: e.target.value || undefined })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white text-xs">
                <option value="">None</option>
                {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">E-Signature Provider</label>
              <select value={settings.eSignatureProvider} onChange={(e) => setSettings({ ...settings, eSignatureProvider: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white text-xs">
                <option value="INTERNAL_ESIGN_READY">Nexora E-Sign Ready</option>
                <option value="DOCUSIGN_ADAPTER">DocuSign Adapter</option>
                <option value="ADOBE_SIGN_ADAPTER">Adobe Sign Adapter</option>
              </select>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Onboarding Templates</h3>
          {hasPerm('onboarding.settings.create') && (
            <form onSubmit={(e) => void handleCreateTemplate(e)} className="space-y-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="grid grid-cols-2 gap-2">
                <input required value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Template Name" className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white" />
                <select value={tplDeptId} onChange={(e) => setTplDeptId(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
                  <option value="">Any Department</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                <input value={tplDesignation} onChange={(e) => setTplDesignation(e.target.value)} placeholder="Target Designation (optional)" className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white" />
                <select value={tplEmpType} onChange={(e) => setTplEmpType(e.target.value as EmploymentType | '')} className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
                  <option value="">Any Employment Type</option>
                  <option value="FULL_TIME">Full Time</option>
                  <option value="PART_TIME">Part Time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERNSHIP">Internship</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={tplTaskTitle} onChange={(e) => setTplTaskTitle(e.target.value)} placeholder="Initial task title (optional)" className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white" />
                <select value={tplTaskDept} onChange={(e) => setTplTaskDept(e.target.value as OnboardingDepartment)} className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
                  <option value="HR">HR</option>
                  <option value="IT">IT</option>
                  <option value="FINANCE">Finance</option>
                  <option value="REPORTING_MANAGER">Reporting Manager</option>
                </select>
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs text-slate-700">
                  <input type="checkbox" checked={tplDefault} onChange={(e) => setTplDefault(e.target.checked)} />
                  Set as company default
                </label>
                <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-brand-600 text-white text-xs font-medium">
                  <Plus className="h-3.5 w-3.5" /> Create Template
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {templates.map((t) => (
              <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    {t.name} {t.defaultTemplate && <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px]">Default</span>}
                  </div>
                  <div className="text-slate-500">
                    {t.departmentName || 'All Depts'} · {t.tasks.length} tasks
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {hasPerm('onboarding.settings.create') && (
                    <button onClick={() => void platformApi.duplicateOnboardingTemplate(t.id).then(load)} className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50" title="Duplicate">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {hasPerm('onboarding.settings.delete') && (
                    <button onClick={() => void platformApi.deleteOnboardingTemplate(t.id).then(load)} className="p-1.5 rounded text-rose-600 hover:bg-rose-50" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Document Verification Configuration</h3>
          {hasPerm('onboarding.settings.create') && (
            <form onSubmit={(e) => void handleCreateDocConfig(e)} className="flex flex-wrap gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white">
                {DOCUMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <input required value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Document Name" className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white flex-1" />
              <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={docMandatory} onChange={(e) => setDocMandatory(e.target.checked)} />
                Mandatory
              </label>
              <button type="submit" className="px-3 py-1.5 rounded bg-brand-600 text-white text-xs font-medium">Add</button>
            </form>
          )}
          <div className="space-y-2">
            {docConfigs.map((dc) => (
              <div key={dc.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs">
                <div>
                  <div className="font-medium text-slate-900">{dc.documentName}</div>
                  <div className="text-slate-500">{dc.category.replace(/_/g, ' ')} · {dc.mandatory ? 'Mandatory' : 'Optional'}</div>
                </div>
                {hasPerm('onboarding.settings.delete') && (
                  <button onClick={() => void platformApi.deleteDocumentConfig(dc.id).then(load)} className="text-rose-600 p-1">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
