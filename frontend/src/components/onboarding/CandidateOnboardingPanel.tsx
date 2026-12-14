import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Upload,
  Download,
  FileSignature,
  Save,
  AlertCircle,
  Check,
  Calendar,
  ExternalLink,
  GraduationCap,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  OnboardingFormFieldResponse,
  OnboardingStageConfig,
  SelfServiceOnboarding,
} from '../../types/platform';
import { getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const CandidateOnboardingPanel: React.FC<Props> = ({ onNotify }) => {
  const [items, setItems] = useState<SelfServiceOnboarding[]>([]);
  const [stages, setStages] = useState<OnboardingStageConfig[]>([]);
  const [formResponses, setFormResponses] = useState<OnboardingFormFieldResponse[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [activeStageId, setActiveStageId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [savingForm, setSavingForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, stageList] = await Promise.all([
        platformApi.getMyOnboardings(),
        platformApi.listOnboardingStages(true).catch(() => []),
      ]);
      setItems(res);
      setStages(stageList);
      if (res[0]) {
        const responses = await platformApi.getOnboardingFormResponses(res[0].record.id).catch(() => []);
        setFormResponses(responses);
        const valMap: Record<string, string> = {};
        responses.forEach((r) => {
          valMap[r.fieldKey] = r.value || '';
        });
        setFormValues(valMap);

        if (!activeStageId && stageList.length > 0) {
          const firstIncomplete = stageList.find((st) =>
            res[0].tasks.some(
              (t) => t.status !== 'COMPLETED' && (t.stageId === st.id || t.stageCode === st.code)
            )
          );
          setActiveStageId((firstIncomplete || stageList[0]).id);
        }
      }
    } catch {
      onNotify('error', 'Failed to load your onboarding portal');
    } finally {
      setLoading(false);
    }
  }, [activeStageId, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = items[0];
  const rec = current?.record;

  const activeStage = useMemo(
    () => stages.find((s) => s.id === activeStageId) || stages[0] || null,
    [stages, activeStageId]
  );

  const stageTasks = useMemo(() => {
    if (!current) return [];
    if (!activeStage) return current.tasks;
    return current.tasks.filter(
      (t) => t.stageId === activeStage.id || t.stageCode === activeStage.code || (!t.stageId && !t.stageCode && activeStage.sortOrder === 1)
    );
  }, [current, activeStage]);

  const stageDocs = useMemo(() => {
    if (!current) return [];
    if (!activeStage) return current.documents;
    return current.documents.filter(
      (d) => d.stageId === activeStage.id || d.stageCode === activeStage.code || (!d.stageId && !d.stageCode && activeStage.sortOrder === 1)
    );
  }, [current, activeStage]);

  const stageFormSections = useMemo(() => {
    const filtered = activeStage
      ? formResponses.filter(
          (f) => f.stageId === activeStage.id || f.stageCode === activeStage.code || (!f.stageId && !f.stageCode && activeStage.sortOrder === 1)
        )
      : formResponses;
    const grouped = new Map<string, OnboardingFormFieldResponse[]>();
    filtered.forEach((f) => {
      const list = grouped.get(f.sectionName) || [];
      list.push(f);
      grouped.set(f.sectionName, list);
    });
    return Array.from(grouped.entries());
  }, [formResponses, activeStage]);

  if (loading) {
    return (
      <div className="bg-white p-8 rounded-xl border border-slate-200 text-sm text-slate-500 text-center">
        Loading your onboarding workspace...
      </div>
    );
  }

  if (!current || !rec) {
    return (
      <div className="bg-white p-8 rounded-xl border border-slate-200 text-sm text-slate-500 text-center">
        You do not have an active onboarding record yet.
      </div>
    );
  }

  const completedTasksCount = current.tasks.filter((t) => t.status === 'COMPLETED').length;
  const pendingTasksCount = current.tasks.length - completedTasksCount;

  const handleTaskAction = async (taskId: string, status: 'IN_PROGRESS' | 'COMPLETED') => {
    try {
      await platformApi.updateMyOnboardingTaskStatus(taskId, status);
      onNotify('success', status === 'COMPLETED' ? 'Task completed!' : 'Task started');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Unable to update task');
    }
  };

  const handleUploadDoc = async (docId: string, file: File) => {
    try {
      await platformApi.uploadMyOnboardingDocument(rec.id, file, { documentId: docId });
      onNotify('success', 'Document uploaded for HR verification');
      await load();
    } catch {
      onNotify('error', 'Failed to upload document');
    }
  };

  const handleSaveForms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    try {
      const payload = Object.entries(formValues).map(([fieldKey, value]) => ({ fieldKey, value }));
      await platformApi.saveOnboardingFormResponses(rec.id, payload);
      onNotify('success', 'Information saved successfully');
      await load();
    } catch {
      onNotify('error', 'Failed to save form responses');
    } finally {
      setSavingForm(false);
    }
  };

  const handleSignAgreement = async (sigId: string) => {
    try {
      await platformApi.signMyAgreement(sigId, 'Authenticated employee acceptance');
      onNotify('success', 'Agreement signed successfully');
      await load();
    } catch {
      onNotify('error', 'Failed to sign agreement');
    }
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Summary Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              Welcome to Your Onboarding
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">
              Hello, {rec.candidateName}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {rec.positionTitle} · {rec.departmentName || 'Department Pending'} · Joining Date:{' '}
              <strong>{rec.startDate}</strong>
              {rec.employeeId && (
                <> · Employee ID: <span className="font-mono font-semibold text-slate-800">{rec.employeeId}</span></>
              )}
            </p>
          </div>

          <div className="flex items-center gap-4 bg-slate-50 px-4 py-3 rounded-xl border border-slate-200">
            <div>
              <div className="text-[11px] text-slate-500 font-medium">Overall Completion</div>
              <div className="text-2xl font-bold text-brand-600">{rec.progressPercent}%</div>
            </div>
            <div className="h-10 w-px bg-slate-200" />
              <div className="text-xs space-y-0.5">
                <div className="text-slate-700"><strong>{completedTasksCount}</strong> Completed</div>
                <div className="text-amber-700"><strong>{pendingTasksCount}</strong> Pending</div>
                <div className={rec.readyToStart ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                  {rec.readyToStart ? 'Ready to Start' : 'Pre-Joining In Progress'}
                </div>
              </div>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-brand-600 rounded-full transition-all" style={{ width: `${rec.progressPercent}%` }} />
        </div>
      </div>

      {/* Main Split: Vertical Stepper (Left) + Active Stage Workspace (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Vertical Stage Stepper */}
        <div className="lg:col-span-4 bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2 pb-1">
            Onboarding Stages
          </div>
          {stages.map((st, idx) => {
            const stTasks = current.tasks.filter((t) => t.stageId === st.id || t.stageCode === st.code);
            const stDocs = current.documents.filter((d) => d.stageId === st.id || d.stageCode === st.code);
            const allDone =
              (stTasks.length > 0 || stDocs.length > 0) &&
              stTasks.every((t) => t.status === 'COMPLETED') &&
              stDocs.every((d) => d.status === 'APPROVED' || d.status === 'UPLOADED');
            const isSelected = activeStage?.id === st.id;

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStageId(st.id)}
                className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-3 ${
                  isSelected
                    ? 'bg-brand-50/70 border-brand-400 shadow-sm'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                    allDone
                      ? 'bg-emerald-600 text-white'
                      : isSelected
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {allDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900">{st.name}</div>
                  {st.description && (
                    <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{st.description}</div>
                  )}
                  <div className="text-[10px] text-slate-400 mt-1">
                    {stTasks.filter((t) => t.status === 'COMPLETED').length}/{stTasks.length} tasks ·{' '}
                    {stDocs.filter((d) => d.hasFile).length}/{stDocs.length} docs
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Stage Details */}
        <div className="lg:col-span-8 space-y-5">
          {activeStage && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200">
              <div className="text-xs font-semibold text-brand-600 uppercase tracking-wider">
                Stage {activeStage.sortOrder}
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">{activeStage.name}</h3>
              {activeStage.description && (
                <p className="text-xs text-slate-600 mt-1">{activeStage.description}</p>
              )}
            </div>
          )}

          {/* Employee Tasks for this Stage */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">
              Your Tasks in This Stage ({stageTasks.length})
            </div>
            {stageTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No employee tasks assigned in this stage.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {stageTasks.map((task) => (
                  <div key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 text-sm">{task.title}</div>
                      {task.description && <p className="text-slate-600">{task.description}</p>}
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        {task.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Due: {task.dueDate}
                          </span>
                        )}
                        {task.approvalRequired && (
                          <span className="text-amber-700 font-medium">Requires HR/Manager approval</span>
                        )}
                        {task.blockedByPrerequisite && (
                          <span className="text-rose-600 font-medium">
                            Sequential: Complete "{task.dependsOnTaskTitle || 'prerequisite'}" first
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(task.status)}`}>
                        {task.status}
                      </span>
                      {task.status !== 'COMPLETED' && (
                        <button
                          type="button"
                          disabled={Boolean(task.blockedByPrerequisite)}
                          onClick={() => void handleTaskAction(task.id, 'COMPLETED')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Requested Documents for this Stage */}
          {stageDocs.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">
                Requested Documents ({stageDocs.length})
              </div>
              <div className="divide-y divide-slate-100">
                {stageDocs.map((doc) => (
                  <div key={doc.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 text-sm">{doc.documentName}</div>
                      <div className="text-slate-500 mt-0.5">
                        {doc.category} · {doc.fileName || 'Pending upload'}
                      </div>
                      {doc.rejectionReason && (
                        <div className="mt-1 inline-flex items-center gap-1 text-rose-600 font-medium">
                          <AlertCircle className="h-3.5 w-3.5" /> Rejected: {doc.rejectionReason}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(doc.status)}`}>
                        {doc.status}
                      </span>
                      {doc.hasFile && (
                        <button
                          type="button"
                          onClick={() =>
                            void platformApi
                              .downloadMyOnboardingDocument(doc.id)
                              .then((b) => triggerBlobDownload(b, doc.fileName || 'document.pdf'))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" /> View
                        </button>
                      )}
                      {doc.status !== 'APPROVED' && (
                        <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold cursor-pointer">
                          <Upload className="h-3.5 w-3.5" /> {doc.hasFile ? 'Re-upload' : 'Upload'}
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadDoc(doc.id, f);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Configurable Employee Information Forms for this Stage */}
          {stageFormSections.length > 0 && (
            <form onSubmit={(e) => void handleSaveForms(e)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-slate-900">Information Forms</h4>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> {savingForm ? 'Saving...' : 'Save Information'}
                </button>
              </div>

              {stageFormSections.map(([sectionName, fields]) => (
                <div key={sectionName} className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">{sectionName}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {fields.map((f) => {
                      const val = formValues[f.fieldKey] || '';
                      return (
                        <div key={f.fieldKey} className={f.fieldType === 'TEXTAREA' ? 'sm:col-span-2' : ''}>
                          <label className="block font-semibold text-slate-700 mb-1">
                            {f.fieldLabel} {f.mandatory && <span className="text-rose-500">*</span>}
                          </label>
                          {f.fieldType === 'TEXTAREA' ? (
                            <textarea
                              rows={2}
                              required={f.mandatory}
                              value={val}
                              placeholder={f.placeholder || ''}
                              onChange={(e) => setFormValues((p) => ({ ...p, [f.fieldKey]: e.target.value }))}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                            />
                          ) : f.fieldType === 'DROPDOWN' ? (
                            <select
                              required={f.mandatory}
                              value={val}
                              onChange={(e) => setFormValues((p) => ({ ...p, [f.fieldKey]: e.target.value }))}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                            >
                              <option value="">-- Select --</option>
                              {f.options.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          ) : f.fieldType === 'RADIO' ? (
                            <div className="flex flex-wrap gap-3 pt-1">
                              {f.options.map((o) => (
                                <label key={o} className="inline-flex items-center gap-1.5 text-xs">
                                  <input
                                    type="radio"
                                    name={f.fieldKey}
                                    value={o}
                                    checked={val === o}
                                    onChange={(e) => setFormValues((p) => ({ ...p, [f.fieldKey]: e.target.value }))}
                                  />
                                  {o}
                                </label>
                              ))}
                            </div>
                          ) : f.fieldType === 'CHECKBOX' ? (
                            <label className="inline-flex items-center gap-2 text-xs pt-1">
                              <input
                                type="checkbox"
                                checked={val === 'true'}
                                onChange={(e) => setFormValues((p) => ({ ...p, [f.fieldKey]: String(e.target.checked) }))}
                              />
                              <span>{f.placeholder || 'Yes / Confirmed'}</span>
                            </label>
                          ) : (
                            <input
                              type={
                                f.fieldType === 'DATE'
                                  ? 'date'
                                  : f.fieldType === 'NUMBER'
                                    ? 'number'
                                    : f.fieldType === 'EMAIL'
                                      ? 'email'
                                      : f.fieldType === 'PHONE'
                                        ? 'tel'
                                        : 'text'
                              }
                              required={f.mandatory}
                              value={val}
                              placeholder={f.placeholder || ''}
                              onChange={(e) => setFormValues((p) => ({ ...p, [f.fieldKey]: e.target.value }))}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </form>
          )}

          {/* Company Agreements & Policies */}
          {current.agreements.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900 flex items-center gap-2">
                <FileSignature className="h-4 w-4 text-brand-600" /> Company Agreements & Policies ({current.agreements.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.agreements.map((agr) => (
                  <div key={agr.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{agr.agreementTitle}</div>
                      <div className="text-slate-500">v{agr.agreementVersion} · {agr.agreementType}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(agr.status)}`}>
                        {agr.status}
                      </span>
                      {agr.status !== 'SIGNED' ? (
                        <button
                          type="button"
                          onClick={() => void handleSignAgreement(agr.id)}
                          className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                        >
                          Sign Agreement
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void platformApi
                              .downloadMyAgreement(agr.id)
                              .then((b: Blob) => triggerBlobDownload(b, `${agr.agreementTitle}_Signed.txt`))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                        >
                          Receipt
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Allocated Assets & Welcome Kit */}
          {current.assets && current.assets.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900">
                Allocated Assets & Welcome Kit ({current.assets.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.assets.map((asset) => (
                  <div key={asset.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {asset.assetType.replace(/_/g, ' ')} · {asset.assetName}
                      </div>
                      {asset.assetTag && <div className="text-slate-500">Tag / Size: {asset.assetTag}</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(asset.status)}`}>
                        {asset.status}
                      </span>
                      {asset.status === 'ALLOCATED' && (
                        <button
                          type="button"
                          onClick={() =>
                            void platformApi
                              .acknowledgeMyAsset(asset.id)
                              .then(() => {
                                onNotify('success', 'Item receipt acknowledged');
                                return load();
                              })
                              .catch(() => onNotify('error', 'Unable to acknowledge item'))
                          }
                          className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                        >
                          Acknowledge Receipt
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Orientation Sessions */}
          {current.orientationSessions && current.orientationSessions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-brand-600" />
                Orientation Sessions ({current.orientationSessions.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.orientationSessions.map((session) => {
                  const isUrl =
                    typeof session.meetingLink === 'string' &&
                    /^https?:\/\//i.test(session.meetingLink.trim());
                  return (
                    <div key={session.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-900">{session.title}</div>
                        <div className="text-slate-500">
                          {session.sessionType.replace(/_/g, ' ')}
                          {session.scheduledAt ? ` · ${new Date(session.scheduledAt).toLocaleString()}` : ''}
                          {session.coordinatorName ? ` · Coordinator: ${session.coordinatorName}` : ''}
                        </div>
                        {session.meetingLink && !isUrl && (
                          <div className="text-slate-600">Location / Details: {session.meetingLink}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(session.status)}`}>
                          {session.status.replace(/_/g, ' ')}
                        </span>
                        {session.meetingLink && isUrl && (
                          <a
                            href={session.meetingLink.trim()}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                          >
                            Join Session <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Assigned Training Modules */}
          {current.trainings && current.trainings.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-slate-900 flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-brand-600" />
                Training Modules ({current.trainings.length})
              </div>
              <div className="divide-y divide-slate-100">
                {current.trainings.map((tr) => {
                  const isUrl =
                    typeof tr.materialUrl === 'string' &&
                    /^https?:\/\//i.test(tr.materialUrl.trim());
                  return (
                    <div key={tr.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-900">{tr.title}</div>
                        <div className="text-slate-500">
                          {tr.dueDate ? `Due: ${tr.dueDate}` : 'No due date'}
                        </div>
                        {tr.materialUrl && !isUrl && (
                          <div className="text-slate-600">Material: {tr.materialUrl}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(tr.status)}`}>
                          {tr.status.replace(/_/g, ' ')}
                        </span>
                        {tr.materialUrl && isUrl && (
                          <a
                            href={tr.materialUrl.trim()}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700"
                          >
                            Open Material <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
