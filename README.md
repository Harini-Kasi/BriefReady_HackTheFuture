# BriefReady

**Turn unclear client requests into accurate, evidence-backed, editable project briefs.**

Built for **HackTheFuture Hackathon Round 2** by **Team Dynamic Sparks**:
- **Harini Kasi T** — Team Leader, backend, AI integration, extraction and validation
- **Monisha P** — Frontend, UI/UX, adaptive question ranking, interactive brief and checklist

---

## Key Features

- **Request Input Workspace (`Screen 1`)**: Clean editor with clipboard paste, character counter (10,000 max), accessible validation, `Ctrl+Enter` shortcut, AI processing privacy notice, local manual-review mode, and 3 clickable sample requests that run through the real analysis pipeline.
- **Interactive Split Review Workspace (`Screen 2`)**: 40/60 desktop split (stacked + accessible original-request drawer on mobile) with four tabs:
  - **Review**: Filterable document-style rows, inline editing, add/delete/reopen, provenance badges, and one-click evidence jumping.
  - **Project Brief**: 12 structured, inline-editable sections with `To be confirmed` for unresolved fields and `"Manual edit"` preservation.
  - **Deliverables**: Checkable confirmed in-scope deliverables grouped by category, with unresolved and excluded items visibly separated.
  - **Client Questions**: Adaptive prioritisation showing the top 5 questions first (`Show all` toggle), conditional suppression, suggested options (never auto-confirmed), custom answers, undecided/resolve/reopen, and Email / WhatsApp client message previews.
- **Three Core Innovations**:
  1. **Evidence-linked requirements** with exact verbatim quotes, programmatic offset verification, and overlapping/repeated phrase segmentation.
  2. **Dynamic checklist safeguards** driven by a single source of truth so demoting, excluding, or deferring items updates the brief, deliverables, counts, and questions immediately.
  3. **Adaptive question prioritisation** with deterministic ranking rules and conditional suppression (e.g., pickup-only hides delivery address/rider questions).
- **Resilient Local Fallback**: If Gemini is unconfigured, quota-limited, or unavailable, BriefReady automatically offers local rule-based analysis clearly labelled **"Local analysis — limited accuracy"** without losing user input.
- **Exports**: Copy complete brief, checklist, individual requirement, questions, or formatted Email/WhatsApp message; download Markdown (`.md`) and paginated PDF (`jsPDF`) using the latest edited state.

---

## Tech Stack

- **Frontend**: React 19, Vite, JavaScript, Tailwind CSS, Lucide React, Framer Motion, jsPDF, Zod
- **Backend**: Node.js (≥20), Express.js, `@google/genai`, Zod, Helmet, CORS, `express-rate-limit`
- **State**: React Context + `useReducer` with Undo/Redo
- **Testing**: Vitest, React Testing Library, Supertest, Playwright
- **Deployment**: Vercel (frontend) & Render (backend)

---

## Local Setup

### 1. Install dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 2. Configure environment variables

Copy `.env.example` to `server/.env` (never commit real keys):

```bash
cp .env.example server/.env
```

Environment variables:

| Variable | Side | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Backend | *(empty)* | Google Gemini API key (server-only). If omitted, local rule-based mode runs transparently. |
| `GEMINI_MODEL` | Backend | `gemini-2.5-flash` | Gemini model used for structured JSON extraction. |
| `PORT` | Backend | `3001` | Express API port. |
| `CLIENT_URL` | Backend | `http://localhost:5173` | Allowed CORS origin(s), comma-separated. |
| `VITE_API_BASE_URL` | Frontend | *(empty)* | Backend base URL for deployed frontend. Leave empty locally to use Vite proxy (`/api`). |

### 3. Run in development

Start both backend and frontend together:

```bash
npm run dev
```

Or separately in two terminals:

```bash
npm run dev:server   # http://localhost:3001
npm run dev:client   # http://localhost:5173
```

---

## Running Tests & Production Build

```bash
# Backend unit + API tests (Vitest + Supertest)
npm run test:server

# Frontend unit + integration tests (Vitest + React Testing Library)
npm run test:client

# End-to-end tests (Playwright — run `npx --prefix client playwright install chromium` once if needed)
npm run test:e2e

# Production frontend build
npm run build
```

---

## Deployment

### Backend (Render)

1. Push the repository to GitHub.
2. Create a new **Web Service** on Render (or use the included `render.yaml`).
3. Set **Root Directory** to `server`.
4. **Build Command**: `npm install`
5. **Start Command**: `npm start`
6. **Health Check Path**: `/api/health`
7. Set environment variables: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `CLIENT_URL=https://<your-vercel-domain>.vercel.app`, `NODE_ENV=production`.

### Frontend (Vercel)

1. Import the repository in Vercel.
2. Set **Root Directory** to `client` (configured with `client/vercel.json`).
3. **Framework Preset**: Vite (`npm run build`, output `dist`).
4. Set environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`.
5. Deploy and update `CLIENT_URL` on Render if your Vercel URL changed.

---

## Project Structure

```
BriefReady/
├── client/                  # Self-contained React + Vite frontend
│   ├── e2e/                 # Playwright E2E workflow tests
│   ├── public/              # Minimal document/checkmark SVG favicon
│   ├── src/
│   │   ├── components/      # Screen 1, Screen 2, tabs, modals, drawer
│   │   ├── context/         # BriefContext + useReducer single source of truth
│   │   ├── data/            # Sample requests & status/category metadata
│   │   ├── test/            # Vitest + RTL tests
│   │   └── utils/           # Evidence segmenter, ranker, brief builder, exporters, API
│   └── vercel.json
├── server/                  # Self-contained Express + Gemini backend
│   └── src/
│       ├── schemas/         # Zod validation & Gemini response schema
│       ├── services/        # Gemini client, evidence verifier, local analyzer, ranker
│       └── tests/           # Vitest + Supertest suite
├── scripts/dev.js           # Concurrent local dev runner
├── render.yaml
├── .env.example
├── ARCHITECTURE.md
├── TESTING.md
├── ROUND2_SUBMISSION.md
└── AI_DISCLOSURE.md
```

---

## License & Notes

No authentication, database, or paid dependencies are required. Raw client requests are never logged or persisted server-side.
