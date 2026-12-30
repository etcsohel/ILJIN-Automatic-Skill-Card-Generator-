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

  const getSelectStyle = (val: SkillLevelValue) => {
    switch (val) {
      case 'L1':
        return 'border-sky-300 bg-sky-50/70 text-sky-950 font-semibold';
      case 'L2':
        return 'border-blue-300 bg-blue-50/70 text-blue-950 font-semibold';
      case 'L3':
        return 'border-indigo-300 bg-indigo-50/70 text-indigo-950 font-semibold';
      case 'L4':
        return 'border-emerald-300 bg-emerald-50/70 text-emerald-950 font-semibold';
      default:
        return 'border-slate-300 bg-white text-slate-600 hover:border-slate-400';
    }
  };

  return (
    <div className="space-y-3 pt-4 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Production Operations &amp; Skill Levels</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Assign Current/Multi Skill levels. The right legend column on the printed card stays fixed.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-600 font-medium tabular-nums">
            <span className="font-mono text-blue-700">{assignedCount}</span> / 9 assigned
          </span>
          {assignedCount > 0 && (
            <button
              type="button"
              onClick={() => onChange(createEmptySkills())}
              className="font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              Clear Skills
            </button>
          )}
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="grid grid-cols-[1fr_156px] sm:grid-cols-[1fr_192px_140px] items-center px-4 py-2.5 bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-600 tracking-wide">
          <span>Process / Operation</span>
          <span className="text-center">Current/Multi Skill</span>
          <span className="hidden sm:block pl-3">Legend Reference</span>
        </div>

        <div className="divide-y divide-slate-100">
          {PRODUCTION_OPERATIONS.map((op, index) => {
            const currentVal = skills[op.key] || '';
            const selectedOption = SKILL_LEVEL_OPTIONS.find((opt) => opt.value === currentVal);
            return (
              <div
                key={op.key}
                className={`grid grid-cols-[1fr_156px] sm:grid-cols-[1fr_192px_140px] items-center px-4 py-2.5 transition-colors ${
                  currentVal ? 'bg-slate-50/40' : 'hover:bg-slate-50/70'
                }`}
              >
                <label
                  htmlFor={`skill-${op.key}`}
                  className="text-xs font-medium text-slate-800 pr-2 leading-snug"
                >
                  <span className="font-mono text-[11px] text-slate-400 mr-2.5 tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {op.label}
                </label>

                <div className="px-1">
                  <select
                    id={`skill-${op.key}`}
                    value={currentVal}
                    onChange={(e) => handleSelectChange(op.key, e.target.value as SkillLevelValue)}
                    className={`w-full px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${getSelectStyle(currentVal)}`}
                  >
                    {SKILL_LEVEL_OPTIONS.map((option) => (
                      <option key={option.value || 'blank'} value={option.value}>
                        {option.value ? `${option.value} — ${option.description.split(' - ')[1]}` : 'Blank / Not Assigned'}
                      </option>
                    ))}
                  </select>
                </div>

                <span className={`hidden sm:block pl-3 text-xs ${currentVal ? 'text-slate-700 font-medium' : 'text-slate-400'}`}>
                  {currentVal ? selectedOption?.description : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact fixed legend strip matching the original template */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-0.5">
        <span className="font-semibold text-slate-700">Scale:</span>
        <span>L1 Beginner</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>L2 Intermediate</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>L3 Skilled</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span>L4 Expert</span>
      </div>
    </div>
  );
};
