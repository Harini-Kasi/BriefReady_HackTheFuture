import React, { createContext, useContext, useReducer, useMemo, useCallback, useRef } from 'react';
import { locateQuoteClientSide } from '../utils/evidenceSegments.js';
import { deriveAdaptiveQuestions, deriveCounts, deriveDeliverables } from '../utils/questionRanker.js';
import { buildBriefSections } from '../utils/briefBuilder.js';

const MAX_HISTORY = 40;

const initialSnapshot = {
  projectTitle: '',
  summary: '',
  originalText: '',
  findings: [],
  briefOverrides: {},
  mode: 'none', // 'gemini' | 'local' | 'manual' | 'none'
  modeLabel: '',
  model: null,
  latencyMs: null,
  fallbackSource: null, // 'server' | 'browser' | null
  fallbackReason: null,
  analysedAt: null,
};

const initialState = {
  screen: 'input', // 'input' | 'workspace'
  activeTab: 'review', // 'review' | 'brief' | 'deliverables' | 'questions'
  draftText: '',
  ...initialSnapshot,
  selectedFindingId: null,
  scrollTargetFindingId: null,
  highlightVersion: 0,
  dirty: false,
  past: [],
  future: [],
  toast: null,
};

function takeSnapshot(state) {
  return {
    projectTitle: state.projectTitle,
    summary: state.summary,
    originalText: state.originalText,
    findings: state.findings.map((f) => ({ ...f })),
    briefOverrides: { ...state.briefOverrides },
    mode: state.mode,
    modeLabel: state.modeLabel,
    model: state.model,
    latencyMs: state.latencyMs,
    fallbackSource: state.fallbackSource,
    fallbackReason: state.fallbackReason,
    analysedAt: state.analysedAt,
  };
}

function pushUndo(state, nextData) {
  const past = [...state.past.slice(-(MAX_HISTORY - 1)), takeSnapshot(state)];
  return {
    ...state,
    ...nextData,
    past,
    future: [],
    dirty: true,
  };
}

