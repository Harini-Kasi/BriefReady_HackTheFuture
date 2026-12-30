import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Undo2,
  Redo2,
  Copy,
  Download,
  FileText,
  ChevronDown,
  AlertTriangle,
  Sparkles,
  FileCode2,
  ScrollText,
  RefreshCw,
  FileEdit,
} from 'lucide-react';
import { OriginalRequestPanel } from './OriginalRequestPanel.jsx';
import { ReviewTab } from './ReviewTab.jsx';
import { ProjectBriefTab } from './ProjectBriefTab.jsx';
import { DeliverablesTab } from './DeliverablesTab.jsx';
import { ClientQuestionsTab } from './ClientQuestionsTab.jsx';
import {
  copyTextToClipboard,
  downloadTextFile,
  exportBriefToPdf,
  formatBriefAsMarkdown,
  formatBriefAsText,
  formatChecklistAsText,
  formatClientMessage,
  formatQuestionsAsText,
} from '../utils/exporters.js';

const TABS = [
  { id: 'review', label: 'Review' },
  { id: 'brief', label: 'Project Brief' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'questions', label: 'Client Questions' },
];

export function WorkspaceScreen({
  state,
  counts,
  deliverables,
  questions,
  briefSections,
  canUndo,
  canRedo,
  dispatch,
  notify,
  onEditReanalyse,
  onRetryAiAnalysis,
  isRetryingAi = false,
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [copyMenuOpen, setCopyMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const copyMenuRef = useRef(null);

  // Close copy menu on outside click
  useEffect(() => {
    if (!copyMenuOpen) return;
    const onClick = (e) => {
      if (copyMenuRef.current && !copyMenuRef.current.contains(e.target)) {
        setCopyMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, [copyMenuOpen]);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKey = (e) => {
      const target = e.target;
      const inInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      if (inInput) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (canUndo) {
          e.preventDefault();
          dispatch({ type: 'UNDO' });
          notify('Undid last change.', 'info');
        }
      } else if ((e.ctrlKey || e.metaKey) && ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')) {
        if (canRedo) {
          e.preventDefault();
          dispatch({ type: 'REDO' });
          notify('Redid change.', 'info');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canUndo, canRedo, dispatch, notify]);

  const handleSelectFinding = (id, scroll = false) => {
    dispatch({ type: 'SELECT_FINDING', payload: { id, scroll } });
  };

  const handleCopyBrief = async () => {
    const res = await copyTextToClipboard(formatBriefAsText(state));
    notify(res.ok ? 'Complete project brief copied.' : 'Copy failed.', res.ok ? 'success' : 'error');
    setCopyMenuOpen(false);
  };

  const handleCopyChecklist = async () => {
    const res = await copyTextToClipboard(formatChecklistAsText(state.findings));
    notify(res.ok ? 'Deliverables checklist copied.' : 'Copy failed.', res.ok ? 'success' : 'error');
    setCopyMenuOpen(false);
  };

  const handleCopyQuestions = async () => {
    const res = await copyTextToClipboard(formatQuestionsAsText(questions.active));
    notify(res.ok ? 'Client questions copied.' : 'Copy failed.', res.ok ? 'success' : 'error');
    setCopyMenuOpen(false);
  };

  const handleCopyClientMsg = async () => {
    const res = await copyTextToClipboard(formatClientMessage(state, questions.active, 'email'));
    notify(res.ok ? 'Client email message copied.' : 'Copy failed.', res.ok ? 'success' : 'error');
    setCopyMenuOpen(false);
  };

  const handleExportPdf = () => {
    try {
      exportBriefToPdf(state);
      notify('PDF brief downloaded.');
    } catch {
      notify('Could not generate PDF. Try Markdown download instead.', 'error');
    }
  };

  const handleExportMarkdown = () => {
    const slug = (state.projectTitle || 'project-brief')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    downloadTextFile(`${slug || 'briefready-brief'}.md`, formatBriefAsMarkdown(state));
    notify('Markdown brief downloaded.');
  };

  const handleCountClick = (status) => {
    setStatusFilter(status);
    dispatch({ type: 'SET_TAB', payload: 'review' });
  };

  return (
    <main className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 sm:py-5">
      {/* Mode / Fallback Banner */}
      {state.mode === 'local' && (
        <div className="mb-4 px-4 py-2.5 rounded-[12px] bg-[#FDF6E9] border border-[#F0D5A8] flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#202124] min-w-0">
            <AlertTriangle className="w-4 h-4 text-[#B7791F] shrink-0" />
            <span className="font-semibold">Local Analysis — Limited Accuracy</span>
            {state.fallbackSource === 'browser' && (
              <span className="text-[11.5px] px-2 py-0.5 rounded-full bg-white border border-[#F0D5A8] text-[#B7791F] font-medium">
                Browser fallback
              </span>
            )}
            {state.fallbackReason && (
              <span className="text-[#69716D] hidden sm:inline">· {state.fallbackReason}</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onRetryAiAnalysis && (
              <button
                type="button"
                onClick={onRetryAiAnalysis}
                disabled={isRetryingAi}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] text-[12px] font-medium text-[#202124] transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRetryingAi ? 'animate-spin' : ''}`} />
                <span>{isRetryingAi ? 'Retrying…' : 'Retry AI Analysis'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {state.mode === 'manual' && (
        <div className="mb-4 px-4 py-2.5 rounded-[12px] bg-white border border-[#E5E7E4] flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div className="flex items-center gap-2 text-[#202124]">
            <FileEdit className="w-4 h-4 text-[#69716D] shrink-0" />
            <span className="font-semibold">Manual Review</span>
            <span className="text-[#69716D] hidden sm:inline">· No external AI call was made. All edits stay in your browser.</span>
          </div>
        </div>
      )}

      {state.mode === 'gemini' && (
        <div className="mb-4 px-4 py-2 rounded-[12px] bg-[#EAF7F1] border border-[#B8E0CE] flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#10654F]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Gemini AI Analysis
            {state.model ? ` (${state.model})` : ''}
            {typeof state.latencyMs === 'number' ? ` · ${(state.latencyMs / 1000).toFixed(1)}s` : ''}
            {' '}· Quotations verified verbatim against original request
          </span>
        </div>
      )}

      {/* Mobile button to open Original Request drawer */}
      <div className="lg:hidden mb-3">
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-white border border-[#E5E7E4] text-[13.5px] font-medium text-[#202124] shadow-subtle"
        >
          <ScrollText className="w-4 h-4 text-[#147D64]" />
          View original client request &amp; highlights
        </button>
      </div>

      {/* Split Workspace: Left 40% (desktop) / Right 60% */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 40% (5/12 cols) — Sticky Original Request Panel on Desktop */}
        <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-[72px] lg:h-[calc(100vh-92px)]">
          <OriginalRequestPanel
            originalText={state.originalText}
            findings={state.findings}
            selectedFindingId={state.selectedFindingId}
            scrollTargetFindingId={state.scrollTargetFindingId}
            highlightVersion={state.highlightVersion}
            onSelectFinding={handleSelectFinding}
            onEditReanalyse={onEditReanalyse}
          />
        </aside>

        {/* Right 60% (7/12 cols) — Review, Brief, Deliverables, Questions */}
        <section className="lg:col-span-7 min-w-0 space-y-4">
          {/* Sticky Action Toolbar & Summary Counts */}
          <div className="lg:sticky lg:top-[72px] z-20 bg-[#FAFAF8]/95 backdrop-blur-sm pb-2 pt-0.5 space-y-3">
            {/* Counts + Toolbar */}
            <div className="bg-white border border-[#E5E7E4] rounded-[12px] px-3.5 py-2.5 shadow-subtle space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Summary Status Counts with accessible meaning */}
              <div className="flex flex-wrap items-center gap-2" aria-label="Requirement status summary">
                <button
                  type="button"
                  onClick={() => handleCountClick('Confirmed')}
                  title="Explicitly committed in the request or confirmed by client"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF7F1] border border-[#B8E0CE] text-[#168260] text-[12.5px] font-semibold tabular-nums hover:bg-[#DDF2E8] transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#168260]" />
                  {counts.confirmed} Confirmed
                </button>
                <button
                  type="button"
                  onClick={() => handleCountClick('Unclear')}
                  title="Ambiguous, tentative, future, or conflicting wording needing clarification"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF6E9] border border-[#F0D5A8] text-[#B7791F] text-[12.5px] font-semibold tabular-nums hover:bg-[#F9ECCF] transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B7791F]" />
                  {counts.unclear} Unclear
                </button>
                <button
                  type="button"
                  onClick={() => handleCountClick('Missing')}
                  title="Important project decisions not stated in the request (never fabricated)"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F6F0F9] border border-[#DCC7E6] text-[#83529B] text-[12.5px] font-semibold tabular-nums hover:bg-[#ECE0F2] transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#83529B]" />
                  {counts.missing} Missing
                </button>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] text-[12px] font-medium text-[#202124] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Brief</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyQuestions}
                  className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] text-[12px] font-medium text-[#202124] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Questions</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'UNDO' });
                    notify('Undid last change.', 'info');
                  }}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo"
                  className="p-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#FAFAF8] text-[#202124] disabled:opacity-35 transition-colors"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'REDO' });
                    notify('Redid change.', 'info');
                  }}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Shift+Z)"
                  aria-label="Redo"
                  className="p-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#FAFAF8] text-[#202124] disabled:opacity-35 transition-colors"
                >
                  <Redo2 className="w-4 h-4" />
                </button>

                {/* Copy Dropdown */}
                <div className="relative" ref={copyMenuRef}>
                  <button
                    type="button"
                    onClick={() => setCopyMenuOpen((v) => !v)}
                    aria-expanded={copyMenuOpen}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#FAFAF8] text-[12.5px] font-medium text-[#202124] transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">More</span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#69716D]" />
                  </button>
                  {copyMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-52 bg-white border border-[#E5E7E4] rounded-[12px] shadow-popover py-1.5 z-30"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyBrief}
                        className="w-full text-left px-3.5 py-2 text-[13px] text-[#202124] hover:bg-[#EAF7F1] hover:text-[#10654F]"
                      >
                        Copy complete brief
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyChecklist}
                        className="w-full text-left px-3.5 py-2 text-[13px] text-[#202124] hover:bg-[#EAF7F1] hover:text-[#10654F]"
                      >
                        Copy deliverables checklist
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyQuestions}
                        className="w-full text-left px-3.5 py-2 text-[13px] text-[#202124] hover:bg-[#EAF7F1] hover:text-[#10654F]"
                      >
                        Copy client questions
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyClientMsg}
                        className="w-full text-left px-3.5 py-2 text-[13px] text-[#202124] hover:bg-[#EAF7F1] hover:text-[#10654F]"
                      >
                        Copy client email message
                      </button>
                    </div>
                  )}
                </div>

                {/* Markdown Download */}
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  title="Download Markdown (.md)"
                  aria-label="Download Markdown"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E5E7E4] bg-white hover:bg-[#FAFAF8] text-[12.5px] font-medium text-[#202124] transition-colors"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#69716D]" />
                  <span className="hidden md:inline">.md</span>
                </button>

                {/* PDF Download */}
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#147D64] hover:bg-[#10654F] text-white text-[12.5px] font-medium transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
              </div>
              </div>

              {/* Concise category meaning line for first-time judges */}
              <div className="pt-1.5 border-t border-[#F0F1EE] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#69716D]">
                <span><strong className="font-medium text-[#168260]">Confirmed:</strong> explicit commitment</span>
                <span><strong className="font-medium text-[#B7791F]">Unclear:</strong> ambiguous, future, or conflict</span>
                <span><strong className="font-medium text-[#83529B]">Missing:</strong> unstated decision (no quote)</span>
              </div>
            </div>

            {/* 4 Workspace Tabs */}
            <div
              role="tablist"
              aria-label="Workspace views"
              className="flex items-center gap-1 border-b border-[#E5E7E4] overflow-x-auto"
            >
              {TABS.map((tab) => {
                const active = state.activeTab === tab.id;
                const badge =
                  tab.id === 'deliverables'
                    ? deliverables.committed.length
                    : tab.id === 'questions'
                      ? questions.active.length
                      : tab.id === 'review'
                        ? counts.total
                        : null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={active}
                    aria-controls={`panel-${tab.id}`}
                    onClick={() => dispatch({ type: 'SET_TAB', payload: tab.id })}
                    className={`relative whitespace-nowrap px-3.5 py-2.5 text-[13.5px] font-medium transition-colors ${
                      active
                        ? 'text-[#147D64]'
                        : 'text-[#69716D] hover:text-[#202124]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {tab.id === 'brief' && <FileText className="w-3.5 h-3.5" />}
                      {tab.label}
                      {badge !== null && (
                        <span
                          className={`text-[11px] px-1.5 py-0.2 rounded-full tabular-nums ${
                            active
                              ? 'bg-[#EAF7F1] text-[#147D64]'
                              : 'bg-[#ECEEEB] text-[#69716D]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </span>
                    {active && (
                      <motion.span
                        layoutId="active-workspace-tab"
                        transition={{ duration: 0.18 }}
                        className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#147D64] rounded-t"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Tab Panel */}
          <div
            role="tabpanel"
            id={`panel-${state.activeTab}`}
            aria-labelledby={`tab-${state.activeTab}`}
            className="pb-12"
          >
            {state.activeTab === 'review' && (
              <ReviewTab
                findings={state.findings}
                selectedFindingId={state.selectedFindingId}
                statusFilter={statusFilter}
                onChangeStatusFilter={setStatusFilter}
                onSelectFinding={handleSelectFinding}
                onUpdateFinding={(id, patch) =>
                  dispatch({ type: 'UPDATE_FINDING', payload: { id, patch } })
                }
                onAddFinding={(finding) =>
                  dispatch({ type: 'ADD_FINDING', payload: finding })
                }
                onDeleteFinding={(id) =>
                  dispatch({ type: 'DELETE_FINDING', payload: id })
                }
                onNotify={notify}
                onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
              />
            )}

            {state.activeTab === 'brief' && (
              <ProjectBriefTab
                projectTitle={state.projectTitle}
                briefSections={briefSections}
                onUpdateSection={(key, content) =>
                  dispatch({ type: 'UPDATE_BRIEF_SECTION', payload: { key, content } })
                }
                onResetSection={(key) =>
                  dispatch({ type: 'RESET_BRIEF_SECTION', payload: key })
                }
                onUpdateTitle={(title) =>
                  dispatch({ type: 'UPDATE_PROJECT_TITLE', payload: title })
                }
                onCopyBrief={handleCopyBrief}
                onNotify={notify}
              />
            )}

            {state.activeTab === 'deliverables' && (
              <DeliverablesTab
                deliverables={deliverables}
                onToggleDone={(id) =>
                  dispatch({ type: 'TOGGLE_DELIVERABLE_DONE', payload: id })
                }
                onAddDeliverable={(finding) =>
                  dispatch({ type: 'ADD_FINDING', payload: finding })
                }
                onDemoteToUnclear={(id) =>
                  dispatch({
                    type: 'UPDATE_FINDING',
                    payload: { id, patch: { status: 'Unclear' } },
                  })
                }
                onSelectFinding={handleSelectFinding}
                onCopyChecklist={handleCopyChecklist}
                onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
                onNotify={notify}
              />
            )}

            {state.activeTab === 'questions' && (
              <ClientQuestionsTab
                state={state}
                questionsData={questions}
                onResolveQuestion={(id, answer) =>
                  dispatch({ type: 'RESOLVE_QUESTION', payload: { id, answer } })
                }
                onMarkUndecided={(id) =>
                  dispatch({ type: 'MARK_QUESTION_UNDECIDED', payload: id })
                }
                onReopenQuestion={(id) =>
                  dispatch({ type: 'REOPEN_QUESTION', payload: id })
                }
                onEditQuestionText={(id, clarificationQuestion) =>
                  dispatch({
                    type: 'UPDATE_FINDING',
                    payload: { id, patch: { clarificationQuestion } },
                  })
                }
                onJumpToFinding={(id) => {
                  dispatch({ type: 'SET_TAB', payload: 'review' });
                  handleSelectFinding(id, true);
                }}
                onNotify={notify}
              />
            )}
          </div>
        </section>
      </div>

      {/* Mobile Accessible Original-Request Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="Original client request drawer"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#202124]/30"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22 }}
              className="relative z-10 w-[92%] max-w-md h-full bg-white shadow-popover flex flex-col"
            >
              <OriginalRequestPanel
                originalText={state.originalText}
                findings={state.findings}
                selectedFindingId={state.selectedFindingId}
                scrollTargetFindingId={state.scrollTargetFindingId}
                highlightVersion={state.highlightVersion}
                onSelectFinding={handleSelectFinding}
                onEditReanalyse={() => {
                  setMobileDrawerOpen(false);
                  onEditReanalyse();
                }}
                onCloseDrawer={() => setMobileDrawerOpen(false)}
                isDrawer
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </main>
  );
}
