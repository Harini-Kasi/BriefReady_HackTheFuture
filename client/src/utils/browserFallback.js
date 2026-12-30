import { analyzeLocally } from './shared/localAnalyzer.js';

/**
 * Browser-side rule-based fallback using the exact same shared pure-JS analyzer
 * and evidence verifier as the Express server. Ensures BriefReady stays fully
 * functional even when the Render backend is sleeping, offline, or unreachable.
 */
export function runBrowserLocalAnalysis(text, fallbackReason) {
  const result = analyzeLocally(text);
  return {
    mode: 'local',
    modeLabel: 'Local Analysis — Limited Accuracy',
    model: null,
    latencyMs: 0,
    fallbackSource: 'browser',
    fallbackReason:
      fallbackReason ||
      'Backend API could not be reached. Analysed locally in your browser using rule-based checks.',
    projectTitle: result.projectTitle,
    summary: result.summary,
    findings: result.findings,
    analysedAt: new Date().toISOString(),
  };
}
