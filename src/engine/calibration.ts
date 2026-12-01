/**
 * Confidence-interval calibration. For each question the player gives a 90% interval.
 * A calibrated player's intervals contain the answer 90% of the time; a good one is also narrow.
 * Scored with the interval (Winkler) score, which is a proper scoring rule for central intervals:
 *   S = (hi − lo) + (2/β)·(lo − x)⁺ + (2/β)·(x − hi)⁺,   β = 0.1
 * computed on log10 values for quantities that span orders of magnitude. Lower is better.
 */
import type { EstimateQ } from "../data/estimates";
import { Rng } from "./rng";

export const BETA = 0.1;

export interface IntervalAnswer {
  q: EstimateQ;
  lo: number;
  hi: number;
}

export interface IntervalResult extends IntervalAnswer {
  hit: boolean;
  score: number;
  /** How many interval-widths the answer missed by (0 if hit). */
  missBy: number;
}

const tf = (q: EstimateQ, x: number) => (q.log ? Math.log10(Math.max(x, 1e-300)) : x);

export function scoreInterval(a: IntervalAnswer): IntervalResult {
  const lo = tf(a.q, a.lo);
  const hi = tf(a.q, a.hi);
  const x = tf(a.q, a.q.answer);
  const width = Math.max(hi - lo, 0);
  const below = Math.max(lo - x, 0);
  const above = Math.max(x - hi, 0);
  const score = width + (2 / BETA) * (below + above);
  // Normalise on linear questions by the answer's magnitude so questions are comparable.
  const scale = a.q.log ? 1 : Math.max(Math.abs(x), 1e-9);
  return {
    ...a,
    hit: below === 0 && above === 0,
    score: score / scale,
    missBy: width > 0 ? (below + above) / width : below + above > 0 ? Infinity : 0,
  };
}

export function drawQuestions(pool: EstimateQ[], n: number, seed: number): EstimateQ[] {
  return new Rng(seed).shuffle(pool.slice()).slice(0, n);
}

export function summarise(results: IntervalResult[]) {
  const hits = results.filter((r) => r.hit).length;
  const n = results.length;
  // Two-sided binomial check: is the hit rate plausibly 90%?
  const p = binomTwoSided(hits, n, 1 - BETA);
  return {
    hits,
    n,
    hitRate: n ? hits / n : 0,
    meanScore: n ? results.reduce((s, r) => s + r.score, 0) / n : 0,
    pValue: p,
    verdict:
      n < 5 ? "Too few answers to judge" : p >= 0.1 ? "Consistent with 90%" : hits / n < 0.9 ? "Overconfident: intervals too narrow" : "Underconfident: intervals too wide",
  };
}

function logChoose(n: number, k: number): number {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}

export function binomPmf(k: number, n: number, p: number): number {
  return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}

/** Two-sided exact binomial test p-value (sum of outcomes no more likely than the observed one). */
export function binomTwoSided(k: number, n: number, p: number): number {
  if (n === 0) return 1;
  const obs = binomPmf(k, n, p);
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const pi = binomPmf(i, n, p);
    if (pi <= obs * (1 + 1e-9)) s += pi;
  }
  return Math.min(1, s);
}
