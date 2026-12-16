export const NA = 'NOT_AVAILABLE';

// Review stages return JSON like {"verdict": "...", "summary": "<text with handoff>"}.
export function unwrapOutput(output) {
  if (output == null) return { text: null, verdict: null };
  const t = String(output).trim();
  if (t.startsWith('{')) {
    try {
      const o = JSON.parse(t);
      if (o && typeof o === 'object' && typeof o.summary === 'string') {
        return { text: o.summary, verdict: typeof o.verdict === 'string' ? o.verdict : null, handoff: typeof o.handoff === 'string' ? o.handoff : null, findings: o.findings ?? null };
      }
    } catch { /* not JSON, treat as plain text */ }
  }
  return { text: String(output), verdict: null };
}

export const isReviewStage = (name) => /review/i.test(name || '');

const VERDICTS = new Set(['APPROVED', 'CHANGES_REQUIRED']);

// Verdict only for review stages. Value comes from the output itself or is NOT_AVAILABLE.
export function extractVerdict(stageName, text, wrappedVerdict) {
  if (!isReviewStage(stageName)) return null;
  const w = wrappedVerdict && wrappedVerdict.toUpperCase();
  if (w && VERDICTS.has(w)) return w;
  const m = text && /\bverdict["']?\s*[:=]\s*["']?(APPROVED|CHANGES_REQUIRED)\b/i.exec(text);
  return m ? m[1].toUpperCase() : NA;
}

export function extractHandoff(text) {
  if (!text) return { received: NA, block: NA };
  const rec = /^HANDOFF RECEIVED:\s*(.+)$/im.exec(text);
  const end = /=+\s*END HANDOFF\s*=+/gi; let last = null, m;
  while ((m = end.exec(text))) last = m;
  let block = NA;
  if (last) {
    const startRe = /^=+\s*HANDOFF\b(?![^\n]*END)[^\n]*$/gim; let s = null, sm;
    while ((sm = startRe.exec(text)) && sm.index < last.index) s = sm;
    if (s) block = text.slice(s.index, last.index + last[0].length).trim();
  }
  return { received: rec ? rec[1].trim() : NA, block };
}
