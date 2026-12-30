import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadEnvFiles } from '../config.js';

describe('Environment loading independent of process.cwd()', () => {
  const originalKey = process.env.TEST_BRIEFREADY_FLAG;
  const originalCwd = process.cwd();
  let tempDir;

  afterEach(() => {
    process.chdir(originalCwd);
    if (originalKey === undefined) delete process.env.TEST_BRIEFREADY_FLAG;
    else process.env.TEST_BRIEFREADY_FLAG = originalKey;
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('loads root .env fallback when server/.env is absent regardless of cwd', () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'briefready-env-'));
    const fakeServerEnv = path.join(tempDir, 'server', '.env');
    const fakeRootEnv = path.join(tempDir, '.env');
    fs.mkdirSync(path.dirname(fakeServerEnv), { recursive: true });
    fs.writeFileSync(fakeRootEnv, 'TEST_BRIEFREADY_FLAG=from_root_env\n');
    delete process.env.TEST_BRIEFREADY_FLAG;

    // Change cwd to unrelated OS temp dir
    process.chdir(os.tmpdir());
    const info = loadEnvFiles({ serverEnvPath: fakeServerEnv, rootEnvPath: fakeRootEnv });
    expect(info.loadedFiles).toContain('.env');
    expect(process.env.TEST_BRIEFREADY_FLAG).toBe('from_root_env');
  });

  it('prefers server/.env over root .env without overriding host process.env', () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'briefready-env-'));
    const fakeServerEnv = path.join(tempDir, 'server', '.env');
    const fakeRootEnv = path.join(tempDir, '.env');
    fs.mkdirSync(path.dirname(fakeServerEnv), { recursive: true });
    fs.writeFileSync(fakeServerEnv, 'TEST_BRIEFREADY_FLAG=from_server_env\n');
    fs.writeFileSync(fakeRootEnv, 'TEST_BRIEFREADY_FLAG=from_root_env\n');

    delete process.env.TEST_BRIEFREADY_FLAG;
    loadEnvFiles({ serverEnvPath: fakeServerEnv, rootEnvPath: fakeRootEnv });
    expect(process.env.TEST_BRIEFREADY_FLAG).toBe('from_server_env');

    // Host env (like Render dashboard vars) must win
    process.env.TEST_BRIEFREADY_FLAG = 'from_render_host';
    loadEnvFiles({ serverEnvPath: fakeServerEnv, rootEnvPath: fakeRootEnv });
    expect(process.env.TEST_BRIEFREADY_FLAG).toBe('from_render_host');
  });
});
