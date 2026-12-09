import React, { useState } from 'react';
import { Plus, Trash2, CheckSquare, Square, ListPlus } from 'lucide-react';
import type { ApplicationFormField, ApplicationFormFieldType } from '../types/platform';

interface JobFormBuilderProps {
  fields: ApplicationFormField[];
  onChange: (fields: ApplicationFormField[]) => void;
}

const PRESET_FIELDS: ApplicationFormField[] = [
  {
    key: 'full_name',
    label: 'Full Name',
    type: 'text',
    required: true,
    placeholder: 'Enter your full legal name',
  },
  {
    key: 'email',
    label: 'Email Address',
    type: 'email',
    required: true,
    placeholder: 'you@example.com',
  },
  {
    key: 'phone',
    label: 'Phone Number',
    type: 'text',
    required: true,
    placeholder: '+1 (555) 000-0000',
  },
  {
    key: 'resume',
    label: 'Resume Upload',
    type: 'file',
    required: true,
    description: 'PDF, DOC, or DOCX resume document',
  },
  {
    key: 'education',
    label: 'Educational Details',
    type: 'textarea',
    required: true,
    placeholder: 'Degree, Institution, Graduation Year, GPA/Grade',
  },
  {
    key: 'experience',
    label: 'Work Experience',
    type: 'textarea',
    required: false,
    placeholder: 'Previous companies, roles, and years of experience',
  },
  {
    key: 'skills',
    label: 'Technical Skills',
    type: 'text',
    required: true,
    placeholder: 'e.g. Java, Spring Boot, React, PostgreSQL',
  },
  {
    key: 'linkedin_url',
    label: 'LinkedIn Profile',
    type: 'url',
    required: false,
    placeholder: 'https://linkedin.com/in/username',
  },
  {
    key: 'github_url',
    label: 'GitHub Profile',
    type: 'url',
    required: false,
    placeholder: 'https://github.com/username',
  },
  {
    key: 'portfolio_url',
    label: 'Portfolio URL',
    type: 'url',
    required: false,
    placeholder: 'https://yourportfolio.dev',
  },
  {
    key: 'certificates',
    label: 'Certificates & Certifications',
    type: 'textarea',
    required: false,
    placeholder: 'Certification names, issuing organization, and year',
  },
  {
    key: 'notice_period',
    label: 'Notice Period / Availability',
    type: 'text',
    required: false,
    placeholder: 'e.g. Immediate, 15 days, 30 days, 60 days',
  },
  {
    key: 'current_ctc',
    label: 'Current CTC',
    type: 'text',
    required: false,
    placeholder: 'e.g. 12 LPA / $110,000 per annum',
  },
  {
    key: 'expected_ctc',
    label: 'Expected CTC',
    type: 'text',
    required: false,
    placeholder: 'e.g. 16 LPA / $135,000 per annum',
  },
  {
    key: 'previous_role',
    label: 'Previous Role / Designation',
    type: 'text',
    required: false,
    placeholder: 'e.g. Software Engineer II at Acme Corp',
  },
];

function slugifyKey(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `field_${Date.now()}`
  );
}

