import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Columns3, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type {
  CandidateFieldDefinition,
  CandidateFieldType,
  CandidateTableColumnConfig,
} from '../../types/platform';

export const DEFAULT_CANDIDATE_COLUMNS: CandidateTableColumnConfig[] = [
  { key: 'candidateName', label: 'Candidate Name', visible: true, order: 0, custom: false },
  { key: 'contact', label: 'Contact', visible: true, order: 1, custom: false },
  { key: 'location', label: 'Location', visible: true, order: 2, custom: false },
  { key: 'experience', label: 'Experience (Relevant)', visible: true, order: 3, custom: false },
  { key: 'notice', label: 'Notice Period', visible: true, order: 4, custom: false },
  { key: 'applicationDate', label: 'Date of Application', visible: true, order: 5, custom: false },
  { key: 'source', label: 'Source', visible: true, order: 6, custom: false },
  { key: 'status', label: 'Status', visible: true, order: 7, custom: false },
  { key: 'remark', label: 'Remark', visible: true, order: 8, custom: false },
];

export function mergeCandidateTableColumns(
  saved: CandidateTableColumnConfig[],
  fieldDefs: CandidateFieldDefinition[]
): CandidateTableColumnConfig[] {
  const base = saved.length > 0 ? [...saved] : [...DEFAULT_CANDIDATE_COLUMNS];
  const byKey = new Map(base.map((c) => [c.key, c]));

  for (const defCol of DEFAULT_CANDIDATE_COLUMNS) {
    if (!byKey.has(defCol.key)) {
      byKey.set(defCol.key, { ...defCol, order: byKey.size });
    }
  }

  for (const def of fieldDefs) {
    const customKey = `custom:${def.fieldName}`;
    const existing = byKey.get(customKey);
    if (existing) {
      byKey.set(customKey, {
        ...existing,
        label: existing.label || def.displayLabel,
        custom: true,
        fieldType: def.fieldType,
      });
    } else {
      byKey.set(customKey, {
        key: customKey,
        label: def.displayLabel,
        visible: def.visible,
        order: byKey.size,
        custom: true,
        fieldType: def.fieldType,
      });
    }
  }

  const activeCustomKeys = new Set(fieldDefs.map((d) => `custom:${d.fieldName}`));
  return Array.from(byKey.values())
    .filter((c) => !c.custom || activeCustomKeys.has(c.key))
    .sort((a, b) => a.order - b.order)
    .map((c, idx) => ({ ...c, order: idx }));
}

const FIELD_TYPES: { value: CandidateFieldType; label: string }[] = [
  { value: 'TEXT', label: 'Text' },
  { value: 'NUMBER', label: 'Number' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'PHONE', label: 'Phone Number' },
  { value: 'DATE', label: 'Date' },
  { value: 'DROPDOWN', label: 'Dropdown' },
  { value: 'MULTI_SELECT', label: 'Multi-select' },
  { value: 'CHECKBOX', label: 'Checkbox' },
  { value: 'TEXTAREA', label: 'Text Area' },
];

interface Props {
  open: boolean;
  onClose: () => void;
  columns: CandidateTableColumnConfig[];
  fieldDefinitions: CandidateFieldDefinition[];
  canEditFields: boolean;
  onSaved: (columns: CandidateTableColumnConfig[], fieldDefs: CandidateFieldDefinition[]) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const CustomizeTableModal: React.FC<Props> = ({
  open,
  onClose,
  columns,
  fieldDefinitions,
  canEditFields,
  onSaved,
  onNotify,
}) => {
  const [tab, setTab] = useState<'columns' | 'fields'>('columns');
  const [draftCols, setDraftCols] = useState<CandidateTableColumnConfig[]>([]);
  const [draftDefs, setDraftDefs] = useState<CandidateFieldDefinition[]>([]);
  const [saving, setSaving] = useState(false);

  // Add/Edit Custom Field Form
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [fName, setFName] = useState('');
  const [fLabel, setFLabel] = useState('');
  const [fType, setFType] = useState<CandidateFieldType>('TEXT');
  const [fRequired, setFRequired] = useState(false);
  const [fDefault, setFDefault] = useState('');
  const [fOptions, setFOptions] = useState('');
  const [fVisible, setFVisible] = useState(true);
  const [fieldBusy, setFieldBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CandidateFieldDefinition | null>(null);

  useEffect(() => {
    if (open) {
      setDraftCols(mergeCandidateTableColumns(columns, fieldDefinitions));
      setDraftDefs([...fieldDefinitions]);
      setEditingFieldId(null);
      setFName('');
      setFLabel('');
      setFType('TEXT');
      setFRequired(false);
      setFDefault('');
      setFOptions('');
      setFVisible(true);
    }
  }, [open, columns, fieldDefinitions]);

  if (!open) return null;

  const moveCol = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftCols.length) return;
    const next = [...draftCols];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setDraftCols(next.map((c, i) => ({ ...c, order: i })));
  };

