import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  DollarSign,
  FileText,
  Sliders,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ApplicationFilterParams,
  ApplicationFormField,
  ApplicationStage,
  EmploymentType,
  JobOpening,
} from '../types/platform';

export const NOTICE_PERIOD_OPTIONS: { value: string; label: string }[] = [
  { value: 'IMMEDIATE', label: 'Immediate' },
  { value: '15_DAYS', label: '15 Days' },
  { value: '30_DAYS', label: '30 Days' },
  { value: '60_DAYS', label: '60 Days' },
  { value: '90_DAYS', label: '90 Days' },
  { value: 'CUSTOM', label: 'Custom' },
];

const ALL_STAGES: ApplicationStage[] = [
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'SELECTED',
  'OFFERED',
  'HIRED',
  'REJECTED',
];

const EMPLOYMENT_TYPES: { value: EmploymentType; label: string }[] = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
];

type FilterCategoryId =
  | 'professional'
  | 'salary'
  | 'availability'
  | 'skills'
  | 'application'
  | 'custom';

export interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function countCategoryFilters(f: ApplicationFilterParams): Record<FilterCategoryId, number> {
  const customCount = f.customFields
    ? Object.values(f.customFields).filter((v) => v && v.trim() !== '').length
    : 0;
  return {
    professional:
      (f.designations?.length || 0) +
      (f.preferredRole ? 1 : 0) +
      (f.currentCompany ? 1 : 0) +
      (f.minExperience !== undefined || f.maxExperience !== undefined ? 1 : 0) +
      (f.minRelevantExperience !== undefined || f.maxRelevantExperience !== undefined ? 1 : 0) +
      (f.employmentTypePreference ? 1 : 0),
    salary:
      (f.minCurrentCtc !== undefined || f.maxCurrentCtc !== undefined ? 1 : 0) +
      (f.minExpectedCtc !== undefined || f.maxExpectedCtc !== undefined ? 1 : 0) +
      (f.ctcNegotiable !== undefined ? 1 : 0),
    availability:
      (f.noticePeriods?.length || 0) +
      (f.earliestJoiningBefore ? 1 : 0) +
      (f.servingNoticePeriod !== undefined ? 1 : 0),
    skills:
      (f.skills?.length || 0) +
      (f.primarySkills?.length || 0) +
      (f.educationalQualification ? 1 : 0) +
      (f.specialization ? 1 : 0) +
      (f.certifications ? 1 : 0),
    application:
      (f.jobId ? 1 : 0) +
      (f.jobTitle ? 1 : 0) +
      (f.jobCode ? 1 : 0) +
      (f.stages?.length || 0) +
      (f.pipelineStageKey ? 1 : 0) +
      (f.appliedFrom || f.appliedTo ? 1 : 0),
    custom: customCount,
  };
}

export function countActiveFilters(f: ApplicationFilterParams): number {
  const byCat = countCategoryFilters(f);
  return (
    byCat.professional +
    byCat.salary +
    byCat.availability +
    byCat.skills +
    byCat.application +
    byCat.custom
  );
}

interface AtsFilterPanelProps {
  open: boolean;
  jobs: JobOpening[];
  draft: ApplicationFilterParams;
  onDraftChange: (next: ApplicationFilterParams) => void;
  onApply: (flushed?: ApplicationFilterParams) => void;
  onClearAll: () => void;
  onClose: () => void;
}

const CATEGORIES: {
  id: FilterCategoryId;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: 'professional', label: 'Professional Information', icon: <Briefcase className="h-4 w-4" /> },
  { id: 'salary', label: 'Salary Information (CTC)', icon: <DollarSign className="h-4 w-4" /> },
  { id: 'availability', label: 'Availability', icon: <Calendar className="h-4 w-4" /> },
  { id: 'skills', label: 'Skills & Qualifications', icon: <Award className="h-4 w-4" /> },
  { id: 'application', label: 'Application Information', icon: <FileText className="h-4 w-4" /> },
  { id: 'custom', label: 'Custom Field', icon: <Sliders className="h-4 w-4" /> },
];

