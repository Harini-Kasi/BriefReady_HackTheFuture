import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { getConfig } from './config.js';
import { AnalyzeRequestSchema } from './schemas/analysisSchema.js';
import { analyzeWithGemini, classifyGeminiError } from './services/geminiService.js';
import { analyzeLocally } from './services/localAnalyzer.js';
import { rankQuestions } from './services/questionRanker.js';

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

export function createApp(overrides = {}) {
  const config = getConfig();
  const allowedOrigins = config.allowedOrigins.map(normalizeOrigin).filter(Boolean);
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const norm = normalizeOrigin(origin);
        if (allowedOrigins.includes('*') || allowedOrigins.includes(norm)) {
          return callback(null, true);
        }
        if (!config.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(norm)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy.'));
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    }),
  );

  app.use(express.json({ limit: '64kb' }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: overrides.rateLimitMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many analysis requests. Please wait a minute and try again.',
      code: 'RATE_LIMITED',
    },
  });

  // Track last Gemini runtime status in memory WITHOUT consuming quota on /api/health.
  let lastGeminiState = {
    status: 'untested', // 'untested' | 'ok' | 'rate_limited' | 'auth_error' | 'unsupported_model' | 'unavailable'
    checkedAt: null,
  };

  function getServiceStatus(cfg) {
    if (!cfg.geminiApiKey) return 'unconfigured';
    if (lastGeminiState.status === 'ok') return 'operational';
    if (lastGeminiState.status === 'rate_limited') return 'rate_limited';
    if (lastGeminiState.status === 'auth_error') return 'auth_error';
    if (lastGeminiState.status === 'unsupported_model') return 'unsupported_model';
    if (lastGeminiState.status === 'unavailable') return 'degraded';
    return 'configured_unverified';
  }

  // Helpful root route so opening the API URL in a browser never shows "Cannot GET /".
  app.get('/', (_req, res) => {
    const cfg = getConfig();
    const configured = Boolean(cfg.geminiApiKey);
    res.json({
      service: 'BriefReady API',
      status: 'ok',
      message: cfg.isProduction
        ? 'Backend API is running. Open the BriefReady frontend app to use the workspace.'
        : 'Backend API is running. Open http://localhost:5173 in your browser to use the BriefReady UI.',
      endpoints: {
        health: 'GET /api/health',
        analyze: 'POST /api/analyze',
      },
      geminiConfigured: configured,
      configuredModel: configured ? cfg.geminiModel : null,
      serviceStatus: getServiceStatus(cfg),
    });
  });

  // Quota-free health check — separates credential presence from live inference status.
  app.get('/api/health', (_req, res) => {
    const cfg = getConfig();
    const configured = Boolean(cfg.geminiApiKey);
    res.json({
      status: 'ok',
      service: 'briefready-api',
      geminiConfigured: configured,
      configuredModel: configured ? cfg.geminiModel : null,
      model: configured ? cfg.geminiModel : null,
      serviceStatus: getServiceStatus(cfg),
      healthCheckUsesQuota: false,
      lastInferenceStatus: lastGeminiState.status,
      lastInferenceAt: lastGeminiState.checkedAt,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze', limiter, async (req, res) => {
    // Do NOT log raw client request text for privacy.
    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return res.status(400).json({
        error: firstIssue?.message || 'Invalid request payload.',
        code: 'VALIDATION_ERROR',
      });
    }

    const { text, mode } = parsed.data;
    const cfg = getConfig();
    const geminiFn = overrides.analyzeWithGemini || analyzeWithGemini;
    const localFn = overrides.analyzeLocally || analyzeLocally;

    if (mode === 'local') {
      const localResult = localFn(text);
      return res.json({
        mode: 'local',
        modeLabel: 'Local Analysis — Limited Accuracy',
        fallbackSource: 'server',
        fallbackReason: null,
        projectTitle: localResult.projectTitle,
        summary: localResult.summary,
        findings: localResult.findings,
        questionOrder: rankQuestions(localResult.findings),
        analysedAt: new Date().toISOString(),
      });
    }

    const shouldTryGemini = mode === 'gemini' || (mode === 'auto' && Boolean(cfg.geminiApiKey));

    if (shouldTryGemini) {
      try {
        const aiResult = await geminiFn(text);
        lastGeminiState = { status: 'ok', checkedAt: new Date().toISOString() };
        return res.json({
          mode: 'gemini',
          modeLabel: 'Gemini AI Analysis',
          model: aiResult.model || cfg.geminiModel,
          latencyMs: aiResult.latencyMs ?? null,
          fallbackSource: null,
          fallbackReason: null,
          projectTitle: aiResult.projectTitle,
          summary: aiResult.summary,
          findings: aiResult.findings,
          questionOrder: rankQuestions(aiResult.findings),
          analysedAt: new Date().toISOString(),
        });
      } catch (err) {
        const classified = classifyGeminiError(err);
        lastGeminiState = {
          status:
            classified.code === 'QUOTA_EXCEEDED'
              ? 'rate_limited'
              : classified.code === 'AUTH_ERROR'
                ? 'auth_error'
                : classified.code === 'UNSUPPORTED_MODEL'
                  ? 'unsupported_model'
                  : 'unavailable',
          checkedAt: new Date().toISOString(),
        };
        if (mode === 'gemini') {
          const statusCode =
            classified.code === 'QUOTA_EXCEEDED'
              ? 429
              : classified.code === 'TIMEOUT'
                ? 504
                : 502;
          return res.status(statusCode).json({
            error: classified.message,
            code: classified.code,
            canUseLocalFallback: true,
          });
        }
        const localResult = localFn(text);
        return res.json({
          mode: 'local',
          modeLabel: 'Local Analysis — Limited Accuracy',
          fallbackSource: 'server',
          fallbackReason: classified.message,
          fallbackCode: classified.code,
          projectTitle: localResult.projectTitle,
          summary: localResult.summary,
          findings: localResult.findings,
          questionOrder: rankQuestions(localResult.findings),
          analysedAt: new Date().toISOString(),
        });
      }
    }

    const localResult = localFn(text);
    return res.json({
      mode: 'local',
      modeLabel: 'Local Analysis — Limited Accuracy',
      fallbackSource: 'server',
      fallbackReason: 'Gemini API key is not configured on the server. Running local rule-based analysis.',
      fallbackCode: 'NOT_CONFIGURED',
      projectTitle: localResult.projectTitle,
      summary: localResult.summary,
      findings: localResult.findings,
      questionOrder: rankQuestions(localResult.findings),
      analysedAt: new Date().toISOString(),
    });
  });

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Request payload is too large. Maximum input size is 10,000 characters.',
        code: 'PAYLOAD_TOO_LARGE',
      });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({
        error: 'Malformed JSON payload.',
        code: 'INVALID_JSON',
      });
    }
    if (err?.message?.includes('CORS')) {
      return res.status(403).json({
        error: 'Origin not allowed.',
        code: 'CORS_DENIED',
      });
    }
    return res.status(500).json({
      error: 'An unexpected server error occurred.',
      code: 'INTERNAL_ERROR',
    });
  });

  return app;
}

const defaultApp = createApp();
export default defaultApp;
