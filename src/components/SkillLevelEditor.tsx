import React from 'react';
import {
  PRODUCTION_OPERATIONS,
  SKILL_LEVEL_OPTIONS,
  SkillLevelValue,
  SkillMap,
  createEmptySkills,
} from '../types/skillCard';

interface SkillLevelEditorProps {
  skills: SkillMap;
  onChange: (skills: SkillMap) => void;
}

export const SkillLevelEditor: React.FC<SkillLevelEditorProps> = ({ skills, onChange }) => {
  const assignedCount = PRODUCTION_OPERATIONS.filter((op) => Boolean(skills[op.key])).length;

  const handleSelectChange = (key: keyof SkillMap, value: SkillLevelValue) => {
    onChange({
      ...skills,
      [key]: value,
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Production Operations &amp; Skill Levels</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Assign Current/Multi Skill levels. The right legend column on the card remains fixed.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-500 tabular-nums">{assignedCount} of 9 assigned</span>
          {assignedCount > 0 && (
            <button
              type="button"
              onClick={() => onChange(createEmptySkills())}
              className="font-medium text-slate-600 hover:text-red-600 transition-colors cursor-pointer"
            >
              Clear Skills
            </button>
          )}
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
        <div className="grid grid-cols-[1fr_148px] sm:grid-cols-[1fr_180px_140px] items-center px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
          <span>Process / Operation</span>
          <span className="text-center">Current/Multi Skill</span>
          <span className="hidden sm:block pl-3">Legend Reference</span>
        </div>

        <div className="divide-y divide-slate-200">
          {PRODUCTION_OPERATIONS.map((op, index) => {
            const currentVal = skills[op.key] || '';
            const selectedOption = SKILL_LEVEL_OPTIONS.find((opt) => opt.value === currentVal);
            return (
              <div
                key={op.key}
                className="grid grid-cols-[1fr_148px] sm:grid-cols-[1fr_180px_140px] items-center px-3.5 py-2 hover:bg-slate-50/70 transition-colors"
              >
                <label
                  htmlFor={`skill-${op.key}`}
                  className="text-xs font-medium text-slate-800 pr-2 leading-snug"
                >
                  <span className="font-mono text-[11px] text-slate-400 mr-2 tabular-nums">
                    {index + 1}.
                  </span>
                  {op.label}
                </label>

                <div className="px-1">
                  <select
                    id={`skill-${op.key}`}
                    value={currentVal}
                    onChange={(e) => handleSelectChange(op.key, e.target.value as SkillLevelValue)}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                      currentVal
                        ? 'border-blue-300 bg-blue-50/60 text-slate-900 font-semibold'
                        : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {SKILL_LEVEL_OPTIONS.map((option) => (
                      <option key={option.value || 'blank'} value={option.value}>
                        {option.value ? `${option.value} — ${option.description.split(' - ')[1]}` : 'Blank / Not Assigned'}
                      </option>
                    ))}
                  </select>
                </div>

                <span className="hidden sm:block pl-3 text-xs text-slate-500">
                  {currentVal ? selectedOption?.description : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact fixed legend strip matching the original template */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-0.5">
        <span className="font-semibold text-slate-700">Skill Scale:</span>
        <span>L1 - Beginner</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>L2 - Intermediate</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>L3 - Skilled</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>L4 - Expert</span>
      </div>
    </div>
  );
};
