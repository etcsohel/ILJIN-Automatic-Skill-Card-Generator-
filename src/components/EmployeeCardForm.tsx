import React from 'react';
import { Plus, Save, RotateCcw, AlertCircle, Download } from 'lucide-react';
import {
  DocumentFooterSettings,
  EmployeeCard,
  GenderValue,
  getPhotoBoxAspectRatio,
} from '../types/skillCard';
import { EmployeePhotoUploader } from './EmployeePhotoUploader';
import { SkillLevelEditor } from './SkillLevelEditor';
import { SkillCard } from './SkillCard';
import { formatCm } from '../utils/layoutCalculator';

export type CardDraft = Omit<EmployeeCard, 'id' | 'createdAt' | 'updatedAt'>;

interface EmployeeCardFormProps {
  draft: CardDraft;
  editingCardId: string | null;
  errors: { employeeNumber?: string; employeeName?: string };
  footer: DocumentFooterSettings;
  cardWidthCm: number;
  cardHeightCm: number;
  embedded?: boolean;
  onChange: (next: CardDraft) => void;
  onSubmit: (prepareNewAfter: boolean) => void;
  onCancelEdit: () => void;
  onResetForm: () => void;
  onDownloadDraftSingle: () => void;
}

export const EmployeeCardForm: React.FC<EmployeeCardFormProps> = ({
  draft,
  editingCardId,
  errors,
  footer,
  cardWidthCm,
  cardHeightCm,
  embedded = false,
  onChange,
  onSubmit,
  onCancelEdit,
  onResetForm,
  onDownloadDraftSingle,
}) => {
  const photoAspectRatio = getPhotoBoxAspectRatio(cardWidthCm, cardHeightCm);

  const previewCard: EmployeeCard = {
    ...draft,
    id: editingCardId || 'draft-preview',
    createdAt: 0,
    updatedAt: 0,
  };

  const updateField = <K extends keyof CardDraft>(field: K, value: CardDraft[K]) => {
    onChange({
      ...draft,
      [field]: value,
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(false);
  };

  const innerContent = (
    <>
      <div className={`flex flex-wrap items-center justify-between gap-3 ${embedded ? 'pb-4 mb-5 border-b border-slate-200' : 'px-5 py-4 border-b border-slate-200'}`}>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {editingCardId ? 'Editing Existing Employee Card' : 'Manual Employee Entry'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {editingCardId
              ? `Updating card ${draft.employeeNumber || ''} — saving replaces the existing record without creating a duplicate.`
              : 'Enter employee details, upload a photograph, and assign production skill levels.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {editingCardId && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="button"
            onClick={onResetForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Form
          </button>
        </div>
      </div>

      <form onSubmit={handleFormSubmit} className={embedded ? '' : 'p-5'}>
          <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
            {/* Left Column: Employee Metadata + Photo + Skills */}
            <div className="space-y-6 min-w-0">
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">Employee Information</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Employee Number */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="emp-number"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Employee Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="emp-number"
                      type="text"
                      value={draft.employeeNumber}
                      onChange={(e) => updateField('employeeNumber', e.target.value)}
                      placeholder="e.g., ILFTE5022"
                      className={`w-full px-3 py-2 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 transition-colors ${
                        errors.employeeNumber ? 'border-red-400' : 'border-slate-300 hover:border-slate-400'
                      }`}
                    />
                    {errors.employeeNumber && (
                      <p className="flex items-center gap-1 text-xs text-red-600" role="alert">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {errors.employeeNumber}
                      </p>
                    )}
                  </div>

                  {/* Employee Name */}
                  <div className="space-y-1.5">
                    <label htmlFor="emp-name" className="block text-xs font-semibold text-slate-700">
                      Employee Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="emp-name"
                      type="text"
                      value={draft.employeeName}
                      onChange={(e) => updateField('employeeName', e.target.value)}
                      placeholder="e.g., SOHEL RANA"
                      className={`w-full px-3 py-2 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 transition-colors ${
                        errors.employeeName ? 'border-red-400' : 'border-slate-300 hover:border-slate-400'
                      }`}
                    />
                    {errors.employeeName && (
                      <p className="flex items-center gap-1 text-xs text-red-600" role="alert">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {errors.employeeName}
                      </p>
                    )}
                  </div>

                  {/* Production Line */}
                  <div className="space-y-1.5">
                    <label htmlFor="prod-line" className="block text-xs font-semibold text-slate-700">
                      Production Line
                    </label>
                    <input
                      id="prod-line"
                      type="text"
                      value={draft.productionLine}
                      onChange={(e) => updateField('productionLine', e.target.value)}
                      placeholder="e.g., SMT Line -1"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-400 transition-colors"
                    />
                  </div>

                  {/* Gender */}
                  <div className="space-y-1.5">
                    <label htmlFor="gender" className="block text-xs font-semibold text-slate-700">
                      Gender
                    </label>
                    <select
                      id="gender"
                      value={draft.gender}
                      onChange={(e) => updateField('gender', e.target.value as GenderValue)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400 transition-colors cursor-pointer"
                    >
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* ID Card Issue Date */}
                  <div className="space-y-1.5">
                    <label htmlFor="issue-date" className="block text-xs font-semibold text-slate-700">
                      ID Card Issue Date
                    </label>
                    <input
                      id="issue-date"
                      type="date"
                      value={draft.issueDate}
                      onChange={(e) => updateField('issueDate', e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400 transition-colors tabular-nums"
                    />
                  </div>

                  {/* Issued By */}
                  <div className="space-y-1.5">
                    <label htmlFor="issued-by" className="block text-xs font-semibold text-slate-700">
                      Issued By
                    </label>
                    <input
                      id="issued-by"
                      type="text"
                      value={draft.issuedBy}
                      onChange={(e) => updateField('issuedBy', e.target.value)}
                      placeholder="e.g., JAYAMANI"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-400 transition-colors"
                    />
                  </div>

                  {/* Skill Revision Number */}
                  <div className="space-y-1.5">
                    <label htmlFor="rev-num" className="block text-xs font-semibold text-slate-700">
                      Skill Revision Number
                    </label>
                    <input
                      id="rev-num"
                      type="text"
                      value={draft.skillRevisionNumber}
                      onChange={(e) => updateField('skillRevisionNumber', e.target.value)}
                      placeholder="e.g., 04"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-400 transition-colors tabular-nums"
                    />
                  </div>

                  {/* Skill Revision Date */}
                  <div className="space-y-1.5">
                    <label htmlFor="rev-date" className="block text-xs font-semibold text-slate-700">
                      Skill Revision Date
                    </label>
                    <input
                      id="rev-date"
                      type="date"
                      value={draft.skillRevisionDate}
                      onChange={(e) => updateField('skillRevisionDate', e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400 transition-colors tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <EmployeePhotoUploader
                photoDataUrl={draft.photoDataUrl}
                aspectRatio={photoAspectRatio}
                onChange={(nextUrl) => updateField('photoDataUrl', nextUrl)}
              />

              <SkillLevelEditor
                skills={draft.skills}
                onChange={(nextSkills) => updateField('skills', nextSkills)}
              />

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  {editingCardId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  {editingCardId ? 'Update Card' : 'Add Card to Collection'}
                </button>

                <button
                  type="button"
                  onClick={() => onSubmit(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-blue-200 bg-blue-50/80 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {editingCardId ? 'Update & Start New' : 'Save & Add Another Card'}
                </button>
              </div>
            </div>

            {/* Right Column: Live Proportional Card Preview */}
            <div className="xl:sticky xl:top-20 space-y-3 min-w-0">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Live Card Preview</h3>
                  <p className="text-[11px] text-slate-500">Updates instantly as you type or upload a photo.</p>
                </div>
                <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                  {formatCm(cardWidthCm)} × {formatCm(cardHeightCm)} cm
                </span>
              </div>

              <div className="drafting-surface p-5 sm:p-7 rounded-xl border border-slate-200/90 flex items-center justify-center">
                <div
                  className="w-full max-w-[540px] paper-shadow bg-white ring-1 ring-slate-900/5"
                  style={{ aspectRatio: `${Math.max(1, cardWidthCm)} / ${Math.max(1, cardHeightCm)}` }}
                >
                  <SkillCard
                    card={previewCard}
                    footer={footer}
                    cardWidthCm={cardWidthCm}
                    cardHeightCm={cardHeightCm}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
                <span className="font-mono text-[11px]">Template: {footer.docNo}</span>
                <button
                  type="button"
                  onClick={onDownloadDraftSingle}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export This Card PDF
                </button>
              </div>
            </div>
          </div>
        </form>
      </>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <section id="editor" className="scroll-mt-20">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {innerContent}
      </div>
    </section>
  );
};
