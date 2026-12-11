import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GitBranch, Lock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { ApplicationStage, PipelineStageConfig } from '../types/platform';

export const DEFAULT_PIPELINE_STAGES: PipelineStageConfig[] = [
  { key: 'applied', label: 'Applied', mappedStage: 'APPLIED' },
  { key: 'screening', label: 'Screening', mappedStage: 'SCREENING' },
  { key: 'interview', label: 'Interview', mappedStage: 'INTERVIEW' },
  { key: 'selected', label: 'Selected', mappedStage: 'SELECTED' },
  { key: 'offered', label: 'Offered', mappedStage: 'OFFERED' },
  { key: 'hired', label: 'Hired', mappedStage: 'HIRED' },
];

const PRESET_ROUNDS: { label: string; mappedStage: ApplicationStage }[] = [
  { label: 'Aptitude Test', mappedStage: 'SCREENING' },
  { label: 'Coding Round', mappedStage: 'SCREENING' },
  { label: 'Technical Round 1', mappedStage: 'INTERVIEW' },
  { label: 'Technical Round 2', mappedStage: 'INTERVIEW' },
  { label: 'Technical Round 3', mappedStage: 'INTERVIEW' },
  { label: 'System Design Round', mappedStage: 'INTERVIEW' },
  { label: 'HR Interview', mappedStage: 'INTERVIEW' },
  { label: 'Managerial Round', mappedStage: 'INTERVIEW' },
];

const PHASE_BADGE: Record<ApplicationStage, string> = {
  APPLIED: 'bg-slate-100 text-slate-700',
  SCREENING: 'bg-blue-50 text-blue-700',
  INTERVIEW: 'bg-indigo-50 text-indigo-700',
  SELECTED: 'bg-emerald-50 text-emerald-700',
  OFFERED: 'bg-amber-50 text-amber-700',
  HIRED: 'bg-emerald-600 text-white',
  REJECTED: 'bg-red-50 text-red-700',
};

function slugifyStageKey(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `stage_${Date.now()}`
  );
}

interface PipelineBuilderProps {
  stages: PipelineStageConfig[];
  onChange: (stages: PipelineStageConfig[]) => void;
}