function makeClientId(prefix = 'manual') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function briefReducer(state, action) {
  switch (action.type) {
    case 'SET_DRAFT':
      return { ...state, draftText: action.payload };

    case 'SET_TAB':
      return { ...state, activeTab: action.payload };

    case 'SET_SCREEN':
      return { ...state, screen: action.payload };

    case 'LOAD_ANALYSIS': {
      const { originalText, result } = action.payload;
      return {
        ...state,
        screen: 'workspace',
        activeTab: 'review',
        draftText: originalText,
        originalText,
        projectTitle: result.projectTitle || 'Project Brief',
        summary: result.summary || '',
        findings: (result.findings || []).map((f) => ({ ...f })),
        briefOverrides: {},
        mode: result.mode || 'local',
        modeLabel:
          result.modeLabel ||
          (result.mode === 'gemini' ? 'Gemini AI Analysis' : 'Local Analysis — Limited Accuracy'),
        model: result.model || null,
        latencyMs: result.latencyMs ?? null,
        fallbackSource: result.fallbackSource || null,
        fallbackReason: result.fallbackReason || null,
        analysedAt: result.analysedAt || new Date().toISOString(),
        selectedFindingId: null,
        scrollTargetFindingId: null,
        dirty: false,
        past: [],
        future: [],
      };
    }

    case 'START_MANUAL_REVIEW': {
      const text = (action.payload || '').trim();
      const firstSentence = text.split(/(?<=[.!?])\s+|\n+/)[0] || text.slice(0, 120);
      const loc = locateQuoteClientSide(text, firstSentence);
      const initialFindings = text
        ? [
            {
              id: makeClientId('manual'),
              category: 'project_objective',
              title: 'Draft project request',
              description: firstSentence,
              status: 'Unclear',
              exactQuote: loc ? loc.exactQuote : null,
              sourceStart: loc ? loc.sourceStart : null,
              sourceEnd: loc ? loc.sourceEnd : null,
              rationale: 'Added for manual local review — no external AI processing was performed.',
              priority: 'Critical',
              clarificationQuestion: 'Which exact deliverables and constraints are confirmed for this project?',
              suggestedOptions: [],
              isDeliverable: false,
              scopeDisposition: 'needs_clarification',
              provenance: 'manual_edit',
              clientAnswer: null,
              questionStatus: 'open',
              isCompleted: false,
              conflictGroup: null,
              unverifiedEvidence: false,
            },
          ]
        : [];
      return {
        ...state,
        screen: 'workspace',
        activeTab: 'review',
        draftText: text,
        originalText: text,
        projectTitle: 'Manual Project Brief',
        summary: 'Local manual review session. No text was sent to an external AI service.',
        findings: initialFindings,
        briefOverrides: {},
        mode: 'manual',
        modeLabel: 'Manual Review',
        model: null,
        latencyMs: null,
        fallbackSource: null,
        fallbackReason: null,
        analysedAt: new Date().toISOString(),
        selectedFindingId: null,
        dirty: false,
        past: [],
        future: [],
      };
    }

    case 'RESET_NEW_REQUEST':
      return {
        ...initialState,
        toast: state.toast,
      };

    case 'SELECT_FINDING': {
      const { id, scroll = false } =
        typeof action.payload === 'object' ? action.payload : { id: action.payload, scroll: false };
      return {
        ...state,
        selectedFindingId: id,
        scrollTargetFindingId: scroll ? id : state.scrollTargetFindingId,
        highlightVersion: scroll ? state.highlightVersion + 1 : state.highlightVersion,
      };
    }

    case 'UPDATE_FINDING': {
      const { id, patch } = action.payload;
      const nextFindings = state.findings.map((f) => {
        if (f.id !== id) return f;
        const updated = { ...f, ...patch };

        // Enforce single-source-of-truth checklist safeguards
        if (patch.status === 'Unclear' || patch.status === 'Missing') {
          updated.isDeliverable = false;
          if (updated.scopeDisposition === 'in_scope') {
            updated.scopeDisposition = 'needs_clarification';
          }
          if (patch.status === 'Missing') {
            updated.exactQuote = null;
            updated.sourceStart = null;
            updated.sourceEnd = null;
          }
          // Restore or generate clarification question when moved out of Confirmed
          if (!updated.clarificationQuestion) {
            updated.clarificationQuestion = `Please clarify "${updated.title}" before confirming it as a deliverable.`;
          }
          updated.questionStatus = 'open';
        }

        if (patch.scopeDisposition === 'excluded' || patch.scopeDisposition === 'future_option') {
          updated.isDeliverable = false;
        }

        if (patch.status === 'Confirmed' && updated.scopeDisposition === 'needs_clarification' && patch.scopeDisposition === undefined) {
          updated.scopeDisposition = 'in_scope';
        }

        if (typeof patch.exactQuote === 'string' && updated.status !== 'Missing') {
          const loc = locateQuoteClientSide(state.originalText, patch.exactQuote);
          if (loc) {
            updated.exactQuote = loc.exactQuote;
            updated.sourceStart = loc.sourceStart;
            updated.sourceEnd = loc.sourceEnd;
            updated.unverifiedEvidence = false;
          } else {
            updated.sourceStart = null;
            updated.sourceEnd = null;
            updated.unverifiedEvidence = true;
          }
        }

        if (!patch.provenance && (patch.title !== undefined || patch.description !== undefined || patch.status !== undefined || patch.priority !== undefined || patch.isDeliverable !== undefined || patch.clarificationQuestion !== undefined)) {
          updated.provenance = 'manual_edit';
        }

        return updated;
      });
      return pushUndo(state, { findings: nextFindings });
    }

    case 'ADD_FINDING': {
      const f = action.payload;
      const loc = f.exactQuote && f.status !== 'Missing' ? locateQuoteClientSide(state.originalText, f.exactQuote) : null;
      const status = f.status || 'Confirmed';
      const scopeDisposition = f.scopeDisposition || (status === 'Confirmed' ? 'in_scope' : 'needs_clarification');
      const newFinding = {
        id: makeClientId('manual'),
        category: f.category || 'deliverables',
        title: f.title.trim(),
        description: (f.description || f.title).trim(),
        status,
        exactQuote: loc ? loc.exactQuote : null,
        sourceStart: loc ? loc.sourceStart : null,
        sourceEnd: loc ? loc.sourceEnd : null,
        rationale: f.rationale || 'Manually added during review.',
        priority: f.priority || 'Medium',
        clarificationQuestion:
          status === 'Confirmed'
            ? null
            : (f.clarificationQuestion || `Please clarify "${f.title.trim()}".`),
        suggestedOptions: [],
        isDeliverable: status === 'Confirmed' && scopeDisposition === 'in_scope' && Boolean(f.isDeliverable),
        scopeDisposition,
        provenance: 'manual_edit',
        clientAnswer: null,
        questionStatus: status === 'Confirmed' ? 'resolved' : 'open',
        isCompleted: false,
        conflictGroup: null,
        unverifiedEvidence: false,
      };
      return pushUndo(state, { findings: [newFinding, ...state.findings], selectedFindingId: newFinding.id });
    }

    case 'DELETE_FINDING': {
      const nextFindings = state.findings.filter((f) => f.id !== action.payload);
      return pushUndo(state, {
        findings: nextFindings,
        selectedFindingId: state.selectedFindingId === action.payload ? null : state.selectedFindingId,
      });
    }

    case 'TOGGLE_DELIVERABLE_DONE': {
      const nextFindings = state.findings.map((f) =>
        f.id === action.payload ? { ...f, isCompleted: !f.isCompleted } : f,
      );
      return pushUndo(state, { findings: nextFindings });
    }

    case 'RESOLVE_QUESTION': {
      const { id, answer, promoteToDeliverable } = action.payload;
      const cleanAnswer = (answer || '').trim();
      const nextFindings = state.findings.map((f) => {
        if (f.id !== id) return f;
        const canBeDeliverable =
          promoteToDeliverable !== undefined
            ? Boolean(promoteToDeliverable)
            : ['deliverables', 'features', 'integrations'].includes(f.category) && f.scopeDisposition !== 'excluded';
        const isDeferredOrExcluded = /\b(defer|future|out of scope|exclude|no online|skip|not needed)\b/i.test(cleanAnswer);
        return {
          ...f,
          status: 'Confirmed',
          clientAnswer: cleanAnswer,
          description: cleanAnswer || f.description,
          provenance: 'client_confirmed_answer',
          questionStatus: 'resolved',
          scopeDisposition: isDeferredOrExcluded ? (/\bexclude|no online|not needed|out of scope\b/i.test(cleanAnswer) ? 'excluded' : 'future_option') : 'in_scope',
          isDeliverable: isDeferredOrExcluded ? false : canBeDeliverable,
        };
      });
      return pushUndo(state, { findings: nextFindings });
    }

    case 'MARK_QUESTION_UNDECIDED': {
      const nextFindings = state.findings.map((f) =>
        f.id === action.payload ? { ...f, questionStatus: 'undecided' } : f,
      );
      return pushUndo(state, { findings: nextFindings });
    }

    case 'REOPEN_QUESTION': {
      const nextFindings = state.findings.map((f) =>
        f.id === action.payload
          ? {
              ...f,
              status: f.exactQuote ? 'Unclear' : 'Missing',
              scopeDisposition: 'needs_clarification',
              isDeliverable: false,
              questionStatus: 'open',
              clarificationQuestion: f.clarificationQuestion || `Please clarify "${f.title}".`,
              provenance: 'manual_edit',
            }
          : f,
      );
      return pushUndo(state, { findings: nextFindings });
    }

    case 'UPDATE_BRIEF_SECTION': {
      const { key, content } = action.payload;
      return pushUndo(state, {
        briefOverrides: {
          ...state.briefOverrides,
          [key]: content,
        },
      });
    }

    case 'RESET_BRIEF_SECTION': {
      const next = { ...state.briefOverrides };
      delete next[action.payload];
      return pushUndo(state, { briefOverrides: next });
    }

    case 'UPDATE_PROJECT_TITLE':
      return pushUndo(state, { projectTitle: action.payload });

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        ...state,
        ...previous,
        past: state.past.slice(0, -1),
        future: [takeSnapshot(state), ...state.future.slice(0, MAX_HISTORY - 1)],
        dirty: true,
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        ...state,
        ...next,
        past: [...state.past.slice(-(MAX_HISTORY - 1)), takeSnapshot(state)],
        future: state.future.slice(1),
        dirty: true,
      };
    }

    case 'SHOW_TOAST':
      return { ...state, toast: action.payload };

    case 'CLEAR_TOAST':
      return { ...state, toast: null };

    default:
      return state;
  }
}

const BriefContext = createContext(null);

export function BriefProvider({ children }) {
  const [state, dispatch] = useReducer(briefReducer, initialState);
  const toastTimerRef = useRef(null);

  const notify = useCallback((message, tone = 'success') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    const id = Date.now() + Math.random();
    dispatch({ type: 'SHOW_TOAST', payload: { id, message, tone } });
    toastTimerRef.current = setTimeout(() => {
      dispatch({ type: 'CLEAR_TOAST' });
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  const derived = useMemo(() => {
    const counts = deriveCounts(state.findings);
    const deliverables = deriveDeliverables(state.findings);
    const questions = deriveAdaptiveQuestions(state.findings);
    const briefSections = buildBriefSections(state.findings, state.briefOverrides);
    return { counts, deliverables, questions, briefSections };
  }, [state.findings, state.briefOverrides]);

  const value = useMemo(
    () => ({
      state,
      dispatch,
      notify,
      ...derived,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
    }),
    [state, notify, derived],
  );

  return <BriefContext.Provider value={value}>{children}</BriefContext.Provider>;
}

export function useBrief() {
  const ctx = useContext(BriefContext);
  if (!ctx) throw new Error('useBrief must be used within BriefProvider');
  return ctx;
}
