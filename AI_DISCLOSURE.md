# AI Disclosure & External Dependencies

## AI Assistance Used During Development

- Google Gemini (via Antigravity IDE assistant) was used to help scaffold the codebase, write verification rules, craft UI components, author automated tests, and draft technical documentation under human direction and review.
- All requirements, design tokens, safeguards, and test expectations were verified by running the actual build, backend test suite, frontend test suite, and Playwright browser workflow.

## Runtime AI Integration

- **Google Gemini API (`@google/genai`)**: Used exclusively on the backend (`server/src/services/geminiService.js`) when `GEMINI_API_KEY` is configured to extract structured JSON requirement findings from the user's pasted client request.
- Every AI-returned quotation is programmatically verified verbatim against the original input server-side (`server/src/services/evidenceVerifier.js`). If `GEMINI_API_KEY` is absent or the API fails, BriefReady transparently runs deterministic local rule-based analysis (`server/src/services/localAnalyzer.js`).

## Open-Source Dependencies

### Backend (`server/package.json`)
- `@google/genai` — Official Google Gemini SDK
- `express` — HTTP web framework
- `cors` — Configurable CORS middleware
- `helmet` — Security HTTP headers
- `express-rate-limit` — Request rate limiting
- `zod` — Runtime schema validation
- `dotenv` — Environment variable loading
- `vitest` / `supertest` — Dev/test dependencies

### Frontend (`client/package.json`)
- `react`, `react-dom` — UI library
- `vite`, `@vitejs/plugin-react` — Build tool & dev server
- `tailwindcss`, `postcss`, `autoprefixer` — Utility CSS styling
- `lucide-react` — Minimal icon set
- `framer-motion` — Subtle transitions with reduced-motion support
- `jspdf` — Client-side paginated PDF export
- `zod` — Client validation dependency
- `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test` — Dev/test dependencies