export const PipelineBuilder: React.FC<PipelineBuilderProps> = ({ stages, onChange }) => {
  const [customLabel, setCustomLabel] = useState('');
  const [customPhase, setCustomPhase] = useState<ApplicationStage>('INTERVIEW');

  const isMandatoryFirst = (stage: PipelineStageConfig, idx: number) =>
    idx === 0 && stage.mappedStage === 'APPLIED';

  const isMandatoryLast = (stage: PipelineStageConfig, idx: number) =>
    idx === stages.length - 1 && stage.mappedStage === 'HIRED';

  const insertBetweenFixedEnds = (newStage: PipelineStageConfig) => {
    const selectedIdx = stages.findIndex((s) => s.mappedStage === 'SELECTED');
    const hiredIdx = stages.findIndex((s) => s.mappedStage === 'HIRED');
    const maxInsertIdx = hiredIdx !== -1 ? hiredIdx : stages.length;
    const rawIdx = selectedIdx !== -1 ? Math.min(selectedIdx, maxInsertIdx) : maxInsertIdx;
    const insertIdx = Math.max(1, rawIdx);
    const next = [...stages];
    next.splice(insertIdx, 0, newStage);
    onChange(next);
  };

  const makeUniqueKey = (baseLabel: string): string => {
    const base = slugifyStageKey(baseLabel);
    if (!stages.some((s) => s.key === base)) return base;
    let idx = 2;
    while (stages.some((s) => s.key === `${base}_${idx}`)) {
      idx += 1;
    }
    return `${base}_${idx}`;
  };

  const handleAddPreset = (preset: { label: string; mappedStage: ApplicationStage }) => {
    const key = makeUniqueKey(preset.label);
    insertBetweenFixedEnds({
      key,
      label: preset.label,
      mappedStage: preset.mappedStage,
    });
  };

  const handleAddCustom = () => {
    if (!customLabel.trim()) return;
    const label = customLabel.trim();
    const key = makeUniqueKey(label);
    insertBetweenFixedEnds({
      key,
      label,
      mappedStage: customPhase,
    });
    setCustomLabel('');
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const stage = stages[index];
    if (isMandatoryFirst(stage, index) || isMandatoryLast(stage, index)) return;
    const target = index + delta;
    if (target <= 0 || target >= stages.length - 1) return;
    const next = [...stages];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  const handleRename = (key: string, label: string) => {
    onChange(stages.map((s) => (s.key === key ? { ...s, label } : s)));
  };

  const handleRemove = (key: string) => {
    if (stages.length <= 2) return;
    const idx = stages.findIndex((s) => s.key === key);
    if (idx === -1) return;
    const stage = stages[idx];
    if (isMandatoryFirst(stage, idx) || isMandatoryLast(stage, idx)) return;
    onChange(stages.filter((s) => s.key !== key));
  };

  const handleReset = () => {
    onChange(DEFAULT_PIPELINE_STAGES.map((s) => ({ ...s })));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <GitBranch className="h-4 w-4 text-brand-600" /> Selection Process Pipeline
          </h3>
          <p className="text-xs text-slate-500">
            Start with the basic pipeline or add/remove/reorder rounds (Aptitude, Coding Round, multiple Interviews, etc.).
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700"
        >
          <RotateCcw className="h-3 w-3" /> Reset to Basic Pipeline
        </button>
      </div>

      {/* Quick-add Round Presets */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Quick-Add Rounds & Assessments
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_ROUNDS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => handleAddPreset(preset)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border bg-white text-slate-700 border-slate-300 hover:border-brand-500 hover:text-brand-700 transition"
            >
              <Plus className="h-3 w-3" /> {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ordered Pipeline Stages */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Pipeline Sequence ({stages.length} steps)
        </div>
        <div className="space-y-2">
          {stages.map((stage, idx) => {
            const fixedFirst = isMandatoryFirst(stage, idx);
            const fixedLast = isMandatoryLast(stage, idx);
            const isFixed = fixedFirst || fixedLast;
            const canMoveUp = !isFixed && idx > 1;
            const canMoveDown = !isFixed && idx < stages.length - 2;

            return (
              <div
                key={stage.key}
                className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                  isFixed ? 'bg-slate-50 border-slate-300' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                  <span className="h-5 w-5 rounded-full bg-slate-100 text-slate-600 font-semibold flex items-center justify-center text-[11px] shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    value={stage.label}
                    onChange={(e) => handleRename(stage.key, e.target.value)}
                    className="font-semibold text-slate-900 bg-transparent border-b border-transparent focus:border-brand-500 focus:outline-none px-1 py-0.5 flex-1 min-w-0"
                  />
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${PHASE_BADGE[stage.mappedStage]}`}>
                    {stage.mappedStage}
                  </span>
                  {isFixed && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/70 text-slate-600 text-[10px] font-medium">
                      <Lock className="h-2.5 w-2.5" />
                      {fixedFirst ? 'Fixed First' : 'Fixed Last'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!canMoveUp}
                    onClick={() => handleMove(idx, -1)}
                    title={isFixed ? 'Mandatory stage position is locked' : 'Move earlier'}
                    className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canMoveDown}
                    onClick={() => handleMove(idx, 1)}
                    title={isFixed ? 'Mandatory stage position is locked' : 'Move later'}
                    className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isFixed || stages.length <= 2}
                    onClick={() => handleRemove(stage.key)}
                    title={isFixed ? 'Mandatory stage cannot be deleted' : 'Remove stage'}
                    className="p-1 rounded text-red-500 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Custom Stage */}
      <div className="border-t border-slate-200 pt-3 space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Add Custom Stage
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <input
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="Stage name (e.g. Live Coding Assessment)"
            className="sm:col-span-6 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
          />
          <select
            value={customPhase}
            onChange={(e) => setCustomPhase(e.target.value as ApplicationStage)}
            className="sm:col-span-4 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
          >
            <option value="SCREENING">Assessment / Screening Phase</option>
            <option value="INTERVIEW">Interview Phase (allows scheduling)</option>
            <option value="SELECTED">Selection Phase (allows Offer)</option>
            <option value="OFFERED">Offer Phase</option>
          </select>
          <button
            type="button"
            onClick={handleAddCustom}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>
    </div>
  );
};