export const JobFormBuilder: React.FC<JobFormBuilderProps> = ({ fields, onChange }) => {
  const [customLabel, setCustomLabel] = useState('');
  const [customType, setCustomType] = useState<ApplicationFormFieldType>('text');
  const [customRequired, setCustomRequired] = useState(true);
  const [customPlaceholder, setCustomPlaceholder] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [customOptions, setCustomOptions] = useState('');

  const addPreset = (preset: ApplicationFormField) => {
    if (fields.some((f) => f.key === preset.key)) return;
    onChange([...fields, { ...preset }]);
  };

  const addCustomField = () => {
    if (!customLabel.trim()) return;
    let key = slugifyKey(customLabel);
    if (fields.some((f) => f.key === key)) {
      key = `${key}_${fields.length + 1}`;
    }
    const newField: ApplicationFormField = {
      key,
      label: customLabel.trim(),
      type: customType,
      required: customRequired,
      placeholder: customPlaceholder.trim() || undefined,
      description: customDescription.trim() || undefined,
      options:
        customType === 'select'
          ? customOptions
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
    };
    onChange([...fields, newField]);
    setCustomLabel('');
    setCustomPlaceholder('');
    setCustomDescription('');
    setCustomOptions('');
  };

  const toggleRequired = (key: string) => {
    onChange(fields.map((f) => (f.key === key ? { ...f, required: !f.required } : f)));
  };

  const removeField = (key: string) => {
    onChange(fields.filter((f) => f.key !== key));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <ListPlus className="h-4 w-4 text-brand-600" /> Candidate Application Form Fields
          </h3>
          <p className="text-xs text-slate-500">
            Configure the exact fields and custom questions candidates must complete when applying for this role.
          </p>
        </div>
        <span className="text-xs font-semibold text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full">
          {fields.length} {fields.length === 1 ? 'field' : 'fields'} configured
        </span>
      </div>

      {/* Quick-add Presets */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Quick-Add Standard Sections
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_FIELDS.map((preset) => {
            const added = fields.some((f) => f.key === preset.key);
            return (
              <button
                key={preset.key}
                type="button"
                disabled={added}
                onClick={() => addPreset(preset)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
                  added
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 cursor-default'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-brand-500 hover:text-brand-700'
                }`}
              >
                <Plus className="h-3 w-3" /> {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Configured Fields List */}
      {fields.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Active Form Fields (Shown to Candidate)
          </div>
          <div className="space-y-2">
            {fields.map((f) => (
              <div
                key={f.key}
                className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2.5 rounded-lg border border-slate-200 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{f.label}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] uppercase font-medium">
                      {f.type}
                    </span>
                    {f.placeholder && (
                      <span className="text-slate-400 truncate">· {f.placeholder}</span>
                    )}
                  </div>
                  {f.description && (
                    <div className="text-[11px] text-slate-500">{f.description}</div>
                  )}
                  {f.options && f.options.length > 0 && (
                    <div className="text-[11px] text-slate-500">
                      Options: {f.options.join(', ')}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleRequired(f.key)}
                    className={`inline-flex items-center gap-1 font-medium ${
                      f.required ? 'text-brand-700' : 'text-slate-500'
                    }`}
                  >
                    {f.required ? (
                      <CheckSquare className="h-3.5 w-3.5 text-brand-600" />
                    ) : (
                      <Square className="h-3.5 w-3.5" />
                    )}
                    {f.required ? 'Required' : 'Optional'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeField(f.key)}
                    className="text-red-500 hover:text-red-700 p-1"
                    title="Remove field"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Custom Field / Question */}
      <div className="border-t border-slate-200 pt-3 space-y-2.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Add Custom Field / Question
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <input
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="Field label or question (e.g. Why do you want to join?)"
            className="sm:col-span-4 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          />
          <select
            value={customType}
            onChange={(e) => setCustomType(e.target.value as ApplicationFormFieldType)}
            className="sm:col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
          >
            <option value="text">Short Text</option>
            <option value="textarea">Long Text</option>
            <option value="email">Email</option>
            <option value="number">Number</option>
            <option value="file">File Upload</option>
            <option value="select">Dropdown</option>
            <option value="url">URL</option>
            <option value="date">Date</option>
          </select>
          <input
            value={customPlaceholder}
            onChange={(e) => setCustomPlaceholder(e.target.value)}
            placeholder="Placeholder / hint"
            className="sm:col-span-3 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          />
          <label className="sm:col-span-1 inline-flex items-center gap-1 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={customRequired}
              onChange={(e) => setCustomRequired(e.target.checked)}
            />
            Req
          </label>
          <button
            type="button"
            onClick={addCustomField}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add Field
          </button>
        </div>
        <input
          value={customDescription}
          onChange={(e) => setCustomDescription(e.target.value)}
          placeholder="Optional question description or instructions for candidates"
          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
        />
        {customType === 'select' && (
          <input
            value={customOptions}
            onChange={(e) => setCustomOptions(e.target.value)}
            placeholder="Dropdown options (comma-separated, e.g. B.Tech, M.Tech, B.Sc, MBA)"
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          />
        )}
      </div>
    </div>
  );
};
