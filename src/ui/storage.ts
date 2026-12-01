/**
 * Session history, kept in the browser. Each mode records one luck-free skill score per
 * session so progress can be charted. Wrapped in try/catch: storage may be unavailable.
 */
export type Mode = "mm" | "kelly" | "calibration" | "arithmetic";

export interface SessionRecord {
  mode: Mode;
  at: string;
  level: string;
  seed: number;
  /** The mode's headline skill metric (see METRICS). */
  score: number;
  detail: Record<string, number | string>;
}

export const METRICS: Record<Mode, { label: string; format: (x: number) => string; higherBetter: boolean }> = {
  mm: { label: "Edge captured", format: (x) => `${(x * 100).toFixed(0)}%`, higherBetter: true },
  kelly: { label: "Growth efficiency", format: (x) => `${(x * 100).toFixed(0)}%`, higherBetter: true },
  calibration: { label: "Hit rate", format: (x) => `${(x * 100).toFixed(0)}%`, higherBetter: true },
  arithmetic: { label: "Net score", format: (x) => x.toFixed(0), higherBetter: true },
};

const KEY = "marketcraft.sessions.v1";

export function loadSessions(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SessionRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveSession(r: Omit<SessionRecord, "at">): void {
  try {
    const all = loadSessions();
    all.push({ ...r, at: new Date().toISOString() });
    localStorage.setItem(KEY, JSON.stringify(all.slice(-2000)));
  } catch {
    /* storage unavailable: the session still plays, it just isn't remembered */
  }
}

export function clearSessions(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function exportSessions(): string {
  return JSON.stringify(loadSessions(), null, 2);
}
