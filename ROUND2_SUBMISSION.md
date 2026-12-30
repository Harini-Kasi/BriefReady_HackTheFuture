# BriefReady — HackTheFuture Round 2 Submission

**Team**: Dynamic Sparks
- **Harini Kasi T** — Team Leader, backend, AI integration, extraction and validation
- **Monisha P** — Frontend, UI/UX, adaptive question ranking, interactive brief and checklist

---

## Completed Features

- **Screen 1 — Request Input**:
  - Minimal header with original document/checkmark BriefReady logo, `How it works` modal, and `New Request`.
  - Clean editor with Paste from clipboard (with fallback guidance), 10,000-character counter, Clear input, accessible validation (`role="alert"`, `aria-invalid`), `Ctrl+Enter` shortcut, AI privacy notice, and local Manual review mode.
  - Three clickable sample requests (`Bakery website`, `College canteen application`, `E-commerce redesign`) feeding into the exact same `/api/analyze` pipeline.
- **Screen 2 — Interactive Review Workspace**:
  - Responsive 40/60 split workspace on desktop; stacked layout + accessible original-request slide-over drawer on mobile.
  - Strictly light productivity aesthetic (`#FAFAF8`, `#FFFFFF`, `#147D64`, `#EAF7F1`, `#202124`, `#69716D`, `#E5E7E4`, `#168260`, `#B7791F`, `#83529B`).
  - Left panel: verbatim highlighted text, overlapping-span safe segmentation, prev/next evidence stepper, accessible evidence popover, legend, and Edit & reanalyse.
  - Right panel: clickable Confirmed/Unclear/Missing count pills, sticky toolbar (Undo, Redo, Copy menu, Markdown download, PDF export), and four tabs (`Review`, `Project Brief`, `Deliverables`, `Client Questions`).
- **Backend AI Requirement Engine (`POST /api/analyze` & `GET /api/health`)**:
  - Official `@google/genai` SDK with structured JSON schema output (`responseMimeType: 'application/json'`, `responseSchema`), bounded timeout, bounded retry, markdown-fence JSON recovery, and Zod validation.
  - Server-side `evidenceVerifier.js` guaranteeing programmatic offsets, verbatim quote verification, unverified confirmation downgrade, negation/tentative/future checks, domain hallucination guards, and contradiction detection.
  - Deterministic local rule-based fallback (`localAnalyzer.js`) automatically available when Gemini is unconfigured, quota-limited, or unavailable — clearly labelled **"Local analysis — limited accuracy"**.
- **Three Core Innovations**:
  1. Evidence-linked requirements (bidirectional click/focus, overlapping & repeated phrase safety, no fabricated quotes on Missing items).
  2. Dynamic checklist safeguards (single source of truth, automatic removal & question restoration on demotion, client answers stored separately from original quotes, undo/redo, deduplication).
  3. Adaptive question prioritisation (deterministic scoring, top 5 + `Show all`, conditional suppression, editable questions, Email/WhatsApp message generator).
- **Exports & Reliability**:
  - Working Copy complete brief / checklist / questions / single requirement / client message with clipboard fallback.
  - Working Markdown (`.md`) and paginated PDF (`jsPDF`) exports from latest edited state.
  - Error boundary, Helmet, configurable CORS, rate limiting, 64kb body limit, safe plain-text rendering, no raw request logging.

---

## Implementation Highlights & Design Decisions