export const AtsFilterPanel: React.FC<AtsFilterPanelProps> = ({
  open,
  jobs,
  draft,
  onDraftChange,
  onApply,
  onClearAll,
  onClose,
}) => {
  const [activeCategory, setActiveCategory] = useState<FilterCategoryId>('professional');
  const [skillInput, setSkillInput] = useState('');
  const [primarySkillInput, setPrimarySkillInput] = useState('');
  const [designationInput, setDesignationInput] = useState('');

  const categoryCounts = useMemo(() => countCategoryFilters(draft), [draft]);
  const totalDraftCount = useMemo(() => countActiveFilters(draft), [draft]);

  const availableCustomFields = useMemo(() => {
    const sourceJobs = draft.jobId ? jobs.filter((j) => j.id === draft.jobId) : jobs;
    const map = new Map<string, ApplicationFormField>();
    sourceJobs.forEach((j) => {
      (j.applicationFormFields || []).forEach((f) => {
        if (f.type !== 'file' && !map.has(f.key)) {
          map.set(f.key, f);
        }
      });
    });
    return Array.from(map.values());
  }, [jobs, draft.jobId]);

  if (!open) return null;

  const toggleInList = <T extends string>(list: T[] | undefined, item: T): T[] => {
    const curr = list || [];
    return curr.includes(item) ? curr.filter((x) => x !== item) : [...curr, item];
  };

  const addTag = (
    field: 'skills' | 'primarySkills' | 'designations',
    rawValue: string,
    clearInput: () => void
  ) => {
    const val = rawValue.trim();
    if (!val) return;
    const existing = draft[field] || [];
    if (!existing.some((x) => x.toLowerCase() === val.toLowerCase())) {
      onDraftChange({ ...draft, [field]: [...existing, val] });
    }
    clearInput();
  };

  const removeTag = (field: 'skills' | 'primarySkills' | 'designations', val: string) => {
    onDraftChange({
      ...draft,
      [field]: (draft[field] || []).filter((x) => x !== val),
    });
  };

  const handleApplyClick = () => {
    const next = { ...draft };
    const appendPending = (field: 'skills' | 'primarySkills' | 'designations', raw: string) => {
      const val = raw.trim();
      if (!val) return;
      const existing = next[field] || [];
      if (!existing.some((x) => x.toLowerCase() === val.toLowerCase())) {
        next[field] = [...existing, val];
      }
    };
    appendPending('designations', designationInput);
    appendPending('skills', skillInput);
    appendPending('primarySkills', primarySkillInput);
    setDesignationInput('');
    setSkillInput('');
    setPrimarySkillInput('');
    onDraftChange(next);
    onApply(next);
  };

  const setCustomFieldValue = (key: string, value: string) => {
    const next = { ...(draft.customFields || {}) };
    if (!value) {
      delete next[key];
    } else {
      next[key] = value;
    }
    onDraftChange({
      ...draft,
      customFields: Object.keys(next).length > 0 ? next : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Advanced Candidate Filters"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Advanced Candidate Filters</h3>
              <p className="text-xs text-slate-500">
                Select a category on the left and configure criteria on the right
                {totalDraftCount > 0 ? ` · ${totalDraftCount} selected` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close filters"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Two-Panel Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* LEFT PANEL – Fixed Filter Categories */}
          <nav
            aria-label="Filter categories"
            className="md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/80 p-3 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto"
          >
            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;
              const count = categoryCounts[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition whitespace-nowrap text-left ${
                    isSelected
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {cat.icon}
                    <span>{cat.label}</span>
                  </span>
                  {count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-brand-100 text-brand-700'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* RIGHT PANEL – Active Category Filter Controls */}
          <div className="flex-1 p-5 overflow-y-auto bg-white">
            {/* A. Professional Information */}
            {activeCategory === 'professional' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Professional Information</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter candidates by designation, preferred role, company, and experience.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Designation / Current Role (multi-select)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={designationInput}
                      onChange={(e) => setDesignationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag('designations', designationInput, () => setDesignationInput(''));
                        }
                      }}
                      placeholder="e.g. Senior Software Engineer + Enter"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => addTag('designations', designationInput, () => setDesignationInput(''))}
                      className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                    >
                      Add
                    </button>
                  </div>
                  {draft.designations && draft.designations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {draft.designations.map((d) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200"
                        >
                          {d}
                          <button type="button" onClick={() => removeTag('designations', d)}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Preferred Role</label>
                    <input
                      value={draft.preferredRole || ''}
                      onChange={(e) => onDraftChange({ ...draft, preferredRole: e.target.value })}
                      placeholder="e.g. Tech Lead"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Current Company</label>
                    <input
                      value={draft.currentCompany || ''}
                      onChange={(e) => onDraftChange({ ...draft, currentCompany: e.target.value })}
                      placeholder="e.g. Acme Corp"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Total Experience (Min–Max years)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0}
                        value={draft.minExperience ?? ''}
                        onChange={(e) =>
                          onDraftChange({
                            ...draft,
                            minExperience: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="Min"
                        className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min={0}
                        value={draft.maxExperience ?? ''}
                        onChange={(e) =>
                          onDraftChange({
                            ...draft,
                            maxExperience: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="Max"
                        className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Relevant Experience (Min–Max years)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0}
                        value={draft.minRelevantExperience ?? ''}
                        onChange={(e) =>
                          onDraftChange({
                            ...draft,
                            minRelevantExperience:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="Min"
                        className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <input
                        type="number"
                        min={0}
                        value={draft.maxRelevantExperience ?? ''}
                        onChange={(e) =>
                          onDraftChange({
                            ...draft,
                            maxRelevantExperience:
                              e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        placeholder="Max"
                        className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Employment Type Preference
                  </label>
                  <select
                    value={draft.employmentTypePreference || ''}
                    onChange={(e) =>
                      onDraftChange({
                        ...draft,
                        employmentTypePreference: (e.target.value as EmploymentType) || undefined,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Any</option>
                    {EMPLOYMENT_TYPES.map((et) => (
                      <option key={et.value} value={et.value}>
                        {et.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* B. Salary Information (CTC) */}
            {activeCategory === 'salary' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Salary Information (CTC)</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter by Current CTC, Expected CTC (in LPA / annual units matching candidate profiles), and negotiability.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Current CTC (Min–Max)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.minCurrentCtc ?? ''}
                      onChange={(e) =>
                        onDraftChange({
                          ...draft,
                          minCurrentCtc: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Min CTC"
                      className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.maxCurrentCtc ?? ''}
                      onChange={(e) =>
                        onDraftChange({
                          ...draft,
                          maxCurrentCtc: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Max CTC"
                      className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Expected CTC (Min–Max)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.minExpectedCtc ?? ''}
                      onChange={(e) =>
                        onDraftChange({
                          ...draft,
                          minExpectedCtc: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Min CTC"
                      className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={draft.maxExpectedCtc ?? ''}
                      onChange={(e) =>
                        onDraftChange({
                          ...draft,
                          maxExpectedCtc: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Max CTC"
                      className="w-1/2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Salary Negotiable</label>
                  <select
                    value={
                      draft.ctcNegotiable === undefined ? '' : draft.ctcNegotiable ? 'true' : 'false'
                    }
                    onChange={(e) =>
                      onDraftChange({
                        ...draft,
                        ctcNegotiable:
                          e.target.value === '' ? undefined : e.target.value === 'true',
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Any</option>
                    <option value="true">Yes (Negotiable)</option>
                    <option value="false">No (Non-negotiable)</option>
                  </select>
                </div>
              </div>
            )}

            {/* C. Availability */}
            {activeCategory === 'availability' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Availability</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter by notice period, earliest joining date, and notice serving status.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">
                    Notice Period (multi-select)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {NOTICE_PERIOD_OPTIONS.map((opt) => {
                      const selected = draft.noticePeriods?.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            onDraftChange({
                              ...draft,
                              noticePeriods: toggleInList(draft.noticePeriods, opt.value),
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg border font-medium transition ${
                            selected
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-brand-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Earliest Joining Date (on or before)
                  </label>
                  <input
                    type="date"
                    value={draft.earliestJoiningBefore || ''}
                    onChange={(e) =>
                      onDraftChange({ ...draft, earliestJoiningBefore: e.target.value || undefined })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Currently Serving Notice Period
                  </label>
                  <select
                    value={
                      draft.servingNoticePeriod === undefined
                        ? ''
                        : draft.servingNoticePeriod
                          ? 'true'
                          : 'false'
                    }
                    onChange={(e) =>
                      onDraftChange({
                        ...draft,
                        servingNoticePeriod:
                          e.target.value === '' ? undefined : e.target.value === 'true',
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Any</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </div>
              </div>
            )}

            {/* D. Skills & Qualifications */}
            {activeCategory === 'skills' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Skills & Qualifications</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter by technical skills, primary skills, education, specialization, and certifications.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Technical Skills (multi-select)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag('skills', skillInput, () => setSkillInput(''));
                        }
                      }}
                      placeholder="e.g. Java + Enter"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => addTag('skills', skillInput, () => setSkillInput(''))}
                      className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                    >
                      Add
                    </button>
                  </div>
                  {draft.skills && draft.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {draft.skills.map((s) => (
                        <span
                          key={s}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200"
                        >
                          {s}
                          <button type="button" onClick={() => removeTag('skills', s)}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Primary Skills</label>
                  <div className="flex gap-2">
                    <input
                      value={primarySkillInput}
                      onChange={(e) => setPrimarySkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTag('primarySkills', primarySkillInput, () => setPrimarySkillInput(''));
                        }
                      }}
                      placeholder="e.g. Spring Boot + Enter"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => addTag('primarySkills', primarySkillInput, () => setPrimarySkillInput(''))}
                      className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold text-slate-700"
                    >
                      Add
                    </button>
                  </div>
                  {draft.primarySkills && draft.primarySkills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {draft.primarySkills.map((s) => (
                        <span
                          key={s}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200"
                        >
                          {s}
                          <button type="button" onClick={() => removeTag('primarySkills', s)}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Educational Qualification
                    </label>
                    <input
                      value={draft.educationalQualification || ''}
                      onChange={(e) =>
                        onDraftChange({ ...draft, educationalQualification: e.target.value })
                      }
                      placeholder="e.g. B.Tech, MCA"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Specialization</label>
                    <input
                      value={draft.specialization || ''}
                      onChange={(e) => onDraftChange({ ...draft, specialization: e.target.value })}
                      placeholder="e.g. Computer Science"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Certifications</label>
                  <input
                    value={draft.certifications || ''}
                    onChange={(e) => onDraftChange({ ...draft, certifications: e.target.value })}
                    placeholder="e.g. AWS Solutions Architect"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {/* E. Application Information */}
            {activeCategory === 'application' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Application Information</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter by applied job, job ID, status, pipeline stage, and application date range.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Applied Job</label>
                    <select
                      value={draft.jobId || ''}
                      onChange={(e) => onDraftChange({ ...draft, jobId: e.target.value || undefined })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">All Jobs</option>
                      {jobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Job Title Keyword</label>
                    <input
                      value={draft.jobTitle || ''}
                      onChange={(e) => onDraftChange({ ...draft, jobTitle: e.target.value })}
                      placeholder="e.g. Backend"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Job ID / Code</label>
                    <input
                      value={draft.jobCode || ''}
                      onChange={(e) => onDraftChange({ ...draft, jobCode: e.target.value })}
                      placeholder="e.g. JOB-1A2B3C4D"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Current Pipeline Stage Key
                    </label>
                    <input
                      value={draft.pipelineStageKey || ''}
                      onChange={(e) => onDraftChange({ ...draft, pipelineStageKey: e.target.value })}
                      placeholder="e.g. tech_round_1"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">
                    Application Status (multi-select)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_STAGES.map((st) => {
                      const selected = draft.stages?.includes(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onDraftChange({ ...draft, stages: toggleInList(draft.stages, st) })
                          }
                          className={`px-2.5 py-1 rounded-lg border font-medium transition ${
                            selected
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-brand-400'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Applied From</label>
                    <input
                      type="date"
                      value={draft.appliedFrom || ''}
                      onChange={(e) =>
                        onDraftChange({ ...draft, appliedFrom: e.target.value || undefined })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Applied To</label>
                    <input
                      type="date"
                      value={draft.appliedTo || ''}
                      onChange={(e) =>
                        onDraftChange({ ...draft, appliedTo: e.target.value || undefined })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* F. Custom Field (Dynamic from Job Application Form Schema) */}
            {activeCategory === 'custom' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Custom Field</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter candidates using custom application form fields configured on your job openings.
                  </p>
                </div>

                {availableCustomFields.length === 0 ? (
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-slate-500">
                    No custom application form fields are configured on your job openings yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {availableCustomFields.map((field) => {
                      const val = draft.customFields?.[field.key] || '';
                      return (
                        <div key={field.key}>
                          <label className="block font-medium text-slate-700 mb-1">
                            {field.label}
                          </label>
                          {field.type === 'select' && field.options && field.options.length > 0 ? (
                            <select
                              value={val}
                              onChange={(e) => setCustomFieldValue(field.key, e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                            >
                              <option value="">Any</option>
                              {field.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : field.type === 'date' ? (
                            <input
                              type="date"
                              value={val}
                              onChange={(e) => setCustomFieldValue(field.key, e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                          ) : field.type === 'number' ? (
                            <input
                              type="number"
                              value={val}
                              onChange={(e) => setCustomFieldValue(field.key, e.target.value)}
                              placeholder={field.placeholder || `Filter by ${field.label}`}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                          ) : (
                            <input
                              type="text"
                              value={val}
                              onChange={(e) => setCustomFieldValue(field.key, e.target.value)}
                              placeholder={field.placeholder || `Filter by ${field.label}...`}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 bg-slate-50">
          <div className="text-xs text-slate-500">
            {totalDraftCount === 0
              ? 'No active filters selected'
              : `${totalDraftCount} active ${totalDraftCount === 1 ? 'filter' : 'filters'} ready`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearAll}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={handleApplyClick}
              className="px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
