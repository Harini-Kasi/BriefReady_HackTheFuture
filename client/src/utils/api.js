const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export async function fetchApiHealth() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_BASE}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return { reachable: false, geminiConfigured: false };
    const data = await res.json();
    return { reachable: true, ...data };
  } catch {
    return { reachable: false, geminiConfigured: false };
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestAnalysis(text, mode = 'auto', options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 35000;
  const slowMs = options.slowMs ?? 5000;
  let slowTimer;

  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof options.onSlowRequest === 'function') {
    slowTimer = setTimeout(() => {
      options.onSlowRequest();
    }, slowMs);
  }

  try {
    const res = await fetch(`${API_BASE}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, mode }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed with status ${res.status}`);
      err.code = data.code || (res.status >= 500 ? 'BACKEND_UNAVAILABLE' : 'API_ERROR');
      err.status = res.status;
      err.canUseLocalFallback = Boolean(data.canUseLocalFallback || res.status >= 500);
      err.isNetworkOrBackendFailure = res.status >= 500;
      throw err;
    }

    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error(
        'The backend server took too long to respond (it may be waking up from sleep).',
      );
      timeoutErr.code = 'TIMEOUT';
      timeoutErr.canUseLocalFallback = true;
      timeoutErr.isNetworkOrBackendFailure = true;
      throw timeoutErr;
    }
    if (err instanceof TypeError) {
      const netErr = new Error(
        'Could not reach the BriefReady backend server (it may be offline or waking up).',
      );
      netErr.code = 'BACKEND_UNAVAILABLE';
      netErr.canUseLocalFallback = true;
      netErr.isNetworkOrBackendFailure = true;
      throw netErr;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    if (slowTimer) clearTimeout(slowTimer);
  }
}
