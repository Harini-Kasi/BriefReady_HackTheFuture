import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardPaste,
  Trash2,
  ArrowRight,
  Loader2,
  ShieldAlert,
  FileEdit,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { MAX_REQUEST_CHARS, SAMPLE_REQUESTS } from '../data/samples.js';

export function RequestInputScreen({
  draftText,
  onChangeDraft,
  onAnalyze,
  onManualReview,
  isAnalyzing,
  isSlowRequest,
  analysisError,
  onUseLocalFallback,
  apiStatus,
}) {
  const [validationError, setValidationError] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState('');
  const textareaRef = useRef(null);
  const charCount = draftText.length;
  const isOverLimit = charCount > MAX_REQUEST_CHARS;

  useEffect(() => {
    if (validationError && draftText.trim().length > 0 && !isOverLimit) {
      setValidationError('');
    }
  }, [draftText, validationError, isOverLimit]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed) {
      setValidationError('Please paste or type a client project request before analysing.');
      textareaRef.current?.focus();
      return;
    }
    if (draftText.length > MAX_REQUEST_CHARS) {
      setValidationError(`Requests must be ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`);
      textareaRef.current?.focus();
      return;
    }
    setValidationError('');
    onAnalyze(trimmed);
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      if (!isAnalyzing) handleSubmit();
    }
  };

  const handlePaste = async () => {
    setPasteFeedback('');
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          onChangeDraft(text.slice(0, MAX_REQUEST_CHARS));
          setValidationError('');
          setPasteFeedback(
            text.length > MAX_REQUEST_CHARS
              ? `Pasted and trimmed to ${MAX_REQUEST_CHARS.toLocaleString()} characters.`
              : 'Pasted from clipboard.',
          );
          textareaRef.current?.focus();
          return;
        }
        setPasteFeedback('Clipboard is empty.');
        return;
      } catch {
        setPasteFeedback('Clipboard access was blocked — press Ctrl+V inside the editor.');
      }
    } else {
      setPasteFeedback('Press Ctrl+V inside the editor to paste your request.');
    }
    textareaRef.current?.focus();
  };

  const handleClear = () => {
    onChangeDraft('');
    setValidationError('');
    setPasteFeedback('');
    textareaRef.current?.focus();
  };

  const handleSample = (sampleText) => {
    onChangeDraft(sampleText);
    setValidationError('');
    setPasteFeedback('');
    textareaRef.current?.focus();
  };

  const handleManual = () => {
    onManualReview(draftText);
  };

  const activeError = validationError;

  return (
    <main className="max-w-[820px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
      >
        {/* Editorial Heading */}
        <div className="mb-6 sm:mb-7">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#EAF7F1] border border-[#B8E0CE] text-[#147D64] text-[12px] font-medium mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-[#168260]" />
            Evidence-backed requirement review
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.03em] leading-[1.16] text-[#202124] mb-3">
            Turn unclear requests into clear project briefs.
          </h1>
          <p className="text-[15.5px] sm:text-[16.5px] text-[#69716D] leading-relaxed mb-5">
            Know what’s confirmed, what’s missing and what to ask next — without silently inventing client requirements.
          </p>

          {/* Simple 3-step self-explanatory workflow */}
          <ol
            aria-label="Three-step workflow"
            className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-medium text-[#4E5752]"
          >
            <li className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-[#EAF7F1] border border-[#B8E0CE] text-[#147D64] text-[11.5px] font-semibold inline-flex items-center justify-center">
                1
              </span>
              <span>Paste request</span>
            </li>
            <ArrowRight className="w-3.5 h-3.5 text-[#BDC2BD]" aria-hidden="true" />
            <li className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-[#EAF7F1] border border-[#B8E0CE] text-[#147D64] text-[11.5px] font-semibold inline-flex items-center justify-center">
                2
              </span>
              <span>Review evidence &amp; questions</span>
            </li>
            <ArrowRight className="w-3.5 h-3.5 text-[#BDC2BD]" aria-hidden="true" />
            <li className="inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-[#EAF7F1] border border-[#B8E0CE] text-[#147D64] text-[11.5px] font-semibold inline-flex items-center justify-center">
                3
              </span>
              <span>Copy or export brief</span>
            </li>
          </ol>
        </div>

        {/* Editor Surface */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E5E7E4] rounded-[14px] shadow-subtle overflow-hidden"
          noValidate
        >
          {/* Editor Top Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FAFAF8] border-b border-[#E5E7E4]">
            <label
              htmlFor="request-editor"
              className="text-[12.5px] font-medium text-[#69716D]"
            >
              Client project message
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePaste}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[12.5px] font-medium text-[#202124] bg-white hover:bg-[#EAF7F1] hover:text-[#10654F] border border-[#E5E7E4] transition-colors disabled:opacity-50"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Paste</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={isAnalyzing || !draftText}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[12.5px] font-medium text-[#69716D] hover:text-[#202124] bg-white hover:bg-[#F3F4F2] border border-[#E5E7E4] transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {/* Textarea */}
          <div className="p-4 sm:p-5">
            <textarea
              ref={textareaRef}
              id="request-editor"
              value={draftText}
              onChange={(e) => onChangeDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isAnalyzing}
              rows={8}
              placeholder="Paste a client email, WhatsApp message, or project note here. For example: what they asked to build, any deadlines, exclusions, or constraints..."
              aria-invalid={Boolean(activeError || isOverLimit)}
              aria-describedby="editor-meta editor-error"
              className="w-full resize-y min-h-[200px] sm:min-h-[220px] bg-transparent text-[15px] leading-[1.65] text-[#202124] placeholder:text-[#9AA19D] focus:outline-none disabled:opacity-60"
            />
          </div>

          {/* Editor Footer */}
          <div className="px-4 sm:px-5 py-3.5 bg-[#FAFAF8] border-t border-[#E5E7E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div id="editor-meta" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-[#69716D]">
              <span
                className={`tabular-nums font-medium ${
                  isOverLimit ? 'text-[#A23B3B]' : charCount > 9000 ? 'text-[#B7791F]' : 'text-[#69716D]'
                }`}
              >
                {charCount.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} characters
              </span>
              <span className="hidden sm:inline text-[#D5D8D4]">·</span>
              <span className="hidden sm:inline">Ctrl+Enter to analyse</span>
              {pasteFeedback && (
                <span className="text-[#147D64] font-medium" role="status">
                  {pasteFeedback}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleManual}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[13.5px] font-medium text-[#202124] bg-white hover:bg-[#F3F4F2] border border-[#E5E7E4] transition-colors disabled:opacity-50"
              >
                <FileEdit className="w-4 h-4 text-[#69716D]" />
                <span>Manual review</span>
              </button>

              <button
                type="submit"
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-[10px] bg-[#147D64] hover:bg-[#10654F] text-white text-[14px] font-medium transition-colors shadow-subtle disabled:opacity-70"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analysing…</span>
                  </>
                ) : (
                  <>
                    <span>Analyse Request</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Accessible Validation Error */}
        {activeError && (
          <div
            id="editor-error"
            role="alert"
            className="mt-3 flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] bg-[#FCEEEE] border border-[#F0CFCF] text-[#A23B3B] text-[13.5px]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{activeError}</span>
          </div>
        )}

        {/* Loading status explanation (no fabricated percentages) */}
        {isAnalyzing && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 px-4 py-3 rounded-[10px] bg-[#EAF7F1] border border-[#B8E0CE] text-[#10654F] text-[13.5px] flex items-center gap-2.5"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              {isSlowRequest
                ? apiStatus?.reachable
                  ? 'Still running Gemini AI Analysis and verifying verbatim quotes — complex requests can take a few extra seconds…'
                  : 'Waking up the backend server — free hosting can take a few seconds on the first request. If it stays unavailable, BriefReady will switch smoothly to browser-side local analysis.'
                : 'Extracting atomic requirements, verifying verbatim source quotations, and checking scope safeguards…'}
            </span>
          </div>
        )}

        {/* API Failure with Local Fallback Option */}
        {analysisError && !isAnalyzing && (
          <div
            role="alert"
            className="mt-4 p-4 rounded-[12px] bg-[#FDF6E9] border border-[#F0D5A8] text-[#202124]"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4.5 h-4.5 text-[#B7791F] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-[13.5px] font-semibold text-[#202124]">
                  Analysis could not complete normally
                </p>
                <p className="text-[13px] text-[#69716D] mt-0.5 leading-relaxed">
                  {analysisError.message} Your text is safe in the editor above.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onUseLocalFallback}
                    className="px-3 py-1.5 rounded-[8px] bg-[#147D64] hover:bg-[#10654F] text-white text-[13px] font-medium transition-colors"
                  >
                    Local Analysis — Limited Accuracy
                  </button>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="px-3 py-1.5 rounded-[8px] bg-white hover:bg-[#FAFAF8] border border-[#E5E7E4] text-[#202124] text-[13px] font-medium transition-colors"
                  >
                    Retry AI Analysis
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Privacy Notice */}
        <div className="mt-4 flex items-start gap-2 text-[12.5px] text-[#69716D] px-1">
          <Lock className="w-3.5 h-3.5 text-[#147D64] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            When you click <span className="text-[#202124] font-medium">Analyse Request</span>, the pasted text is sent to our backend API for structured extraction
            {apiStatus?.geminiConfigured
              ? ` using Google Gemini AI${apiStatus?.configuredModel ? ` (${apiStatus.configuredModel})` : ''}. Avoid pasting sensitive credentials or private personal data.`
              : apiStatus?.reachable === false
                ? ' (backend server is currently unreachable — browser-side Local Analysis — Limited Accuracy will run automatically).'
                : ' (Gemini API is not currently configured — Local Analysis — Limited Accuracy will run automatically).'}
            {' '}Raw client requests are never logged or stored. Prefer zero external calls? Use{' '}
            <button
              type="button"
              onClick={handleManual}
              className="underline underline-offset-2 text-[#147D64] hover:text-[#10654F] font-medium"
            >
              Manual review
            </button>.
          </p>
        </div>

        {/* Sample Requests */}
        <section className="mt-10 pt-7 border-t border-[#E5E7E4]" aria-labelledby="sample-requests-heading">
          <div className="flex items-baseline justify-between mb-3.5">
            <h2 id="sample-requests-heading" className="text-[13.5px] font-semibold text-[#202124]">
              Try a sample request
            </h2>
            <span className="text-[12px] text-[#69716D]">Runs through the same analysis pipeline</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSample(sample.text)}
                disabled={isAnalyzing}
                className="text-left p-3.5 rounded-[12px] bg-white hover:bg-[#EAF7F1]/60 border border-[#E5E7E4] hover:border-[#B8E0CE] transition-colors shadow-subtle group disabled:opacity-50"
              >
                <div className="text-[13.5px] font-semibold text-[#202124] group-hover:text-[#10654F] mb-1">
                  {sample.label}
                </div>
                <div className="text-[12.5px] text-[#69716D] leading-snug">
                  {sample.description}
                </div>
              </button>
            ))}
          </div>
        </section>
      </motion.div>
    </main>
  );
}