  const handleSaveFieldDef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fLabel.trim()) return;
    const optionsList = fOptions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if ((fType === 'DROPDOWN' || fType === 'MULTI_SELECT') && optionsList.length === 0) {
      onNotify('error', 'Please enter comma-separated options for Dropdown / Multi-select fields.');
      return;
    }
    setFieldBusy(true);
    try {
      let updatedDefs: CandidateFieldDefinition[];
      if (editingFieldId) {
        const updated = await platformApi.updateCandidateFieldDefinition(editingFieldId, {
          displayLabel: fLabel.trim(),
          fieldType: fType,
          required: fRequired,
          defaultValue: fDefault.trim() || undefined,
          options: optionsList,
          visible: fVisible,
        });
        updatedDefs = draftDefs.map((d) => (d.id === editingFieldId ? updated : d));
        const nextCols = draftCols.map((c) =>
          c.key === `custom:${updated.fieldName}`
            ? { ...c, label: updated.displayLabel, fieldType: updated.fieldType, visible: updated.visible }
            : c
        );
        setDraftCols(nextCols);
        await platformApi.saveCandidateTableConfig(nextCols).catch(() => {});
        onSaved(nextCols, updatedDefs);
        onNotify('success', `Updated field "${updated.displayLabel}"`);
      } else {
        const created = await platformApi.createCandidateFieldDefinition({
          fieldName: fName.trim() || undefined,
          displayLabel: fLabel.trim(),
          fieldType: fType,
          required: fRequired,
          defaultValue: fDefault.trim() || undefined,
          options: optionsList,
          visible: fVisible,
          displayOrder: draftDefs.length,
        });
        updatedDefs = [...draftDefs, created];
        const nextCols = mergeCandidateTableColumns(draftCols, updatedDefs);
        setDraftCols(nextCols);
        await platformApi.saveCandidateTableConfig(nextCols).catch(() => {});
        onSaved(nextCols, updatedDefs);
        onNotify('success', `Created custom field "${created.displayLabel}"`);
      }
      setDraftDefs(updatedDefs);
      setEditingFieldId(null);
      setFName('');
      setFLabel('');
      setFType('TEXT');
      setFRequired(false);
      setFDefault('');
      setFOptions('');
      setFVisible(true);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to save custom field');
    } finally {
      setFieldBusy(false);
    }
  };

  const handleConfirmDeleteField = async () => {
    if (!deleteTarget) return;
    setFieldBusy(true);
    try {
      await platformApi.deleteCandidateFieldDefinition(deleteTarget.id);
      const nextDefs = draftDefs.filter((d) => d.id !== deleteTarget.id);
      const nextCols = draftCols
        .filter((c) => c.key !== `custom:${deleteTarget.fieldName}`)
        .map((c, i) => ({ ...c, order: i }));
      setDraftDefs(nextDefs);
      setDraftCols(nextCols);
      await platformApi.saveCandidateTableConfig(nextCols).catch(() => {});
      onSaved(nextCols, nextDefs);
      onNotify('success', `Removed "${deleteTarget.displayLabel}" (stored candidate values preserved)`);
      setDeleteTarget(null);
    } catch {
      onNotify('error', 'Failed to delete custom field');
    } finally {
      setFieldBusy(false);
    }
  };

  const handleSaveTable = async () => {
    setSaving(true);
    try {
      const normalized = draftCols.map((c, i) => ({
        ...c,
        label: c.label.trim() || c.key,
        order: i,
      }));
      const saved = await platformApi.saveCandidateTableConfig(normalized);
      onSaved(saved, draftDefs);
      onNotify('success', 'Table customization saved');
      onClose();
    } catch {
      onNotify('error', 'Failed to save table configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Columns3 className="h-4 w-4 text-brand-600" />
            <h3 className="text-base font-bold text-slate-900">Customize Candidates Table &amp; Fields</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 pt-3 border-b border-slate-200 flex gap-2 bg-white">
          <button
            type="button"
            onClick={() => setTab('columns')}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
              tab === 'columns' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Manage Columns ({draftCols.length})
          </button>
          {canEditFields && (
            <button
              type="button"
              onClick={() => setTab('fields')}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                tab === 'fields' ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Custom Fields ({draftDefs.length})
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {tab === 'columns' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-500">
                <span>Show, hide, rename, or reorder columns displayed in the Candidates table.</span>
                <button
                  type="button"
                  onClick={() => setDraftCols(mergeCandidateTableColumns([], draftDefs))}
                  className="text-brand-600 font-semibold hover:underline"
                >
                  Reset to Default Order
                </button>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {draftCols.map((col, idx) => (
                  <div key={col.key} className="flex flex-wrap items-center gap-3 px-4 py-2.5 bg-white hover:bg-slate-50/60">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftCols((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, visible: !c.visible } : c))
                        )
                      }
                      className={`p-1.5 rounded-lg border transition ${
                        col.visible
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-400 border-slate-200'
                      }`}
                      title={col.visible ? 'Visible — click to hide' : 'Hidden — click to show'}
                    >
                      {col.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <input
                      value={col.label}
                      onChange={(e) =>
                        setDraftCols((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c))
                        )
                      }
                      className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-800"
                      placeholder="Column Display Label"
                    />
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-mono">
                      {col.custom ? `Custom (${col.fieldType || 'TEXT'})` : 'Standard'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveCol(idx, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        title="Move Up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftCols.length - 1}
                        onClick={() => moveCol(idx, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        title="Move Down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'fields' && canEditFields && (
            <div className="space-y-5">
              <form onSubmit={(e) => void handleSaveFieldDef(e)} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="font-bold text-slate-900">
                  {editingFieldId ? 'Edit Custom Field' : 'Create New Custom Field'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Display Label *</label>
                    <input
                      required
                      value={fLabel}
                      onChange={(e) => setFLabel(e.target.value)}
                      placeholder="e.g. Expected Joining Date"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Field Name (Key)</label>
                    <input
                      disabled={Boolean(editingFieldId)}
                      value={fName}
                      onChange={(e) => setFName(e.target.value)}
                      placeholder="Auto-generated if blank"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Field Type *</label>
                    <select
                      value={fType}
                      onChange={(e) => setFType(e.target.value as CandidateFieldType)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Default Value</label>
                    <input
                      value={fDefault}
                      onChange={(e) => setFDefault(e.target.value)}
                      placeholder="Optional default value"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                    />
                  </div>
                  {(fType === 'DROPDOWN' || fType === 'MULTI_SELECT') && (
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">Options (comma-separated) *</label>
                      <input
                        required
                        value={fOptions}
                        onChange={(e) => setFOptions(e.target.value)}
                        placeholder="Option A, Option B, Option C"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
                      />
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <input type="checkbox" checked={fRequired} onChange={(e) => setFRequired(e.target.checked)} />
                      Required Field
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <input type="checkbox" checked={fVisible} onChange={(e) => setFVisible(e.target.checked)} />
                      Visible in Table &amp; Profile
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    {editingFieldId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFieldId(null);
                          setFName('');
                          setFLabel('');
                          setFType('TEXT');
                          setFRequired(false);
                          setFDefault('');
                          setFOptions('');
                          setFVisible(true);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold"
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={fieldBusy}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {editingFieldId ? 'Update Field' : 'Add Custom Field'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                {draftDefs.length === 0 ? (
                  <div className="p-6 text-center text-slate-400">
                    No custom field definitions created yet. Add one above to synchronize across Add Candidate, Table, and Profile.
                  </div>
                ) : (
                  draftDefs.map((def) => (
                    <div key={def.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {def.displayLabel}{' '}
                          <span className="font-mono text-[10px] text-slate-400">({def.fieldName})</span>
                          {def.required && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                              Required
                            </span>
                          )}
                          {!def.visible && (
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          Type: <strong>{def.fieldType}</strong>
                          {def.defaultValue ? ` · Default: ${def.defaultValue}` : ''}
                          {def.options && def.options.length > 0 ? ` · Options: ${def.options.join(', ')}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFieldId(def.id);
                            setFName(def.fieldName);
                            setFLabel(def.displayLabel);
                            setFType(def.fieldType);
                            setFRequired(def.required);
                            setFDefault(def.defaultValue || '');
                            setFOptions((def.options || []).join(', '));
                            setFVisible(def.visible);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(def)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-medium hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveTable()}
            className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-2xl border border-slate-200 text-xs">
            <h4 className="text-sm font-bold text-slate-900">Delete Custom Field &ldquo;{deleteTarget.displayLabel}&rdquo;?</h4>
            <p className="text-slate-600 leading-relaxed">
              This will remove the field from the table and candidate forms. Existing values already saved on candidate records will remain preserved in the database.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={fieldBusy}
                onClick={() => void handleConfirmDeleteField()}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
              >
                {fieldBusy ? 'Deleting...' : 'Delete Field'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
