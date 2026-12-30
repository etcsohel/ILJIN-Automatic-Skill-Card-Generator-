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
  FileArchive,
  CheckSquare,
  Square,
  ArrowUpDown,
} from 'lucide-react';
import { EmployeeCard, PRODUCTION_OPERATIONS } from '../types/skillCard';

export type SortField = 'order' | 'employeeNumber' | 'employeeName' | 'productionLine' | 'skills';

interface CardCollectionProps {
  cards: EmployeeCard[];
  editingCardId: string | null;
  selectedIds: Set<string>;
  onToggleSelect: (cardId: string) => void;
  onSelectAll: (ids: string[]) => void;
  onDeselectAll: () => void;
  onEdit: (card: EmployeeCard) => void;
  onDuplicate: (card: EmployeeCard) => void;
  onDelete: (cardId: string) => void;
  onClearAll: () => void;
  onMoveCard: (cardId: string, direction: 'up' | 'down') => void;
  onDownloadSingle: (card: EmployeeCard) => void;
  onDownloadSelectedCombined: () => void;
  onDownloadSelectedZip: () => void;
  onAddNewFocus: () => void;
}

export const CardCollection: React.FC<CardCollectionProps> = ({
  cards,
  editingCardId,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onDeselectAll,
  onEdit,
  onDuplicate,
  onDelete,
  onClearAll,
  onMoveCard,
  onDownloadSingle,
  onDownloadSelectedCombined,
  onDownloadSelectedZip,
  onAddNewFocus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('order');
  const [sortAsc, setSortAsc] = useState(true);
  const [pendingDeleteCard, setPendingDeleteCard] = useState<EmployeeCard | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const displayedCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? cards.filter(
          (c) =>
            c.employeeNumber.toLowerCase().includes(q) ||
            c.employeeName.toLowerCase().includes(q) ||
            c.productionLine.toLowerCase().includes(q) ||
            (c.source || 'manual').toLowerCase().includes(q)
        )
      : [...cards];

    if (sortField === 'order') {
      return sortAsc ? filtered : [...filtered].reverse();
    }

    return filtered.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'employeeNumber') {
        cmp = a.employeeNumber.localeCompare(b.employeeNumber, undefined, { numeric: true });
      } else if (sortField === 'employeeName') {
        cmp = a.employeeName.localeCompare(b.employeeName);
      } else if (sortField === 'productionLine') {
        cmp = (a.productionLine || '').localeCompare(b.productionLine || '');
      } else if (sortField === 'skills') {
        const countA = PRODUCTION_OPERATIONS.filter((op) => Boolean(a.skills[op.key])).length;
        const countB = PRODUCTION_OPERATIONS.filter((op) => Boolean(b.skills[op.key])).length;
        cmp = countA - countB;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [cards, searchQuery, sortField, sortAsc]);

  const isCustomView = searchQuery.trim().length > 0 || sortField !== 'order' || !sortAsc;
  const visibleIds = displayedCards.map((c) => c.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const selectedCount = cards.filter((c) => selectedIds.has(c.id)).length;

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  return (
    <section id="collection" className="scroll-mt-20">
      <div className="studio-card rounded-2xl overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200/80 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums">02</span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 leading-tight">Unified Card Data</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {cards.length} {cards.length === 1 ? 'card' : 'cards'} total
                {selectedCount > 0 ? ` · ${selectedCount} selected` : ''} — manual and Excel imports stored together locally.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search number, name, line..."
                aria-label="Search cards"
                className="w-52 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 hover:border-slate-400 transition-colors"
              />
            </div>

            <select
              value={sortField}
              onChange={(e) => {
                setSortField(e.target.value as SortField);
                setSortAsc(true);
              }}
              aria-label="Sort cards by"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-700 cursor-pointer"
            >
              <option value="order">Sort: Print Order</option>
              <option value="employeeNumber">Sort: Emp. Number</option>
              <option value="employeeName">Sort: Name</option>
              <option value="productionLine">Sort: Prod. Line</option>
              <option value="skills">Sort: Skills Count</option>
            </select>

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

        {/* Multi-Select Action Bar */}
        {cards.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-slate-50/80 border-b border-slate-200 text-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  allVisibleSelected ? onDeselectAll() : onSelectAll(visibleIds)
                }
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-blue-700 cursor-pointer"
              >
                {allVisibleSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                {allVisibleSelected ? 'Deselect All' : 'Select All'}
              </button>
              {selectedCount > 0 && (
                <button
                  type="button"
                  onClick={onDeselectAll}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Clear selection ({selectedCount})
                </button>
              )}
            </div>

            {selectedCount > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onDownloadSelectedCombined}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  Export Selected PDF ({selectedCount})
                </button>
                <button
                  type="button"
                  onClick={onDownloadSelectedZip}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  <FileArchive className="w-3 h-3" />
                  Selected ZIP ({selectedCount})
                </button>
              </div>
            )}
          </div>
        )}

        {cards.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
              <UserSquare2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">Your card collection is empty</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                Create an employee card manually, import an Excel/CSV batch, or upload a ZIP archive of employee photographs above to get started.
              </p>
            </div>
            <button
              type="button"
              onClick={onAddNewFocus}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Employee Card
            </button>
          </div>
        ) : displayedCards.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">No matching cards found</p>
            <p className="text-xs text-slate-500">
              No card matches &ldquo;{searchQuery}&rdquo;. Try another employee number, name, or line.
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
                  <th className="py-2.5 pl-5 pr-2 w-9">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={() =>
                        allVisibleSelected ? onDeselectAll() : onSelectAll(visibleIds)
                      }
                      aria-label="Select all visible cards"
                      className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-2 w-10">#</th>
                  <th className="py-2.5 px-2">Photo</th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('employeeNumber')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Emp. No.
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('employeeName')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Employee Name
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('productionLine')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Production Line
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('skills')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Skills
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                  <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {displayedCards.map((card, visibleIndex) => {
                  const actualIndex = cards.findIndex((c) => c.id === card.id);
                  const assignedSkills = PRODUCTION_OPERATIONS.filter((op) =>
                    Boolean(card.skills[op.key])
                  );
                  const isEditing = editingCardId === card.id;
                  const isSelected = selectedIds.has(card.id);

                  return (
                    <tr
                      key={card.id}
                      className={`transition-colors ${
                        isEditing
                          ? 'bg-blue-50/70'
                          : isSelected
                          ? 'bg-blue-50/40'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-2.5 pl-5 pr-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect(card.id)}
                          aria-label={`Select ${card.employeeName}`}
                          className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-2 font-mono text-slate-500 tabular-nums">
                        {actualIndex + 1}
                      </td>
                      <td className="py-2.5 px-2">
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
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {card.source === 'excel' ? 'Excel' : 'Manual'}
                        {card.photoSource === 'zip' && (
                          <span className="text-slate-400"> · ZIP photo</span>
                        )}
                        {card.photoSource === 'manual' && card.photoDataUrl && (
                          <span className="text-slate-400"> · Manual photo</span>
                        )}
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
                            disabled={isCustomView || visibleIndex === 0}
                            onClick={() => onMoveCard(card.id, 'up')}
                            title="Move card up"
                            aria-label={`Move ${card.employeeName} up`}
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isCustomView || visibleIndex === displayedCards.length - 1}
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

      {/* Delete Single Card Confirmation */}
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
                  Remove <strong>{pendingDeleteCard.employeeName}</strong> ({pendingDeleteCard.employeeNumber}) from your collection? This cannot be undone.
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

      {/* Clear All Confirmation */}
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
                  Every employee record in your collection will be permanently removed from this browser.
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