- **Self-contained `client/` and `server/` directories**: Keeps Vercel (`client/`) and Render (`server/`) deployments straightforward without monorepo bundler workarounds.
- **Zero unverified AI assumptions**: Both Gemini output and local rule-based output pass through the exact same `verifyFindings()` safeguard layer before returning to the client.
- **Reliable Multi-Tier Fallback & Truthful Labels**:
  - Exact inference labels throughout the UI: **`Gemini AI Analysis`**, **`Local Analysis — Limited Accuracy`**, and **`Manual Review`**.
  - Express server-side rule-based fallback (`server/src/services/localAnalyzer.js`) automatically handles missing key, quota exhaustion (`429`), unsupported model (`404`), timeouts, and Gemini errors — with **no retries on exhausted quotas**.
  - **Browser-side rule-based fallback** (`client/src/utils/browserFallback.js` using synced shared pure-JS `evidenceVerifier.js` and `localAnalyzer.js`) keeps BriefReady fully functional if Render is sleeping, offline, or unreachable.
  - Meaningful Render cold-start feedback after 5 seconds, preserved user input, and a one-click **`Retry AI Analysis`** button right in the workspace banner.
- **Quota Optimisation & Hardening**:
  - One Gemini call per analysis under normal conditions (`maxOutputTokens: 2048`, `temperature: 0.1`), zero retries on 429/quota/auth/404/timeout, and in-flight duplicate-click prevention (`inFlightRef`).
  - Quota-free `GET /api/health` endpoint; no authentication, user API key, or sign-in required.
  - Removed accidental `"briefready": "file:.."` self-dependency from `server/package.json` for clean Render installs.
  - CORS origin normalization handles trailing slashes in `CLIENT_URL`.
- **Configuration Fix & Safe Health Status**:
  - Root cause of `geminiConfigured: false` resolved: `GEMINI_API_KEY` lived in root `.env`, while bare `dotenv.config()` only checked `server/.env` when run from `server/`. Fixed in `server/src/config.js` using absolute `import.meta.url` paths (`server/.env` first, root `.env` second, never overriding Render/host `process.env`).
  - `GET /api/health` is quota-free and separates credential presence from runtime availability (`geminiConfigured`, `configuredModel`, `serviceStatus`, `healthCheckUsesQuota: false`).
- **Live Gemini 2.5 Flash Verification**:
  - Verified live, non-mocked `gemini-2.5-flash` responses across 3 unfamiliar domains (veterinary clinic portal, library lending contradiction, photographer booking app + prompt injection): **3 / 3 passed**, **14 / 14 quotes verbatim verified**, latency `2.5s–9.2s`.
  - Also verified end-to-end via Playwright Chromium against live `gemini-2.5-flash` (desktop `3.5s` on bakery request, mobile `390×844` on college canteen request).
- **Judge-Friendly UX & Safe Retry**:
  - Landing screen shows a minimal `1 Paste request → 2 Review evidence & questions → 3 Copy or export brief` workflow strip with prominent editor, obvious `Analyse Request` button, clickable samples, and zero login/modal friction.
  - Review workspace immediately explains `Confirmed` (explicit commitment), `Unclear` (ambiguous, future, or conflict), and `Missing` (unstated decision, no quote), exposes direct `Copy Brief` / `Copy Questions` toolbar actions, and prompts to click any highlighted quote.
  - `Retry AI Analysis` asks for confirmation when manual edits exist so edits are never silently discarded.
- **Verification Script**:
  - Added `server/scripts/verifyGemini.js` (`npm --prefix server run verify:gemini`) to validate model support and execute 3 real, non-mocked Gemini requests across unfamiliar domains.

---

## Known Limitations & Pending Verification

- Local rule-based fallback mode uses deterministic pattern matching and cannot match full semantic understanding of arbitrary phrasing compared to live Gemini.
- Transient upstream `503`/load hiccups from Gemini free tier can occasionally occur; one bounded retry handles transient `5xx` errors, and `429` quota exhaustion falls back immediately without wasting quota.
- **Public deployment & fresh-browser incognito verification have not yet been executed** because no GitHub remote, Vercel project, or Render service is connected yet.
- No persistence across full browser reloads (by design — no database or local request storage for privacy).

---

## Reserved for Round 3 (Not Implemented in MVP)

1. Client reply reconciliation and requirement change history.
2. Cross-requirement dependency and contradiction analysis with resolution previews.
3. Acceptance criteria builder with testable completion conditions and human approval.
