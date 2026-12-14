import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Save,
  Trash2,
  Layers,
  CheckSquare,
  FileText,
  FormInput,
  Settings,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CompanyUser,
  Department,
  OnboardingDocumentConfig,
  OnboardingFormFieldConfig,
  OnboardingSettings,
  OnboardingStageConfig,
  OnboardingTemplateConfig,
  StageTaskConfig,
} from '../../types/platform';
import { DOCUMENT_CATEGORIES } from './onboardingUtils';

interface Props {
  departments: Department[];
  companyUsers: CompanyUser[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

type SettingsTab = 'stages' | 'tasks' | 'documents' | 'forms' | 'templates' | 'general';

export const OnboardingSettingsPanel: React.FC<Props> = ({ companyUsers, hasPerm, onNotify }) => {
  const [tab, setTab] = useState<SettingsTab>('stages');
  const [templates, setTemplates] = useState<OnboardingTemplateConfig[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [tplName, setTplName] = useState('');
  const [tplEmpType, setTplEmpType] = useState('FULL_TIME');
  const [tplDesc, setTplDesc] = useState('');

  const [stages, setStages] = useState<OnboardingStageConfig[]>([]);
  const [stageTasks, setStageTasks] = useState<StageTaskConfig[]>([]);
  const [docConfigs, setDocConfigs] = useState<OnboardingDocumentConfig[]>([]);
  const [formFields, setFormFields] = useState<OnboardingFormFieldConfig[]>([]);
  const [settings, setSettings] = useState<OnboardingSettings | null>(null);

  // Stage Form
  const [stageName, setStageName] = useState('');
  const [stageDesc, setStageDesc] = useState('');
  const [editingStageId, setEditingStageId] = useState<string | null>(null);

  // Stage Task Form
  const [taskStageFilter, setTaskStageFilter] = useState('');
  const [taskStageId, setTaskStageId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignedType, setTaskAssignedType] = useState('EMPLOYEE');
  const [taskAssignedUserId, setTaskAssignedUserId] = useState('');
  const [taskDueOffset, setTaskDueOffset] = useState('0');
  const [taskDueDateRule, setTaskDueDateRule] = useState('ON_JOINING');
  const [taskCustomDueDate, setTaskCustomDueDate] = useState('');
  const [taskExecutionMode, setTaskExecutionMode] = useState('PARALLEL');
  const [taskPrereqId, setTaskPrereqId] = useState('');
  const [taskMandatory, setTaskMandatory] = useState(true);
  const [taskApproval, setTaskApproval] = useState(false);

  // Document Requirement Form
  const [docCategory, setDocCategory] = useState('IDENTITY_PROOF');
  const [docName, setDocName] = useState('');
  const [docStageId, setDocStageId] = useState('');
  const [docUploadedBy, setDocUploadedBy] = useState('EMPLOYEE');
  const [docMandatory, setDocMandatory] = useState(true);
  const [docApproval, setDocApproval] = useState(true);

  // Form Field Config
  const [fieldSection, setFieldSection] = useState('Personal Information');
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState('TEXT');
  const [fieldOptions, setFieldOptions] = useState('');
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');
  const [fieldMandatory, setFieldMandatory] = useState(false);
  const [fieldStageId, setFieldStageId] = useState('');

  const canEdit = hasPerm('onboarding.settings.edit') || hasPerm('onboarding.settings.create');

  const load = useCallback(async () => {
    try {
      const tplId = selectedTemplateId || undefined;
      const [tpls, st, stTasks, dcs, ffs, s] = await Promise.all([
        platformApi.listOnboardingTemplateConfigs().catch(() => []),
        platformApi.listOnboardingStages(false, tplId),
        platformApi.listStageTaskConfigs(undefined, tplId),
        platformApi.listDocumentConfigs(tplId),
        platformApi.listOnboardingFormFields(false, tplId),
        platformApi.getOnboardingSettings(),
      ]);
      setTemplates(tpls);
      setStages(st);
      setStageTasks(stTasks);
      setDocConfigs(dcs);
      setFormFields(ffs);
      setSettings(s);
      if (st.length > 0 && (!taskStageId || !st.some((x) => x.id === taskStageId))) setTaskStageId(st[0].id);
      if (st.length > 0 && (!docStageId || !st.some((x) => x.id === docStageId))) setDocStageId(st[0].id);
      if (st.length > 0 && (!fieldStageId || !st.some((x) => x.id === fieldStageId))) setFieldStageId(st[0].id);
    } catch {
      onNotify('error', 'Failed to load onboarding settings');
    }
  }, [docStageId, fieldStageId, onNotify, selectedTemplateId, taskStageId]);

  useEffect(() => {
    void load();
  }, [load]);

  // A. Stage handlers
  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageName.trim()) return;
    try {
      if (editingStageId) {
        await platformApi.updateOnboardingStage(editingStageId, {
          name: stageName.trim(),
          description: stageDesc.trim() || undefined,
        });
        onNotify('success', 'Stage updated');
      } else {
        await platformApi.createOnboardingStage({
          name: stageName.trim(),
          description: stageDesc.trim() || undefined,
          templateId: selectedTemplateId || undefined,
        });
        onNotify('success', 'Stage added');
      }
      setStageName('');
      setStageDesc('');
      setEditingStageId(null);
      await load();
    } catch {
      onNotify('error', 'Failed to save onboarding stage');
    }
  };

  const handleMoveStage = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= stages.length) return;
    const next = [...stages];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setStages(next);
    await platformApi.reorderOnboardingStages(next.map((s) => s.id));
    onNotify('success', 'Stage sequence updated');
    await load();
  };

  const handleDeleteStage = async (stageId: string) => {
    try {
      await platformApi.deleteOnboardingStage(stageId);
      onNotify('success', 'Stage deleted');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Cannot delete stage');
    }
  };

  // B. Task handlers
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskStageId) return;
    try {
      await platformApi.createStageTaskConfig({
        stageId: taskStageId,
        title: taskTitle.trim(),
        description: taskDesc.trim() || undefined,
        assignedToType: taskAssignedType,
        assignedUserId: taskAssignedUserId || undefined,
        dueDaysOffset: Number(taskDueOffset || 0),
        dueDateRule: taskDueDateRule,
        customDueDate: taskDueDateRule === 'CUSTOM' && taskCustomDueDate ? taskCustomDueDate : undefined,
        executionMode: taskExecutionMode,
        prerequisiteTaskId: taskPrereqId || undefined,
        templateId: selectedTemplateId || undefined,
        mandatory: taskMandatory,
        requiresApproval: taskApproval,
      });
      setTaskTitle('');
      setTaskDesc('');
      setTaskPrereqId('');
      onNotify('success', 'Task added to stage');
      await load();
    } catch {
      onNotify('error', 'Failed to add stage task');
    }
  };

  // C. Document handlers
  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    try {
      await platformApi.createDocumentConfig({
        category: docCategory,
        documentName: docName.trim(),
        mandatory: docMandatory,
        verificationRequired: docApproval,
        stageId: docStageId || undefined,
        uploadedByRole: docUploadedBy,
        templateId: selectedTemplateId || undefined,
      } as Parameters<typeof platformApi.createDocumentConfig>[0]);
      setDocName('');
      onNotify('success', 'Document requirement added');
      await load();
    } catch {
      onNotify('error', 'Failed to add document requirement');
    }
  };

  // D. Form field handlers
  const handleCreateField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldLabel.trim() || !fieldSection.trim()) return;
    try {
      await platformApi.createOnboardingFormField({
        sectionName: fieldSection.trim(),
        fieldLabel: fieldLabel.trim(),
        fieldType,
        options: fieldType === 'DROPDOWN' ? fieldOptions.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
        placeholder: fieldPlaceholder.trim() || undefined,
        mandatory: fieldMandatory,
        stageId: fieldStageId || undefined,
        templateId: selectedTemplateId || undefined,
      });
      setFieldLabel('');
      setFieldOptions('');
      setFieldPlaceholder('');
      onNotify('success', 'Form field added');
      await load();
    } catch {
      onNotify('error', 'Failed to add form field');
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    try {
      const created = await platformApi.createOnboardingTemplateConfig({
        name: tplName.trim(),
        employmentType: tplEmpType || undefined,
        description: tplDesc.trim() || undefined,
      });
      setTplName('');
      setTplDesc('');
      setSelectedTemplateId(created.id);
      onNotify('success', `Template "${created.name}" created with default stages`);
      await load();
    } catch {
      onNotify('error', 'Failed to create template');
    }
  };

  const filteredTasks = taskStageFilter
    ? stageTasks.filter((t) => t.stageId === taskStageFilter)
    : stageTasks;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">
            Onboarding Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure onboarding stages, document requirements, tasks, custom fields, and templates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-600">Template:</span>
          <select
            value={selectedTemplateId}
            onChange={(e) => setSelectedTemplateId(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 bg-white font-medium text-slate-800"
          >
            <option value="">Company Default</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.employmentType ? `(${t.employmentType})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Clean Secondary Navigation */}
      <div className="border-b border-slate-200 bg-white rounded-t-xl px-4 pt-2 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {[
            { id: 'stages', label: `Stages (${stages.length})`, icon: <Layers className="h-4 w-4" /> },
            { id: 'documents', label: `Required Documents (${docConfigs.length})`, icon: <FileText className="h-4 w-4" /> },
            { id: 'tasks', label: `Tasks & Responsibilities (${stageTasks.length})`, icon: <CheckSquare className="h-4 w-4" /> },
            { id: 'forms', label: `Custom Fields (${formFields.length})`, icon: <FormInput className="h-4 w-4" /> },
            { id: 'templates', label: `Templates (${templates.length})`, icon: <Settings className="h-4 w-4" /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as SettingsTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap ${
                tab === item.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* A. Manage Onboarding Stages */}
      {tab === 'stages' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Manage Onboarding Stages</h3>
            <p className="text-xs text-slate-500">Add, edit, reorder, activate/deactivate, or delete unused onboarding stages.</p>
          </div>

          {canEdit && (
            <form onSubmit={(e) => void handleSaveStage(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <input
                required
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                placeholder="Stage Name (e.g. IT Setup)"
                className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 bg-white"
              />
              <input
                value={stageDesc}
                onChange={(e) => setStageDesc(e.target.value)}
                placeholder="Stage description..."
                className="sm:col-span-6 rounded-lg border border-slate-300 px-3 py-2 bg-white"
              />
              <div className="sm:col-span-2 flex gap-1.5">
                <button type="submit" className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">
                  <Plus className="h-3.5 w-3.5" /> {editingStageId ? 'Save' : 'Add'}
                </button>
                {editingStageId && (
                  <button
                    type="button"
                    onClick={() => { setEditingStageId(null); setStageName(''); setStageDesc(''); }}
                    className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          <div className="space-y-2">
            {stages.map((st, idx) => (
              <div key={st.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white text-xs">
                <div className="flex items-start gap-3 flex-1 min-w-[240px]">
                  <span className="h-6 w-6 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 flex items-center gap-2">
                      <span>{st.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${st.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {st.active ? 'Active' : 'Inactive'}
                      </span>
                      <span className="text-[11px] text-slate-400">({st.taskCount} tasks)</span>
                    </div>
                    {st.description && <p className="text-slate-500 mt-0.5">{st.description}</p>}
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={idx === 0} onClick={() => void handleMoveStage(idx, -1)} className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-30">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" disabled={idx === stages.length - 1} onClick={() => void handleMoveStage(idx, 1)} className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-30">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEditingStageId(st.id); setStageName(st.name); setStageDesc(st.description || ''); }}
                      className="px-2.5 py-1 rounded border border-slate-300 font-medium hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void platformApi.updateOnboardingStage(st.id, { name: st.name, active: !st.active }).then(load)}
                      className="px-2.5 py-1 rounded border border-slate-300 font-medium hover:bg-slate-50"
                    >
                      {st.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button type="button" onClick={() => void handleDeleteStage(st.id)} className="p-1.5 rounded text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* B. Manage Onboarding Tasks */}
      {tab === 'tasks' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Manage Stage Tasks</h3>
              <p className="text-xs text-slate-500">Configure default tasks provisioned for each onboarding stage.</p>
            </div>
            <select
              value={taskStageFilter}
              onChange={(e) => setTaskStageFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
            >
              <option value="">All Stages ({stageTasks.length})</option>
              {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          {canEdit && (
            <form onSubmit={(e) => void handleCreateTask(e)} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={taskStageId} onChange={(e) => setTaskStageId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <input required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Task Name *" className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
                <select value={taskAssignedType} onChange={(e) => setTaskAssignedType(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="EMPLOYEE">Assigned To: Employee</option>
                  <option value="HR">Assigned To: HR</option>
                  <option value="REPORTING_MANAGER">Assigned To: Reporting Manager</option>
                  <option value="IT_ADMIN">Assigned To: IT/Admin</option>
                  <option value="OTHER">Assigned To: Other User</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} placeholder="Task instructions / description..." className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
                <select value={taskAssignedUserId} onChange={(e) => setTaskAssignedUserId(e.target.value)} className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="">Default Owner (by Role)</option>
                  {companyUsers.map((u) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
                </select>
                <select value={taskExecutionMode} onChange={(e) => setTaskExecutionMode(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="PARALLEL">Execution: Parallel</option>
                  <option value="SEQUENTIAL">Execution: Sequential</option>
                </select>
                <select value={taskPrereqId} onChange={(e) => setTaskPrereqId(e.target.value)} className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="">No Prerequisite Task</option>
                  {stageTasks.map((st) => <option key={st.id} value={st.id}>After: {st.title}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <select value={taskDueDateRule} onChange={(e) => setTaskDueDateRule(e.target.value)} className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="BEFORE_JOINING">Due: Before Joining</option>
                  <option value="ON_JOINING">Due: On Joining Date</option>
                  <option value="AFTER_JOINING">Due: After Joining</option>
                  <option value="CUSTOM">Due: Custom Date</option>
                </select>
                {taskDueDateRule === 'CUSTOM' ? (
                  <input type="date" value={taskCustomDueDate} onChange={(e) => setTaskCustomDueDate(e.target.value)} className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white" />
                ) : (
                  <input type="number" min="0" value={taskDueOffset} onChange={(e) => setTaskDueOffset(e.target.value)} placeholder="Days offset" title="Days relative to joining date" className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white" />
                )}
                <label className="sm:col-span-2 flex items-center gap-1"><input type="checkbox" checked={taskMandatory} onChange={(e) => setTaskMandatory(e.target.checked)} /> Mandatory</label>
                <label className="sm:col-span-2 flex items-center gap-1"><input type="checkbox" checked={taskApproval} onChange={(e) => setTaskApproval(e.target.checked)} /> Approval</label>
                <button type="submit" className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">Add Task</button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {filteredTasks.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 flex items-center gap-2">
                    <span>{t.title}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">{t.stageName}</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">{t.assignedToType}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] ${t.executionMode === 'SEQUENTIAL' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {t.executionMode || 'PARALLEL'}
                    </span>
                    {!t.active && <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">Inactive</span>}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Rule: {t.dueDateRule || 'ON_JOINING'} ({t.dueDaysOffset}d) · {t.mandatory ? 'Mandatory' : 'Optional'} · {t.requiresApproval ? 'Approval Required' : 'No Approval'}
                    {t.prerequisiteTaskTitle ? ` · Prerequisite: ${t.prerequisiteTaskTitle}` : ''}
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void platformApi.updateStageTaskConfig(t.id, { title: t.title, active: !t.active }).then(load)}
                      className="px-2.5 py-1 rounded border border-slate-300 font-medium"
                    >
                      {t.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void platformApi.deleteStageTaskConfig(t.id).then(load)}
                      className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* C. Manage Required Documents */}
      {tab === 'documents' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Manage Required Documents</h3>
            <p className="text-xs text-slate-500">Configure document requirements per stage. Deactivating or deleting preserves previously uploaded employee documents.</p>
          </div>

          {canEdit && (
            <form onSubmit={(e) => void handleCreateDoc(e)} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
              <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                {DOCUMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <input required value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Document Name (e.g. PAN Card)" className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
              <select value={docStageId} onChange={(e) => setDocStageId(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={docUploadedBy} onChange={(e) => setDocUploadedBy(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                <option value="EMPLOYEE">Uploaded by: Employee</option>
                <option value="HR">Uploaded by: HR</option>
              </select>
              <label className="sm:col-span-1 flex items-center gap-1"><input type="checkbox" checked={docMandatory} onChange={(e) => setDocMandatory(e.target.checked)} /> Mandatory</label>
              <label className="sm:col-span-1 flex items-center gap-1"><input type="checkbox" checked={docApproval} onChange={(e) => setDocApproval(e.target.checked)} /> Verify</label>
              <button type="submit" className="sm:col-span-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">Add</button>
            </form>
          )}

          <div className="space-y-2">
            {docConfigs.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 flex items-center gap-2">
                    <span>{d.documentName}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">{d.stageName || d.stageCode || 'Any Stage'}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${d.mandatory ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                      {d.mandatory ? 'Mandatory' : 'Optional'}
                    </span>
                    {!d.active && <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">Inactive</span>}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Category: {d.category} · Uploader: {d.uploadedByRole || 'EMPLOYEE'} · {d.verificationRequired ? 'HR Approval Required' : 'No Approval Required'}
                  </div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void platformApi
                          .updateDocumentConfig(d.id, {
                            category: d.category,
                            documentName: d.documentName,
                            mandatory: d.mandatory,
                            verificationRequired: d.verificationRequired,
                            active: !d.active,
                            stageId: d.stageId,
                            uploadedByRole: d.uploadedByRole,
                          })
                          .then(load)
                      }
                      className="px-2.5 py-1 rounded border border-slate-300 font-medium"
                    >
                      {d.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button type="button" onClick={() => void platformApi.deleteDocumentConfig(d.id).then(load)} className="p-1.5 rounded text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* D. Manage Forms and Information Fields */}
      {tab === 'forms' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Manage Employee Information Forms & Fields</h3>
            <p className="text-xs text-slate-500">Configure custom employee data collection fields grouped by section and stage.</p>
          </div>

          {canEdit && (
            <form onSubmit={(e) => void handleCreateField(e)} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input required value={fieldSection} onChange={(e) => setFieldSection(e.target.value)} placeholder="Section (e.g. Personal Information)" className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
                <input required value={fieldLabel} onChange={(e) => setFieldLabel(e.target.value)} placeholder="Field Label *" className="rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
                <select value={fieldType} onChange={(e) => setFieldType(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  <option value="TEXT">Text</option>
                  <option value="NUMBER">Number</option>
                  <option value="DATE">Date</option>
                  <option value="DROPDOWN">Dropdown</option>
                  <option value="RADIO">Radio</option>
                  <option value="CHECKBOX">Checkbox</option>
                  <option value="EMAIL">Email</option>
                  <option value="PHONE">Phone</option>
                  <option value="FILE_UPLOAD">File Upload</option>
                  <option value="TEXTAREA">Text Area</option>
                </select>
                <select value={fieldStageId} onChange={(e) => setFieldStageId(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white">
                  {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input value={fieldPlaceholder} onChange={(e) => setFieldPlaceholder(e.target.value)} placeholder="Placeholder..." className="sm:col-span-5 rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
                {(fieldType === 'DROPDOWN' || fieldType === 'RADIO') && (
                  <input value={fieldOptions} onChange={(e) => setFieldOptions(e.target.value)} placeholder="Options (comma separated)" className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-1.5 bg-white" />
                )}
                <label className="sm:col-span-2 flex items-center gap-1.5"><input type="checkbox" checked={fieldMandatory} onChange={(e) => setFieldMandatory(e.target.checked)} /> Mandatory</label>
                <button type="submit" className="sm:col-span-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">Add</button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {formFields.map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 flex items-center gap-2">
                    <span>{f.fieldLabel}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">{f.sectionName}</span>
                    <span className="px-2 py-0.5 rounded bg-brand-50 text-brand-700 text-[10px]">{f.fieldType}</span>
                    {f.mandatory && <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px]">Mandatory</span>}
                    {!f.active && <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">Inactive</span>}
                  </div>
                  <div className="text-slate-400 font-mono text-[11px] mt-0.5">Key: {f.fieldKey} · Stage: {f.stageName || 'All'}</div>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void platformApi
                          .updateOnboardingFormField(f.id, {
                            sectionName: f.sectionName,
                            fieldLabel: f.fieldLabel,
                            active: !f.active,
                          })
                          .then(load)
                      }
                      className="px-2.5 py-1 rounded border border-slate-300 font-medium"
                    >
                      {f.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button type="button" onClick={() => void platformApi.deleteOnboardingFormField(f.id).then(load)} className="p-1.5 rounded text-rose-600 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* E. Onboarding Templates */}
      {tab === 'templates' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Onboarding Templates</h3>
            <p className="text-xs text-slate-500">
              Create separate templates for Full-Time Employees, Interns, Contract Employees, or Remote Employees. Select any template above to customize its stages, tasks, documents, and forms.
            </p>
          </div>
          {canEdit && (
            <form onSubmit={(e) => void handleCreateTemplate(e)} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
              <input
                required
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Template Name (e.g. Intern, Remote Employee)"
                className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              />
              <select
                value={tplEmpType}
                onChange={(e) => setTplEmpType(e.target.value)}
                className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
              >
                <option value="FULL_TIME">Full-Time</option>
                <option value="INTERN">Intern</option>
                <option value="CONTRACT">Contract</option>
                <option value="PART_TIME">Part-Time</option>
                <option value="REMOTE">Remote</option>
              </select>
              <input
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                placeholder="Description..."
                className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-1.5 bg-white"
              />
              <button type="submit" className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700">
                Create Template
              </button>
            </form>
          )}
          <div className="space-y-2">
            {templates.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No custom templates yet. Create one above to customize per employment type.</div>
            ) : (
              templates.map((tpl) => (
                <div key={tpl.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 flex items-center gap-2">
                      <span>{tpl.name}</span>
                      {tpl.employmentType && <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">{tpl.employmentType}</span>}
                      {!tpl.active && <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">Inactive</span>}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {tpl.stageCount} stages · {tpl.taskCount} tasks {tpl.description ? `· ${tpl.description}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setSelectedTemplateId(tpl.id); setTab('stages'); }}
                      className="px-2.5 py-1 rounded border border-brand-300 text-brand-700 font-semibold hover:bg-brand-50"
                    >
                      Configure Stages & Tasks
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void platformApi.deleteOnboardingTemplateConfig(tpl.id).then(load)}
                        className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* F. General Workflow & Notification Rules */}
      {tab === 'general' && settings && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void platformApi.updateOnboardingSettings(settings).then((res) => {
              setSettings(res);
              onNotify('success', 'Workflow settings saved');
            });
          }}
          className="bg-white p-5 rounded-xl border border-slate-200 space-y-4 text-sm"
        >
          <h3 className="text-sm font-bold text-slate-900">Workflow & Notification Rules</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={settings.autoStartOnOfferAccept} onChange={(e) => setSettings({ ...settings, autoStartOnOfferAccept: e.target.checked })} /> Auto-start onboarding on offer acceptance</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settings.allowActivationWithNonCriticalTasks} onChange={(e) => setSettings({ ...settings, allowActivationWithNonCriticalTasks: e.target.checked })} /> Allow activation with non-critical tasks pending</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settings.emailNotificationsEnabled} onChange={(e) => setSettings({ ...settings, emailNotificationsEnabled: e.target.checked })} /> Enable email notifications</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={settings.inAppNotificationsEnabled} onChange={(e) => setSettings({ ...settings, inAppNotificationsEnabled: e.target.checked })} /> Enable in-app notifications</label>
          </div>
          {canEdit && (
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700">
              <Save className="h-3.5 w-3.5" /> Save Workflow Rules
            </button>
          )}
        </form>
      )}
    </div>
  );
};
