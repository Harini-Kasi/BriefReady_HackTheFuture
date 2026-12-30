import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Link2,
  Plus,
  Copy,
  Ban,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { CATEGORY_LABELS, PROVENANCE_LABELS } from '../data/samples.js';

export function DeliverablesTab({
  deliverables,
  onToggleDone,
  onAddDeliverable,
  onDemoteToUnclear,
  onSelectFinding,
  onCopyChecklist,
  onOpenMobileDrawer,
  onNotify,
}) {
  const { committed, unresolved, excluded } = deliverables;
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('deliverables');

  const completedCount = committed.filter((d) => d.isCompleted).length;

  const grouped = useMemo(() => {
    const map = new Map();
    for (const item of committed) {
      const cat = item.category || 'deliverables';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push(item);
    }
    return Array.from(map.entries());
  }, [committed]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddDeliverable({
      title: newTitle.trim(),
      description: newTitle.trim(),
      category: newCategory,
      status: 'Confirmed',
      priority: 'High',
      isDeliverable: true,
      scopeDisposition: 'in_scope',
    });
    setNewTitle('');
    onNotify('Confirmed deliverable added.');
  };

  return (
    <div className="space-y-6">
      {/* Header + Quick Add */}
      <div className="bg-white border border-[#E5E7E4] rounded-[12px] p-4 shadow-subtle">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#202124]">
              Confirmed deliverables checklist
            </h2>
            <p className="text-[12.5px] text-[#69716D]">
              {committed.length === 0
                ? 'No confirmed in-scope deliverables yet.'
                : `${completedCount} of ${committed.length} completed · Only confirmed, in-scope items appear here`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCopyChecklist}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] text-[12.5px] font-medium text-[#202124] transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy checklist
          </button>
        </div>

        {/* Add deliverable */}
        <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Add a confirmed deliverable..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-[#FAFAF8] text-[13.5px] text-[#202124]"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            aria-label="Deliverable category"
            className="px-2.5 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-[#FAFAF8] text-[13px] text-[#202124]"
          >
            <option value="deliverables">Deliverables</option>
            <option value="features">Features</option>
            <option value="integrations">Integrations</option>
            <option value="design_preferences">Design</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-3.5 py-1.5 rounded-[8px] bg-[#147D64] hover:bg-[#10654F] text-white text-[13px] font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>
      </div>

      {/* Grouped Confirmed Deliverables */}
      {grouped.length > 0 ? (
        <div className="space-y-4">
          {grouped.map(([category, items]) => (
            <div key={category} className="bg-white border border-[#E5E7E4] rounded-[12px] overflow-hidden shadow-subtle">
              <div className="px-4 py-2.5 bg-[#FAFAF8] border-b border-[#E5E7E4] flex items-center justify-between">
                <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.04em] text-[#69716D]">
                  {CATEGORY_LABELS[category] || category}
                </h3>
                <span className="text-[12px] text-[#8C938F]">
                  {items.length} item{items.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="divide-y divide-[#E5E7E4]">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3.5 flex items-start gap-3 hover:bg-[#FAFAF8] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleDone(item.id)}
                      aria-label={`${item.isCompleted ? 'Unmark' : 'Mark'} ${item.title} as complete`}
                      className="mt-0.5 text-[#147D64] hover:text-[#10654F] shrink-0"
                    >
                      {item.isCompleted ? (
                        <CheckSquare className="w-4.5 h-4.5" />
                      ) : (
                        <Square className="w-4.5 h-4.5 text-[#9AA19D]" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-[14px] font-medium ${
                            item.isCompleted ? 'line-through text-[#8C938F]' : 'text-[#202124]'
                          }`}
                        >
                          {item.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onDemoteToUnclear(item.id);
                            onNotify('Moved to Unclear — removed from checklist and question restored.', 'info');
                          }}
                          className="text-[11.5px] text-[#B7791F] hover:underline font-medium"
                        >
                          Move to unclear
                        </button>
                      </div>
                      <p className="text-[12.5px] text-[#69716D] mt-0.5 leading-snug">
                        {item.clientAnswer || item.description}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
                        {item.exactQuote && typeof item.sourceStart === 'number' && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFinding(item.id, true);
                              if (onOpenMobileDrawer) onOpenMobileDrawer();
                            }}
                            className="inline-flex items-center gap-1 text-[#147D64] hover:underline max-w-full"
                          >
                            <Link2 className="w-3 h-3 shrink-0" />
                            <span className="truncate italic">“{item.exactQuote}”</span>
                          </button>
                        )}
                        <span className="text-[#8C938F]">
                          {PROVENANCE_LABELS[item.provenance] || item.provenance}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-dashed border-[#D5D8D4] rounded-[12px] p-8 text-center text-[13.5px] text-[#69716D]">
          No confirmed deliverables yet. Confirm requirements in the Review tab or resolve client questions to populate this checklist.
        </div>
      )}

      {/* Visibly Separated: Unresolved Items */}
      {unresolved.length > 0 && (
        <section aria-labelledby="unresolved-heading" className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <AlertCircle className="w-4 h-4 text-[#B7791F]" />
            <h3 id="unresolved-heading" className="text-[13.5px] font-semibold text-[#202124]">
              Unresolved items — not yet commitments ({unresolved.length})
            </h3>
          </div>
          <div className="bg-[#FDF6E9]/45 border border-[#F0D5A8] rounded-[12px] divide-y divide-[#F0D5A8]/70 overflow-hidden">
            {unresolved.map((item) => (
              <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[#202124] truncate">{item.title}</div>
                  <div className="text-[12px] text-[#69716D] truncate">{item.description}</div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white border border-[#F0D5A8] text-[#B7791F]">
                  {item.scopeDisposition === 'future_option' ? (
                    <>
                      <Clock className="w-3 h-3" />
                      Future option
                    </>
                  ) : (
                    item.status
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Visibly Separated: Explicitly Excluded Items */}
      {excluded.length > 0 && (
        <section aria-labelledby="excluded-heading" className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <Ban className="w-4 h-4 text-[#69716D]" />
            <h3 id="excluded-heading" className="text-[13.5px] font-semibold text-[#202124]">
              Explicitly excluded from scope ({excluded.length})
            </h3>
          </div>
          <div className="bg-[#F3F4F2]/70 border border-[#D8DCD8] rounded-[12px] divide-y divide-[#DCE0DC] overflow-hidden">
            {excluded.map((item) => (
              <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[#4E5752] line-through truncate">
                    {item.title}
                  </div>
                  <div className="text-[12px] text-[#69716D] truncate">{item.description}</div>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white border border-[#D8DCD8] text-[#4E5752]">
                  Excluded
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
