import React, { useMemo, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, X, Quote } from 'lucide-react';
import { buildEvidenceSegments } from '../utils/evidenceSegments.js';
import { CATEGORY_LABELS, PROVENANCE_LABELS, STATUS_META } from '../data/samples.js';

export function OriginalRequestPanel({
  originalText,
  findings,
  selectedFindingId,
  scrollTargetFindingId,
  highlightVersion,
  onSelectFinding,
  onEditReanalyse,
  onCloseDrawer,
  isDrawer = false,
}) {
  const containerRef = useRef(null);
  const [popoverFindingId, setPopoverFindingId] = useState(null);

  const segments = useMemo(
    () => buildEvidenceSegments(originalText, findings),
    [originalText, findings],
  );

  const linkedFindings = useMemo(
    () =>
      (findings || []).filter(
        (f) =>
          f.status !== 'Missing' &&
          typeof f.sourceStart === 'number' &&
          typeof f.sourceEnd === 'number' &&
          f.sourceEnd > f.sourceStart,
      ),
    [findings],
  );

  const missingCount = useMemo(
    () => (findings || []).filter((f) => f.status === 'Missing').length,
    [findings],
  );

  const activeFinding = useMemo(
    () => (findings || []).find((f) => f.id === (popoverFindingId || selectedFindingId)) || null,
    [findings, popoverFindingId, selectedFindingId],
  );

  // Scroll highlighted phrase into view when triggered from finding list
  useEffect(() => {
    if (!scrollTargetFindingId || !containerRef.current) return;
    const el = containerRef.current.querySelector(`[data-finding-ids~="${scrollTargetFindingId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [scrollTargetFindingId, highlightVersion]);

  const currentIdx = linkedFindings.findIndex((f) => f.id === selectedFindingId);

  const handleStep = (delta) => {
    if (linkedFindings.length === 0) return;
    const nextIdx =
      currentIdx === -1
        ? 0
        : (currentIdx + delta + linkedFindings.length) % linkedFindings.length;
    const next = linkedFindings[nextIdx];
    setPopoverFindingId(next.id);
    onSelectFinding(next.id, true);
  };

  const handleSegmentClick = (findingIds) => {
    if (!findingIds || findingIds.length === 0) return;
    // Cycle if clicking an already-selected overlapping segment
    const curIndex = findingIds.indexOf(selectedFindingId);
    const chosenId = curIndex >= 0 && findingIds.length > 1
      ? findingIds[(curIndex + 1) % findingIds.length]
      : findingIds[0];
    setPopoverFindingId(chosenId);
    onSelectFinding(chosenId, false);
  };

  return (
    <div className={`flex flex-col h-full bg-white ${isDrawer ? '' : 'border border-[#E5E7E4] rounded-[14px] shadow-subtle overflow-hidden'}`}>
      {/* Panel header */}
      <div className="px-4 py-3 border-b border-[#E5E7E4] bg-[#FAFAF8] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-semibold text-[#202124] truncate">
            Original client request
          </h2>
          <p className="text-[11.5px] text-[#69716D]">
            {linkedFindings.length} linked quote{linkedFindings.length === 1 ? '' : 's'}
            {missingCount > 0 ? ` · ${missingCount} missing (no quote)` : ''}
            {linkedFindings.length > 0 ? ' · Click a highlight to inspect' : ''}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {linkedFindings.length > 0 && (
            <div className="inline-flex items-center border border-[#E5E7E4] rounded-[8px] bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                title="Previous highlighted quote"
                aria-label="Previous highlighted quote"
                className="p-1.5 text-[#69716D] hover:text-[#202124] hover:bg-[#FAFAF8] transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                title="Next highlighted quote"
                aria-label="Next highlighted quote"
                className="p-1.5 text-[#69716D] hover:text-[#202124] hover:bg-[#FAFAF8] border-l border-[#E5E7E4] transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onEditReanalyse}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium text-[#202124] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] transition-colors whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5 shrink-0" />
            <span className={isDrawer ? 'hidden sm:inline' : ''}>Edit &amp; reanalyse</span>
            {isDrawer && <span className="sm:hidden">Edit</span>}
          </button>
          {isDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close original request drawer"
              className="p-1.5 rounded-[8px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Original Request Text with Safe Evidence Highlighting */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto panel-scroll px-5 py-5 text-[14.5px] leading-[1.8] text-[#202124] whitespace-pre-wrap break-words"
      >
        {originalText ? (
          segments.map((seg, i) => {
            if (seg.findingIds.length === 0) {
              return <React.Fragment key={`${seg.start}-${i}`}>{seg.text}</React.Fragment>;
            }
            const isActive = seg.findingIds.includes(selectedFindingId);
            const cls = seg.isExcluded
              ? 'evidence-excluded'
              : seg.primaryStatus === 'Unclear'
                ? 'evidence-unclear'
                : 'evidence-confirmed';
            const overlapLabel =
              seg.findingIds.length > 1
                ? ` (${seg.findingIds.length} linked findings — click to cycle)`
                : '';

            return (
              <mark
                key={`${seg.start}-${i}`}
                role="button"
                tabIndex={0}
                data-finding-ids={seg.findingIds.join(' ')}
                title={`Linked evidence${overlapLabel}`}
                aria-label={`Evidence quote: ${seg.text}${overlapLabel}`}
                aria-pressed={isActive}
                onClick={() => handleSegmentClick(seg.findingIds)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSegmentClick(seg.findingIds);
                  }
                }}
                className={`evidence-mark text-inherit ${cls} ${isActive ? 'is-active' : ''}`}
              >
                {seg.text}
              </mark>
            );
          })
        ) : (
          <p className="text-[#69716D] italic">No original request text provided.</p>
        )}
      </div>

      {/* Accessible Evidence Popover / Detail Inspector */}
      {activeFinding && (
        <div
          role="region"
          aria-label="Selected evidence explanation"
          className="mx-3 mb-3 p-3.5 rounded-[12px] bg-[#FAFAF8] border border-[#E5E7E4]"
        >
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_META[activeFinding.status]?.bgClass} ${STATUS_META[activeFinding.status]?.textClass} ${STATUS_META[activeFinding.status]?.borderClass}`}
              >
                {activeFinding.status}
              </span>
              <span className="text-[11.5px] text-[#69716D]">
                {CATEGORY_LABELS[activeFinding.category] || activeFinding.category}
              </span>
              <span className="text-[11px] text-[#69716D]">
                · {PROVENANCE_LABELS[activeFinding.provenance] || activeFinding.provenance}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPopoverFindingId(null)}
              aria-label="Dismiss evidence details"
              className="p-0.5 rounded text-[#69716D] hover:text-[#202124]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[13.5px] font-semibold text-[#202124] leading-snug mb-1">
            {activeFinding.title}
          </p>
          <p className="text-[12.5px] text-[#69716D] leading-relaxed mb-1.5">
            {activeFinding.rationale}
          </p>
          {activeFinding.status === 'Missing' ? (
            <p className="text-[12px] italic text-[#83529B]">
              Missing decision — no source quotation exists in the original request.
            </p>
          ) : activeFinding.exactQuote ? (
            <div className="flex items-start gap-1.5 text-[12px] text-[#202124] bg-white border border-[#E5E7E4] rounded-[8px] px-2.5 py-1.5">
              <Quote className="w-3.5 h-3.5 text-[#147D64] shrink-0 mt-0.5" />
              <span className="italic break-words">{activeFinding.exactQuote}</span>
            </div>
          ) : null}
        </div>
      )}

      {/* Highlight Legend */}
      <div className="px-4 py-2.5 border-t border-[#E5E7E4] bg-[#FAFAF8] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[#69716D]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#168260]/25 border-b-2 border-[#168260]/70" />
          Confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#B7791F]/25 border-b-2 border-[#B7791F]/80" />
          Unclear
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#69716D]/20 border-b-2 border-dashed border-[#69716D]/70" />
          Excluded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#83529B]" />
          Missing (unquoted)
        </span>
      </div>
    </div>
  );
}
