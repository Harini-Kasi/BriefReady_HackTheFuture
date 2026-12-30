# BriefReady Architecture

## High-Level Flow

```
User pastes single client request (Screen 1)
   │
   ├─► Manual review option ──► Local workspace (zero network calls)
   │
   └─► POST /api/analyze (Express backend)
         │
         ├─► Helmet + CORS + 64kb body limit + Rate limit + Zod validation
         ├─► mode: 'gemini' or configured GEMINI_API_KEY
         │     └─► @google/genai structured JSON (bounded timeout + 1 retry)
         │           └─► JSON fence recovery + Zod validation
         ├─► Fallback / mode: 'local'
         │     └─► Deterministic localAnalyzer.js (extracts from actual input)
         │
         ├─► evidenceVerifier.js (BOTH AI and local paths pass through this!)
         │     ├─► Verbatim quote check & programmatic sourceStart/sourceEnd offsets
         │     ├─► Missing items stripped of quotes & deliverables
         │     ├─► Unverified Confirmed quotes downgraded to Unclear
         │     ├─► Negation / tentative / future phrase context guards
         │     ├─► Hallucination guards (ASAP≠date, affordable≠budget, app≠Android,
         │     │     online ordering≠online payment, Swiggy≠GPS/delivery riders)
         │     └─► Login vs guest checkout contradiction safeguard
         │
         └─► questionRanker.js ──► JSON response to React Workspace (Screen 2)
```

## Single Source of Truth (Frontend State)

`client/src/context/BriefContext.jsx` uses React Context + `useReducer` with immutable undo/redo snapshots (`past` / `future`, capped at 40 entries).

Primary mutable state:
- `originalText` — the pasted request (plain text, never rendered with `dangerouslySetInnerHTML`)
- `findings[]` — atomic requirements with `status`, `exactQuote`, `sourceStart`, `sourceEnd`, `isDeliverable`, `scopeDisposition`, `provenance`, `clientAnswer`, `questionStatus`, `isCompleted`, `conflictGroup`, `unverifiedEvidence`
- `briefOverrides` — map of manually edited brief sections keyed by section ID so unrelated finding updates never overwrite user edits

Derived selectors (computed deterministically via `useMemo`):
- `counts` — Confirmed, Unclear, Missing totals
- `deliverables` — `committed` (ONLY `status === 'Confirmed' && scopeDisposition === 'in_scope' && isDeliverable`), `unresolved`, `excluded`
- `questions` — `active` (ranked, deduplicated, conditionally suppressed), `resolved`, `suppressed`
- `briefSections` — 12 structured document sections combining confirmed facts with `briefOverrides`

## Core Innovation Mechanics

### 1. Evidence-Linked Requirements
- **Backend**: `server/src/services/evidenceVerifier.js` computes exact character offsets via `locateQuoteOffsets()`, supporting repeated phrases by tracking already-used ranges and mapping whitespace/case-insensitive matches back to verbatim indices in the original text.
- **Frontend**: `client/src/utils/evidenceSegments.js` collects all unique start/end boundaries and produces non-overlapping contiguous plain-text segments, each carrying `findingIds[]`. Overlapping spans are rendered safely as React `<mark>` buttons that cycle through linked findings on click and show an accessible explanation popover.

### 2. Dynamic Checklist Safeguards
- Any status change away from `Confirmed` inside the reducer automatically forces `isDeliverable = false`, restores `questionStatus = 'open'`, generates a clarification question if absent, and removes the item from `deliverables.committed`.
- Resolving a client question stores the answer in `clientAnswer` separately from `exactQuote`, marks `provenance: 'client_confirmed_answer'`, and checks whether the answer defers/excludes scope so deferred items never become deliverables.

### 3. Adaptive Question Prioritisation
- Ranking score combines:
  - Priority tier (`Critical`: 400, `High`: 300, `Medium`: 200, `Low`: 100)
  - Category scope impact (`project_objective`: 10, `explicit_exclusions`: 9, `platform`/`deadline`: 8, etc.)
  - Contradiction bonus (+80), `Unclear` bonus (+15), unverified quote bonus (+10), `undecided` penalty (-40)
- Conditional suppression hides delivery address/rider questions when pickup-only fulfilment is confirmed, and hides payment gateway setup questions when online payments are excluded (unless marked `future_option`).

## Security & Reliability

- **No secrets in frontend**: `GEMINI_API_KEY` exists solely on the Express server.
- **Prompt-injection defense**: Client text is wrapped inside `<client_request>` tags and explicitly treated as untrusted data.
- **No raw logging**: The API never logs raw client request bodies.
- **No database**: Zero persistent storage of client messages.
- **HTTP hardening**: Helmet headers, configurable CORS, 64kb JSON body limit, `express-rate-limit` (30 requests/minute per IP on `/api/analyze`).
- **Safe exports**: Clipboard API with hidden `<textarea>` + `execCommand('copy')` fallback; Markdown blob download; client-side paginated PDF via `jsPDF`.
