import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SERVER_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

let lastEnvLoadInfo = {
  loadedFiles: [],
  initialized: false,
};

/**
 * Loads environment files via absolute paths independent of process.cwd().
 * Priority (never overriding existing host/Render process.env vars):
 *   1. process.env (Render / shell / CI environment)
 *   2. server/.env
 *   3. project-root .env
 */
export function loadEnvFiles(options = {}) {
  const serverEnvPath = options.serverEnvPath ?? path.join(SERVER_ROOT, '.env');
  const rootEnvPath = options.rootEnvPath ?? path.join(PROJECT_ROOT, '.env');
  const loadedFiles = [];

  for (const candidate of [serverEnvPath, rootEnvPath]) {
    if (fs.existsSync(candidate)) {
      const result = dotenv.config({ path: candidate, override: false });
      if (!result.error) {
        loadedFiles.push(path.basename(path.dirname(candidate)) === 'server' ? 'server/.env' : '.env');
      }
    }
  }

  lastEnvLoadInfo = {
    loadedFiles,
    initialized: true,
  };
  return lastEnvLoadInfo;
}

// Execute immediately at module load before any AI service reads config.
loadEnvFiles();

export function getEnvLoadInfo() {
  return { ...lastEnvLoadInfo };
}

export function getConfig() {
  const port = Number.parseInt(process.env.PORT || '3001', 10);
  const clientUrlRaw = process.env.CLIENT_URL || 'http://localhost:5173';
  const allowedOrigins = clientUrlRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    port: Number.isNaN(port) ? 3001 : port,
    allowedOrigins,
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
    geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    isProduction: process.env.NODE_ENV === 'production',
    maxRequestChars: 10000,
    requestTimeoutMs: 25000,
    maxRetries: 1,
  };
}
