import React, { useState } from 'react';
import {
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Edit2,
  Mail,
  MessageSquare,
  Info,
} from 'lucide-react';
import { PRIORITY_META } from '../data/samples.js';
import {
  copyTextToClipboard,
  formatClientMessage,
  formatQuestionsAsText,
} from '../utils/exporters.js';

export function ClientQuestionsTab({
  state,
  questionsData,
  onResolveQuestion,
  onMarkUndecided,
  onReopenQuestion,
  onEditQuestionText,
  onJumpToFinding,
  onNotify,
}) {
  const { active, resolved, suppressed } = questionsData;
  const [showAll, setShowAll] = useState(false);
  const [answers, setAnswers] = useState({});
  const [editingQId, setEditingQId] = useState(null);
  const [editingQText, setEditingQText] = useState('');
  const [messageTone, setMessageTone] = useState('email');
  const [showMessagePreview, setShowMessagePreview] = useState(true);

  const visibleActive = showAll ? active : active.slice(0, 5);
  const hiddenCount = Math.max(0, active.length - 5);

  const clientMessage = formatClientMessage(state, active, messageTone);

  const handleCopyQuestion = async (q) => {
    const res = await copyTextToClipboard(q.question);
    onNotify(res.ok ? 'Question copied.' : 'Copy failed.', res.ok ? 'success' : 'error');
  };

  const handleCopyAll = async () => {
    const res = await copyTextToClipboard(formatQuestionsAsText(active));
    onNotify(res.ok ? 'All open questions copied.' : 'Copy failed.', res.ok ? 'success' : 'error');
  };

  const handleCopyMessage = async () => {
    const res = await copyTextToClipboard(clientMessage);
    onNotify(
      res.ok ? `${messageTone === 'email' ? 'Email' : 'WhatsApp'} message copied.` : 'Copy failed.',
      res.ok ? 'success' : 'error',
    );
  };

  const handleResolve = (q) => {
    const ans = (answers[q.id] || '').trim();
    if (!ans) {
      onNotify('Enter or select a client answer before marking resolved.', 'info');
      return;
    }
    onResolveQuestion(q.id, ans);
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    onNotify('Answer confirmed — brief, checklist & questions updated.');
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-[#202124]">
            Prioritised client questions
          </h2>
          <p className="text-[12.5px] text-[#69716D]">
            {active.length === 0
              ? 'All questions resolved.'
              : `Showing ${visibleActive.length} of ${active.length} open question${active.length === 1 ? '' : 's'} ranked by scope impact`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={active.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] text-[12.5px] font-medium text-[#202124] disabled:opacity-40 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy All Questions
          </button>
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#147D64] hover:bg-[#10654F] text-white text-[12.5px] font-medium transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Client Message
          </button>
        </div>
      </div>

      {/* Adaptive suppression notice */}
      {suppressed.length > 0 && (
        <div className="px-3.5 py-2.5 rounded-[10px] bg-[#EAF7F1] border border-[#B8E0CE] text-[12.5px] text-[#10654F] flex items-start gap-2">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {suppressed.length} irrelevant follow-up question{suppressed.length === 1 ? '' : 's'} automatically hidden ({suppressed[0].reason})
          </span>
        </div>
      )}

      {/* Prioritised Questions List */}
      <div className="bg-white border border-[#E5E7E4] rounded-[12px] divide-y divide-[#E5E7E4] shadow-subtle overflow-hidden">
        {visibleActive.length === 0 ? (
          <div className="p-8 text-center text-[13.5px] text-[#69716D]">
            No open clarification questions remaining. You can copy or export the confirmed brief.
          </div>
        ) : (
          visibleActive.map((q, idx) => {
            const prioMeta = PRIORITY_META[q.priority] || PRIORITY_META.Medium;
            const currentAnswer = answers[q.id] ?? q.answer ?? '';
            const isEditingQ = editingQId === q.id;

            return (
              <div key={q.id} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] font-semibold text-[#8C938F] tabular-nums">
                      Q{idx + 1}
                    </span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${prioMeta.className}`}>
                      {q.priority}
                    </span>
                    {q.status === 'undecided' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F3F4F2] text-[#69716D] border border-[#D8DCD8]">
                        Undecided
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onJumpToFinding(q.findingId)}
                      className="text-[12px] text-[#147D64] hover:underline font-medium"
                    >
                      Related: {q.findingTitle}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQId(q.id);
                        setEditingQText(q.question);
                      }}
                      title="Edit question wording"
                      aria-label={`Edit question ${idx + 1}`}
                      className="p-1.5 rounded-[6px] text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2]"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyQuestion(q)}
                      title="Copy question"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] text-[11.5px] font-medium text-[#69716D] hover:text-[#202124] hover:bg-[#F3F4F2]"
                    >
                      <Copy className="w-3 h-3" />
                      Copy Question
                    </button>
                  </div>
                </div>

                {/* Question text (editable) */}
                {isEditingQ ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editingQText}
                      onChange={(e) => setEditingQText(e.target.value)}
                      autoFocus
                      className="flex-1 px-3 py-1.5 rounded-[8px] border border-[#147D64] text-[13.5px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (editingQText.trim()) {
                          onEditQuestionText(q.id, editingQText.trim());
                          onNotify('Question updated.');
                        }
                        setEditingQId(null);
                      }}
                      className="px-3 py-1.5 rounded-[8px] bg-[#147D64] text-white text-[12.5px] font-medium"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <p className="text-[14.5px] font-medium text-[#202124] leading-snug">
                    {q.question}
                  </p>
                )}

                <p className="text-[12.5px] text-[#69716D] leading-snug">
                  <span className="font-medium text-[#4E5752]">Why it matters:</span> {q.whyItMatters}
                </p>

                {/* Optional Suggested Answers (populate draft only — never auto-confirm!) */}
                {q.suggestedOptions?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11.5px] text-[#8C938F] mr-0.5">Suggested options (not confirmed):</span>
                    {q.suggestedOptions.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`px-2.5 py-1 rounded-full text-[12px] border transition-colors ${
                          currentAnswer === opt
                            ? 'bg-[#EAF7F1] border-[#147D64] text-[#10654F] font-medium'
                            : 'bg-[#FAFAF8] border-[#E5E7E4] text-[#4E5752] hover:border-[#B8E0CE] hover:bg-[#EAF7F1]/50'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {/* Answer Input & Resolution Controls */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Type client-confirmed answer..."
                    value={currentAnswer}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    aria-label={`Answer for question ${idx + 1}`}
                    className="flex-1 px-3 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-[#FAFAF8] text-[13px] text-[#202124] focus:bg-white"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onMarkUndecided(q.id);
                        onNotify('Marked as undecided.', 'info');
                      }}
                      className="px-2.5 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#F3F4F2] text-[12.5px] font-medium text-[#69716D] transition-colors"
                    >
                      Undecided
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(q)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[#147D64] hover:bg-[#10654F] text-white text-[12.5px] font-medium transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark as resolved
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Show All / Show Top 5 Toggle */}
      {hiddenCount > 0 && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white hover:bg-[#FAFAF8] border border-[#E5E7E4] text-[13px] font-medium text-[#202124] shadow-subtle transition-colors"
          >
            {showAll ? (
              <>
                <ChevronUp className="w-4 h-4" />
                Show top 5 priority questions
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                Show all ({active.length})
              </>
            )}
          </button>
        </div>
      )}

      {/* Client Message Preview (Email / WhatsApp) */}
      <section className="bg-white border border-[#E5E7E4] rounded-[12px] overflow-hidden shadow-subtle">
        <div className="px-4 py-3 bg-[#FAFAF8] border-b border-[#E5E7E4] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowMessagePreview((v) => !v)}
            className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#202124]"
          >
            <span>Ready-to-send client message</span>
            {showMessagePreview ? <ChevronUp className="w-4 h-4 text-[#69716D]" /> : <ChevronDown className="w-4 h-4 text-[#69716D]" />}
          </button>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex p-0.5 rounded-[8px] bg-white border border-[#E5E7E4]">
              <button
                type="button"
                onClick={() => setMessageTone('email')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors ${
                  messageTone === 'email' ? 'bg-[#EAF7F1] text-[#10654F]' : 'text-[#69716D] hover:text-[#202124]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                Email
              </button>
              <button
                type="button"
                onClick={() => setMessageTone('whatsapp')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors ${
                  messageTone === 'whatsapp' ? 'bg-[#EAF7F1] text-[#10654F]' : 'text-[#69716D] hover:text-[#202124]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                WhatsApp
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-white hover:bg-[#EAF7F1] border border-[#E5E7E4] text-[12px] font-medium text-[#202124]"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
          </div>
        </div>
        {showMessagePreview && (
          <pre className="p-4 text-[13px] leading-relaxed text-[#323634] whitespace-pre-wrap font-sans bg-white">
            {clientMessage}
          </pre>
        )}
      </section>

      {/* Resolved Questions History */}
      {resolved.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#69716D] px-1">
            Resolved questions ({resolved.length})
          </h3>
          <div className="bg-white border border-[#E5E7E4] rounded-[12px] divide-y divide-[#E5E7E4] overflow-hidden">
            {resolved.map((q) => (
              <div key={q.id} className="px-4 py-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-[#69716D] line-through">{q.question}</p>
                  {q.answer && (
                    <p className="text-[13px] font-medium text-[#168260] mt-0.5">
                      Confirmed answer: {q.answer}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onReopenQuestion(q.id);
                    onNotify('Question reopened and removed from deliverables.', 'info');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[12px] font-medium text-[#69716D] hover:text-[#202124] hover:bg-[#FAFAF8] border border-[#E5E7E4]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reopen
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
