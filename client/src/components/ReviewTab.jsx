import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Plus,
  Copy,
  Edit2,
  Trash2,
  Check,
  X,
  Link2,
  AlertTriangle,
  Ban,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  PRIORITY_META,
  PROVENANCE_LABELS,
  SCOPE_LABELS,
  STATUS_META,
} from '../data/samples.js';
import { copyTextToClipboard, formatSingleRequirement } from '../utils/exporters.js';

const CATEGORY_KEYS = Object.keys(CATEGORY_LABELS);

export function ReviewTab({
  findings,
  selectedFindingId,
  statusFilter,
  onChangeStatusFilter,
  onSelectFinding,
  onUpdateFinding,
  onAddFinding,
  onDeleteFinding,
  onNotify,
  onOpenMobileDrawer,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [addDraft, setAddDraft] = useState({
    title: '',
    description: '',
    category: 'deliverables',
    status: 'Confirmed',
    priority: 'High',
    exactQuote: '',
    isDeliverable: true,
    scopeDisposition: 'in_scope',
  });
  const listRef = useRef(null);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return findings;
    return findings.filter((f) => f.status === statusFilter);
  }, [findings, statusFilter]);

  useEffect(() => {
    if (!selectedFindingId || !listRef.current) return;
    const row = listRef.current.querySelector(`[data-row-id="${selectedFindingId}"]`);
    if (row && typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedFindingId]);

  const startEdit = (f) => {
    setEditingId(f.id);
    setEditDraft({
      title: f.title,
      description: f.description,
      category: f.category,
      status: f.status,
      priority: f.priority,
      scopeDisposition: f.scopeDisposition,
      isDeliverable: f.isDeliverable,
      exactQuote: f.exactQuote || '',
      clarificationQuestion: f.clarificationQuestion || '',
    });
  };

  const saveEdit = (id) => {
    if (!editDraft.title?.trim()) return;
    onUpdateFinding(id, {
      ...editDraft,
      title: editDraft.title.trim(),
      description: editDraft.description.trim() || editDraft.title.trim(),
      exactQuote: editDraft.status === 'Missing' ? null : editDraft.exactQuote,
    });
    setEditingId(null);
    onNotify('Requirement updated and brief synced.');
  };

  const handleQuickStatus = (f, nextStatus) => {
    const wasConfirmedDeliverable = f.status === 'Confirmed' && f.isDeliverable;
    onUpdateFinding(f.id, { status: nextStatus });
    if (wasConfirmedDeliverable && nextStatus !== 'Confirmed') {
      onNotify(`Moved to ${nextStatus} — removed from deliverables & restored question.`, 'info');
    } else {
      onNotify(`Marked as ${nextStatus}.`);
    }
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!addDraft.title.trim()) return;
    onAddFinding(addDraft);
    setAddDraft({
      title: '',
      description: '',
      category: 'deliverables',
      status: 'Confirmed',
      priority: 'High',
      exactQuote: '',
      isDeliverable: true,
      scopeDisposition: 'in_scope',
    });
    setShowAddForm(false);
    onNotify('New requirement added.');
  };

  const handleCopyOne = async (f) => {
    const res = await copyTextToClipboard(formatSingleRequirement(f));
    onNotify(res.ok ? 'Requirement copied.' : 'Copy failed — please select and copy manually.', res.ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-4">
      {/* Filter & Add bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter findings by status">
          {['All', 'Confirmed', 'Unclear', 'Missing'].map((status) => {
            const active = statusFilter === status;
            const count = status === 'All' ? findings.length : findings.filter((f) => f.status === status).length;
            return (
              <button
                key={status}
                type="button"
                onClick={() => onChangeStatusFilter(status)}
                aria-pressed={active}
                className={`px-3 py-1 rounded-full text-[12.5px] font-medium border transition-colors ${
                  active
                    ? 'bg-[#202124] text-white border-[#202124]'
                    : 'bg-white text-[#69716D] border-[#E5E7E4] hover:text-[#202124] hover:border-[#C9CEC8]'
                }`}
              >
                {status} <span className={active ? 'opacity-80' : 'text-[#8C938F]'}>({count})</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-[12.5px] font-medium text-[#147D64] bg-[#EAF7F1] hover:bg-[#DDF2E8] border border-[#B8E0CE] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add finding</span>
        </button>
      </div>

      {/* Inline Add Finding Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="p-4 rounded-[12px] bg-[#FAFAF8] border border-[#E5E7E4] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-semibold text-[#202124]">Add requirement or decision</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1 text-[#69716D] hover:text-[#202124]"
              aria-label="Cancel add finding"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Requirement title (e.g., Responsive mobile menu)"
              value={addDraft.title}
              onChange={(e) => setAddDraft({ ...addDraft, title: e.target.value })}
              className="px-3 py-2 rounded-[8px] bg-white border border-[#E5E7E4] text-[13.5px] text-[#202124]"
            />
            <select
              value={addDraft.category}
              onChange={(e) => setAddDraft({ ...addDraft, category: e.target.value })}
              className="px-3 py-2 rounded-[8px] bg-white border border-[#E5E7E4] text-[13.5px] text-[#202124]"
            >
              {CATEGORY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {CATEGORY_LABELS[k]}
                </option>
              ))}
            </select>
            <select
              value={addDraft.status}
              onChange={(e) =>
                setAddDraft({
                  ...addDraft,
                  status: e.target.value,
                  isDeliverable: e.target.value === 'Confirmed' && addDraft.isDeliverable,
                })
              }
              className="px-3 py-2 rounded-[8px] bg-white border border-[#E5E7E4] text-[13.5px] text-[#202124]"
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Unclear">Unclear</option>
              <option value="Missing">Missing</option>
            </select>
            <select
              value={addDraft.priority}
              onChange={(e) => setAddDraft({ ...addDraft, priority: e.target.value })}
              className="px-3 py-2 rounded-[8px] bg-white border border-[#E5E7E4] text-[13.5px] text-[#202124]"
            >
              <option value="Critical">Critical priority</option>
              <option value="High">High priority</option>
              <option value="Medium">Medium priority</option>
              <option value="Low">Low priority</option>
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Concise description..."
            value={addDraft.description}
            onChange={(e) => setAddDraft({ ...addDraft, description: e.target.value })}
            className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#E5E7E4] text-[13.5px] text-[#202124]"
          />
          {addDraft.status !== 'Missing' && (
            <input
              type="text"
              placeholder="Optional exact supporting quote from original request"
              value={addDraft.exactQuote}
              onChange={(e) => setAddDraft({ ...addDraft, exactQuote: e.target.value })}
              className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#E5E7E4] text-[13px] text-[#202124]"
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-[13px] text-[#202124]">
              <input
                type="checkbox"
                checked={addDraft.isDeliverable}
                disabled={addDraft.status !== 'Confirmed'}
                onChange={(e) => setAddDraft({ ...addDraft, isDeliverable: e.target.checked })}
                className="rounded border-[#C9CEC8] text-[#147D64] focus:ring-[#147D64]"
              />
              Include in confirmed deliverables checklist
            </label>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-[8px] bg-[#147D64] hover:bg-[#10654F] text-white text-[13px] font-medium transition-colors"
            >
              Save finding
            </button>
          </div>
        </form>
      )}

      {/* Document-style Finding Rows */}
      <div
        ref={listRef}
        className="bg-white border border-[#E5E7E4] rounded-[12px] divide-y divide-[#E5E7E4] overflow-hidden shadow-subtle"
      >
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-[13.5px] text-[#69716D]">
            No findings match the current filter.
          </div>
        ) : (
          filtered.map((f) => {
            const isSelected = selectedFindingId === f.id;
            const isEditing = editingId === f.id;
            const statusMeta = STATUS_META[f.status] || STATUS_META.Unclear;
            const prioMeta = PRIORITY_META[f.priority] || PRIORITY_META.Medium;
            const hasLinkedQuote =
              f.status !== 'Missing' &&
              typeof f.sourceStart === 'number' &&
              typeof f.sourceEnd === 'number';

            if (isEditing) {
              return (
                <div key={f.id} data-row-id={f.id} className="p-4 bg-[#FAFAF8] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      aria-label="Requirement title"
                      className="px-3 py-1.5 rounded-[8px] bg-white border border-[#E5E7E4] text-[13.5px] font-medium text-[#202124]"
                    />
                    <div className="flex gap-2">
                      <select
                        value={editDraft.status}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            status: e.target.value,
                            isDeliverable: e.target.value === 'Confirmed' ? editDraft.isDeliverable : false,
                          })
                        }
                        aria-label="Status"
                        className="flex-1 px-2.5 py-1.5 rounded-[8px] bg-white border border-[#E5E7E4] text-[13px]"
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Unclear">Unclear</option>
                        <option value="Missing">Missing</option>
                      </select>
                      <select
                        value={editDraft.priority}
                        onChange={(e) => setEditDraft({ ...editDraft, priority: e.target.value })}
                        aria-label="Priority"
                        className="flex-1 px-2.5 py-1.5 rounded-[8px] bg-white border border-[#E5E7E4] text-[13px]"
                      >
                        <option value="Critical">Critical</option>
                        <option value="High">High</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={editDraft.description}
                    onChange={(e) => setEditDraft({ ...editDraft, description: e.target.value })}
                    aria-label="Description"
                    className="w-full px-3 py-1.5 rounded-[8px] bg-white border border-[#E5E7E4] text-[13px]"
                  />
                  {editDraft.status !== 'Missing' && (
                    <input
                      type="text"
                      value={editDraft.clarificationQuestion}
                      onChange={(e) => setEditDraft({ ...editDraft, clarificationQuestion: e.target.value })}
                      placeholder="Clarification question (if unclear)"
                      aria-label="Clarification question"
                      className="w-full px-3 py-1.5 rounded-[8px] bg-white border border-[#E5E7E4] text-[12.5px]"
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={editDraft.scopeDisposition}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            scopeDisposition: e.target.value,
                            isDeliverable: e.target.value === 'in_scope' ? editDraft.isDeliverable : false,
                          })
                        }
                        aria-label="Scope disposition"
                        className="px-2.5 py-1 rounded-[8px] bg-white border border-[#E5E7E4] text-[12.5px]"
                      >
                        <option value="in_scope">In scope</option>
                        <option value="needs_clarification">Needs clarification</option>
                        <option value="future_option">Future option</option>
                        <option value="excluded">Excluded</option>
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-[12.5px] text-[#202124]">
                        <input
                          type="checkbox"
                          checked={editDraft.isDeliverable}
                          disabled={editDraft.status !== 'Confirmed' || editDraft.scopeDisposition !== 'in_scope'}
                          onChange={(e) => setEditDraft({ ...editDraft, isDeliverable: e.target.checked })}
                          className="rounded border-[#C9CEC8]"
                        />
                        Deliverable
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1 rounded-[8px] text-[12.5px] text-[#69716D] hover:bg-white border border-[#E5E7E4]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(f.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-[8px] bg-[#147D64] hover:bg-[#10654F] text-white text-[12.5px] font-medium"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={f.id}
                data-row-id={f.id}
                onClick={() => onSelectFinding(f.id, hasLinkedQuote)}
                className={`p-4 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#EAF7F1]/55'
                    : 'hover:bg-[#FAFAF8]'
                }`}
              >
                {/* Row top metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                      {f.status}
                    </span>

                    <span className="text-[11.5px] font-medium text-[#69716D]">
                      {CATEGORY_LABELS[f.category] || f.category}
                    </span>

                    {f.conflictGroup && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FCEEEE] text-[#A23B3B] border border-[#F0CFCF]">
                        <AlertTriangle className="w-3 h-3" />
                        Conflict
                      </span>
                    )}

                    {f.scopeDisposition === 'excluded' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F2] text-[#4E5752] border border-[#D8DCD8]">
                        <Ban className="w-3 h-3" />
                        Excluded
                      </span>
                    )}

                    {f.scopeDisposition === 'future_option' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FDF6E9] text-[#B7791F] border border-[#F0D5A8]">
                        <Clock className="w-3 h-3" />
                        Future possibility
                      </span>
                    )}

                    {f.unverifiedEvidence && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#FDF6E9] text-[#B7791F] border border-[#F0D5A8]">
                        <ShieldAlert className="w-3 h-3" />
                        Unverified quote
                      </span>
                    )}

                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium border ${prioMeta.className}`}>
                      {f.priority}
                    </span>
                  </div>

                  {/* Action icons */}
                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {f.status !== 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(f, 'Confirmed')}
                        title="Confirm requirement"
                        className="px-2 py-1 rounded-[6px] text-[11.5px] font-medium text-[#168260] hover:bg-[#EAF7F1] transition-colors"
                      >
                        Confirm
                      </button>
                    )}
                    {f.status === 'Confirmed' && (
                      <button
                        type="button"
                        onClick={() => handleQuickStatus(f, 'Unclear')}
                        title="Move to Unclear (removes from deliverables)"
                        className="px-2 py-1 rounded-[6px] text-[11.5px] font-medium text-[#B7791F] hover:bg-[#FDF6E9] transition-colors"
                      >
                        Mark unclear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(f)}
                      title="Edit requirement"
                      aria-label={`Edit ${f.title}`}
                      className="p-1.5 rounded-[6px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2] transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyOne(f)}
                      title="Copy requirement"
                      aria-label={`Copy ${f.title}`}
                      className="p-1.5 rounded-[6px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2] transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteFinding(f.id);
                        onNotify('Requirement removed.');
                      }}
                      title="Delete requirement"
                      aria-label={`Delete ${f.title}`}
                      className="p-1.5 rounded-[6px] text-[#69716D] hover:text-[#A23B3B] hover:bg-[#FCEEEE] transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Title & description */}
                <h3 className="text-[14.5px] font-semibold text-[#202124] leading-snug mb-1">
                  {f.title}
                </h3>
                <p className="text-[13.5px] text-[#69716D] leading-relaxed">
                  {f.description}
                </p>

                {/* Client confirmed answer kept separate from original evidence */}
                {f.clientAnswer && (
                  <div className="mt-2 px-3 py-1.5 rounded-[8px] bg-[#EAF7F1] border border-[#B8E0CE] text-[12.5px] text-[#10654F]">
                    <span className="font-semibold">Client answer: </span>
                    {f.clientAnswer}
                  </div>
                )}

                {/* Evidence line */}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                  {hasLinkedQuote ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectFinding(f.id, true);
                        if (onOpenMobileDrawer) onOpenMobileDrawer();
                      }}
                      className="inline-flex items-center gap-1 text-[#147D64] hover:text-[#10654F] font-medium max-w-full"
                    >
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate italic">“{f.exactQuote}”</span>
                    </button>
                  ) : f.status === 'Missing' ? (
                    <span className="text-[#83529B] italic">No source quotation — missing from request</span>
                  ) : null}

                  <span className="text-[#8C938F]">
                    {PROVENANCE_LABELS[f.provenance] || f.provenance}
                  </span>
                  {f.isDeliverable && f.status === 'Confirmed' && (
                    <span className="text-[#168260] font-medium">· Deliverable</span>
                  )}
                  {f.scopeDisposition !== 'in_scope' && f.scopeDisposition !== 'needs_clarification' && (
                    <span className="text-[#69716D]">· {SCOPE_LABELS[f.scopeDisposition]}</span>
                  )}
                </div>

                {/* Rationale */}
                <p className="mt-1.5 text-[12px] text-[#8C938F] leading-snug">
                  Why: {f.rationale}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
