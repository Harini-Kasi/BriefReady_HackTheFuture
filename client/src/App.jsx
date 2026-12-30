import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MotionConfig } from 'framer-motion';
import { BriefProvider, useBrief } from './context/BriefContext.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { Header } from './components/Header.jsx';
import { HowItWorksModal } from './components/HowItWorksModal.jsx';
import { ConfirmDialog } from './components/ConfirmDialog.jsx';
import { Toast } from './components/Toast.jsx';
import { RequestInputScreen } from './components/RequestInputScreen.jsx';
import { WorkspaceScreen } from './components/WorkspaceScreen.jsx';
import { fetchApiHealth, requestAnalysis } from './utils/api.js';
import { runBrowserLocalAnalysis } from './utils/browserFallback.js';

function BriefReadyApp() {
  const {
    state,
    dispatch,
    notify,
    counts,
    deliverables,
    questions,
    briefSections,
    canUndo,
    canRedo,
  } = useBrief();

  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [confirmReanalyseOpen, setConfirmReanalyseOpen] = useState(false);
  const [confirmRetryAiOpen, setConfirmRetryAiOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [apiStatus, setApiStatus] = useState(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetchApiHealth().then((status) => {
      if (active) setApiStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const runAnalysis = useCallback(
    async (text, mode = 'auto') => {
      const trimmed = (text || '').trim();
      if (!trimmed || inFlightRef.current) return;

      inFlightRef.current = true;
      setIsAnalyzing(true);
      setIsSlowRequest(false);
      setAnalysisError(null);

      try {
        const result = await requestAnalysis(trimmed, mode, {
          onSlowRequest: () => setIsSlowRequest(true),
        });
        dispatch({ type: 'LOAD_ANALYSIS', payload: { originalText: trimmed, result } });
        if (result.mode === 'local' && result.fallbackReason) {
          notify('Switched to Local Analysis — Limited Accuracy.', 'info');
        } else {
          notify(
            result.mode === 'gemini'
              ? 'Gemini AI Analysis complete with verified quotes.'
              : 'Local Analysis — Limited Accuracy complete.',
          );
        }
      } catch (err) {
        if (err?.isNetworkOrBackendFailure && mode !== 'gemini') {
          // Seamless browser-side fallback when Render is asleep, offline, or timing out.
          const localResult = runBrowserLocalAnalysis(trimmed, err.message);
          dispatch({ type: 'LOAD_ANALYSIS', payload: { originalText: trimmed, result: localResult } });
          notify('Backend unreachable — switched to browser Local Analysis — Limited Accuracy.', 'info');
        } else {
          setAnalysisError({
            message: err.message || 'Unable to reach the BriefReady backend API.',
            code: err.code || 'NETWORK_ERROR',
          });
        }
      } finally {
        inFlightRef.current = false;
        setIsAnalyzing(false);
        setIsSlowRequest(false);
      }
    },
    [dispatch, notify],
  );

  const handleUseLocalFallback = useCallback(() => {
    const text = state.draftText.trim();
    if (!text) return;
    const localResult = runBrowserLocalAnalysis(
      text,
      analysisError?.message || 'Running local rule-based analysis in your browser.',
    );
    setAnalysisError(null);
    dispatch({ type: 'LOAD_ANALYSIS', payload: { originalText: text, result: localResult } });
    notify('Local Analysis — Limited Accuracy ready.', 'info');
  }, [state.draftText, analysisError, dispatch, notify]);

  const handleRetryAiAnalysis = useCallback(() => {
    const text = (state.originalText || state.draftText || '').trim();
    if (!text || inFlightRef.current) return;
    if (state.screen === 'workspace' && state.dirty) {
      setConfirmRetryAiOpen(true);
      return;
    }
    runAnalysis(text, 'auto');
  }, [state.originalText, state.draftText, state.screen, state.dirty, runAnalysis]);

  const handleManualReview = useCallback(
    (text) => {
      setAnalysisError(null);
      dispatch({ type: 'START_MANUAL_REVIEW', payload: text });
      notify('Manual Review started — no data left your browser.', 'info');
    },
    [dispatch, notify],
  );

  const handleRequestNew = useCallback(() => {
    if (state.screen === 'workspace' && state.dirty) {
      setConfirmNewOpen(true);
    } else if (state.screen === 'workspace') {
      dispatch({ type: 'RESET_NEW_REQUEST' });
      setAnalysisError(null);
    } else {
      dispatch({ type: 'SET_DRAFT', payload: '' });
    }
  }, [state.screen, state.dirty, dispatch]);

  const handleEditReanalyse = useCallback(() => {
    if (state.dirty) {
      setConfirmReanalyseOpen(true);
    } else {
      dispatch({ type: 'SET_DRAFT', payload: state.originalText });
      dispatch({ type: 'SET_SCREEN', payload: 'input' });
    }
  }, [state.dirty, state.originalText, dispatch]);

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#202124] flex flex-col">
      <Header
        onOpenHowItWorks={() => setHowItWorksOpen(true)}
        onNewRequest={handleRequestNew}
        showNewRequest={state.screen === 'workspace'}
      />

      <div className="flex-1">
        {state.screen === 'input' ? (
          <RequestInputScreen
            draftText={state.draftText}
            onChangeDraft={(val) => dispatch({ type: 'SET_DRAFT', payload: val })}
            onAnalyze={(text) => runAnalysis(text, 'auto')}
            onManualReview={handleManualReview}
            isAnalyzing={isAnalyzing}
            isSlowRequest={isSlowRequest}
            analysisError={analysisError}
            onUseLocalFallback={handleUseLocalFallback}
            apiStatus={apiStatus}
          />
        ) : (
          <WorkspaceScreen
            state={state}
            counts={counts}
            deliverables={deliverables}
            questions={questions}
            briefSections={briefSections}
            canUndo={canUndo}
            canRedo={canRedo}
            dispatch={dispatch}
            notify={notify}
            onEditReanalyse={handleEditReanalyse}
            onRetryAiAnalysis={handleRetryAiAnalysis}
            isRetryingAi={isAnalyzing}
          />
        )}
      </div>

      <footer className="border-t border-[#E5E7E4] bg-[#FAFAF8] py-4 px-4 sm:px-6">
        <div className="max-w-[1400px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#69716D]">
          <span>BriefReady — Team Dynamic Sparks (HackTheFuture Round 2)</span>
          <span>No database · No silent assumptions · Evidence-first briefs</span>
        </div>
      </footer>

      <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />

      <ConfirmDialog
        open={confirmNewOpen}
        title="Start a new request?"
        message="You have unsaved edits in the current workspace. Starting a new request will clear this session."
        confirmLabel="Discard & start new"
        danger
        onCancel={() => setConfirmNewOpen(false)}
        onConfirm={() => {
          setConfirmNewOpen(false);
          setAnalysisError(null);
          dispatch({ type: 'RESET_NEW_REQUEST' });
        }}
      />

      <ConfirmDialog
        open={confirmReanalyseOpen}
        title="Edit & reanalyse request?"
        message="Returning to the editor lets you modify the request text. Reanalysing will replace your current manual edits."
        confirmLabel="Return to editor"
        onCancel={() => setConfirmReanalyseOpen(false)}
        onConfirm={() => {
          setConfirmReanalyseOpen(false);
          dispatch({ type: 'SET_DRAFT', payload: state.originalText });
          dispatch({ type: 'SET_SCREEN', payload: 'input' });
        }}
      />

      <ConfirmDialog
        open={confirmRetryAiOpen}
        title="Retry AI analysis?"
        message="You have manual edits in this workspace. Re-running Gemini AI Analysis will replace your current edits with fresh results. Cancel to keep all your edits intact."
        confirmLabel="Replace edits & retry AI"
        onCancel={() => setConfirmRetryAiOpen(false)}
        onConfirm={() => {
          setConfirmRetryAiOpen(false);
          const text = (state.originalText || state.draftText || '').trim();
          if (text) runAnalysis(text, 'auto');
        }}
      />

      <Toast toast={state.toast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BriefProvider>
          <BriefReadyApp />
        </BriefProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
