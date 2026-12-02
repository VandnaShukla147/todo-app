import { setTimeout as delay } from 'node:timers/promises';

const SERVER_URL = process.env.SMOKE_SERVER_URL || 'http://localhost:3001';
const CLIENT_URL = process.env.SMOKE_CLIENT_URL || 'http://localhost:5173';
const TIMEOUT_MS = Number(process.env.SMOKE_TIMEOUT_MS || 15000);
const RETRY_DELAY_MS = Number(process.env.SMOKE_RETRY_DELAY_MS || 500);

async function fetchWithTimeout(url, { timeoutMs } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timeout);
  }
}

async function waitForOk(url, { timeoutMs }) {
  const start = Date.now();
  let lastErr;

  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetchWithTimeout(url, { timeoutMs: Math.min(5000, timeoutMs) });
      if (res.ok) return res;
      lastErr = new Error(`Non-2xx response: ${res.status}`);
    } catch (err) {
      lastErr = err;
    }

    await delay(RETRY_DELAY_MS);
  }

  throw new Error(`Timed out waiting for OK from ${url}: ${lastErr?.message || 'unknown error'}`);
}

async function main() {
  // 1) Backend basic availability
  await waitForOk(`${SERVER_URL}/api/todos`, { timeoutMs: TIMEOUT_MS });

  // 2) Frontend availability (dev server or preview server)
  // Vite returns HTML at /, so OK is sufficient.
  await waitForOk(`${CLIENT_URL}/`, { timeoutMs: TIMEOUT_MS });

  console.log('SMOKE_OK');
}

main().catch((err) => {
  console.error('SMOKE_FAILED');
  console.error(err);
  process.exitCode = 1;
});
