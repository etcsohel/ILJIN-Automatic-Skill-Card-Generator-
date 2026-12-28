import React, { useMemo, useState } from 'react';
import {
  Search,
  Edit3,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  Download,
  UserSquare2,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import { EmployeeCard, PRODUCTION_OPERATIONS } from '../types/skillCard';

interface CardCollectionProps {
  cards: EmployeeCard[];
  editingCardId: string | null;
  onEdit: (card: EmployeeCard) => void;
  onDuplicate: (card: EmployeeCard) => void;
  onDelete: (cardId: string) => void;
  onClearAll: () => void;
  onMoveCard: (cardId: string, direction: 'up' | 'down') => void;
  onDownloadSingle: (card: EmployeeCard) => void;
  onAddNewFocus: () => void;
}

export const CardCollection: React.FC<CardCollectionProps> = ({
  cards,
  editingCardId,
  onEdit,
  onDuplicate,
  onDelete,
  onClearAll,
  onMoveCard,
  onDownloadSingle,
  onAddNewFocus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteCard, setPendingDeleteCard] = useState<EmployeeCard | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.employeeNumber.toLowerCase().includes(q) ||
        c.employeeName.toLowerCase().includes(q) ||
        c.productionLine.toLowerCase().includes(q)
    );
  }, [cards, searchQuery]);

  const isSearching = searchQuery.trim().length > 0;

  return (
    <section id="collection" className="scroll-mt-20">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">2. Created Cards</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {cards.length} {cards.length === 1 ? 'card' : 'cards'} saved locally in your browser. Order here matches PDF print sequence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Emp. No. or name..."
                aria-label="Search cards by employee number or name"
                className="w-56 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-400 transition-colors"
              />
            </div>

            {cards.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear All
              </button>
            )}
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
              <UserSquare2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">No employee cards created yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Complete the Employee Card Editor above to add your first Skill Identification Card.
              </p>
            </div>
            <button
              type="button"
              onClick={onAddNewFocus}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Card
            </button>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">No matching cards found</p>
            <p className="text-xs text-slate-500">
              No card matches &ldquo;{searchQuery}&rdquo;. Try another employee number or name.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 pl-5 pr-2 w-12">#</th>
                  <th className="py-2.5 px-3">Photo</th>
                  <th className="py-2.5 px-3">Employee Number</th>
                  <th className="py-2.5 px-3">Employee Name</th>
                  <th className="py-2.5 px-3">Production Line</th>
                  <th className="py-2.5 px-3">Assigned Skills</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredCards.map((card, visibleIndex) => {
                  const actualIndex = cards.findIndex((c) => c.id === card.id);
                  const assignedSkills = PRODUCTION_OPERATIONS.filter((op) =>
                    Boolean(card.skills[op.key])
                  );
                  const isEditing = editingCardId === card.id;

                  return (
                    <tr
                      key={card.id}
                      className={`transition-colors ${
                        isEditing ? 'bg-blue-50/60' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-2.5 pl-5 pr-2 font-mono text-slate-500 tabular-nums">
                        {actualIndex + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="w-8 h-9 rounded border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                          {card.photoDataUrl ? (
                            <img
                              src={card.photoDataUrl}
                              alt={card.employeeName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {card.employeeNumber}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {card.employeeName}
                        {isEditing && (
                          <span className="ml-2 text-[11px] font-normal text-blue-600">
                            (editing)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {card.productionLine || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {assignedSkills.length > 0
                          ? `${assignedSkills.length} op${assignedSkills.length === 1 ? '' : 's'}`
                          : 'None'}
                      </td>
                      <td className="py-2.5 pl-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            disabled={isSearching || visibleIndex === 0}
                            onClick={() => onMoveCard(card.id, 'up')}
                            title="Move card up"
                            aria-label={`Move ${card.employeeName} up`}
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isSearching || visibleIndex === filteredCards.length - 1}
                            onClick={() => onMoveCard(card.id, 'down')}
                            title="Move card down"
                            aria-label={`Move ${card.employeeName} down`}
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadSingle(card)}
                            title="Download individual PDF"
                            aria-label={`Download PDF for ${card.employeeName}`}
                            className="p-1.5 rounded text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(card)}
                            title="Edit card"
                            aria-label={`Edit ${card.employeeName}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(card)}
                            title="Duplicate card"
                            aria-label={`Duplicate ${card.employeeName}`}
                            className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteCard(card)}
                            title="Delete card"
                            aria-label={`Delete ${card.employeeName}`}
                            className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Single Card Confirmation Dialog */}
      {pendingDeleteCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete employee card"
        >
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Delete employee card?</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Remove <strong>{pendingDeleteCard.employeeName}</strong> ({pendingDeleteCard.employeeNumber}) from your collection? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteCard(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(pendingDeleteCard.id);
                  setPendingDeleteCard(null);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                Delete Card
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Dialog */}
      {confirmClearAll && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm clear all cards"
        >
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Clear all {cards.length} cards?</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Every employee card and attached photograph stored in this browser will be permanently removed.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClearAll(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                Clear All Cards
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
