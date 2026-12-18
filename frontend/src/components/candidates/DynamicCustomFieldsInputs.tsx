import React from 'react';
import type { CandidateFieldDefinition } from '../../types/platform';

interface Props {
  definitions: CandidateFieldDefinition[];
  values: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}

export const DynamicCustomFieldsInputs: React.FC<Props> = ({ definitions, values, onChange }) => {
  if (definitions.length === 0) return null;

  const setVal = (fieldName: string, val: string) => {
    onChange({ ...values, [fieldName]: val });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      {definitions.map((def) => {
        const val = values[def.fieldName] ?? def.defaultValue ?? '';
        const label = (
          <label className="block font-semibold text-slate-700 mb-1">
            {def.displayLabel} {def.required && <span className="text-rose-600">*</span>}
          </label>
        );

        if (def.fieldType === 'TEXTAREA') {
          return (
            <div key={def.id} className="sm:col-span-2">
              {label}
              <textarea
                required={def.required}
                rows={2}
                value={val}
                onChange={(e) => setVal(def.fieldName, e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
              />
            </div>
          );
        }

        if (def.fieldType === 'CHECKBOX') {
          return (
            <div key={def.id} className="flex items-center pt-4">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={val === 'true' || val === 'Yes'}
                  onChange={(e) => setVal(def.fieldName, e.target.checked ? 'Yes' : 'No')}
                />
                {def.displayLabel} {def.required && <span className="text-rose-600">*</span>}
              </label>
            </div>
          );
        }

        if (def.fieldType === 'DROPDOWN') {
          return (
            <div key={def.id}>
              {label}
              <select
                required={def.required}
                value={val}
                onChange={(e) => setVal(def.fieldName, e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
              >
                <option value="">Select {def.displayLabel}...</option>
                {(def.options || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        if (def.fieldType === 'MULTI_SELECT') {
          const selected = val
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          return (
            <div key={def.id} className="sm:col-span-2">
              {label}
              <div className="flex flex-wrap gap-2 p-2 rounded-lg border border-slate-300 bg-white">
                {(def.options || []).map((opt) => {
                  const isChecked = selected.includes(opt);
                  return (
                    <label key={opt} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...selected, opt]
                            : selected.filter((x) => x !== opt);
                          setVal(def.fieldName, next.join(', '));
                        }}
                      />
                      {opt}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        }

        const inputType =
          def.fieldType === 'NUMBER'
            ? 'number'
            : def.fieldType === 'EMAIL'
            ? 'email'
            : def.fieldType === 'PHONE'
            ? 'tel'
            : def.fieldType === 'DATE'
            ? 'date'
            : 'text';

        return (
          <div key={def.id}>
            {label}
            <input
              type={inputType}
              required={def.required}
              value={val}
              onChange={(e) => setVal(def.fieldName, e.target.value)}
              placeholder={def.displayLabel}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5"
            />
          </div>
        );
      })}
    </div>
  );
};
