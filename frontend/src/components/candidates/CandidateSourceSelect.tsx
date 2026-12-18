import React from 'react';

export const CANDIDATE_SOURCE_OPTIONS = [
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Employee Referral',
  'Email',
  'Company Referral',
  'Consultant',
  'WhatsApp',
  'WorkIndia',
  'Company Website',
  'Walk-in',
  'College Campus',
  'Other',
] as const;

const STANDARD_OPTIONS = new Set<string>(CANDIDATE_SOURCE_OPTIONS.filter((o) => o !== 'Other'));

interface Props {
  value: string;
  onChange: (nextValue: string) => void;
  required?: boolean;
  className?: string;
}

export const CandidateSourceSelect: React.FC<Props> = ({
  value,
  onChange,
  required = true,
  className = 'w-full rounded-lg border border-slate-300 px-3 py-1.5 bg-white',
}) => {
  const isStandard = STANDARD_OPTIONS.has(value);
  const isOther = value === 'Other' || (Boolean(value) && !isStandard);
  const dropdownValue = isOther ? 'Other' : value;
  const customValue = isOther && value !== 'Other' ? value : '';

  return (
    <div className="space-y-1.5">
      <select
        required={required}
        value={dropdownValue}
        onChange={(e) => {
          const next = e.target.value;
          if (next === 'Other') {
            onChange('Other');
          } else {
            onChange(next);
          }
        }}
        className={className}
      >
        <option value="">-- Select Source {required ? '*' : ''} --</option>
        {CANDIDATE_SOURCE_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {isOther && (
        <input
          type="text"
          value={customValue}
          onChange={(e) => {
            const txt = e.target.value;
            onChange(txt.trim() ? txt : 'Other');
          }}
          placeholder="Specify other source (optional)"
          className={className}
        />
      )}
    </div>
  );
};
