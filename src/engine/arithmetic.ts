/**
 * Mental-arithmetic sprints in the style of trading-firm numeracy tests:
 * many short questions, a hard time limit, and a penalty for wrong answers.
 */
import { Rng } from "./rng";

export type Kind = "add" | "sub" | "mul" | "div" | "dec" | "pct" | "frac";

export interface Problem {
  kind: Kind;
  text: string;
  answer: number;
  /** Accept answers within this absolute tolerance. */
  tol: number;
}

const KINDS: Kind[] = ["add", "sub", "mul", "mul", "div", "dec", "pct", "frac"];

const FRACTIONS: [number, number][] = [
  [1, 8], [3, 8], [5, 8], [7, 8], [1, 6], [5, 6], [1, 7], [2, 7], [3, 7], [1, 9], [2, 9], [4, 9],
  [1, 11], [3, 11], [1, 12], [5, 12], [7, 12], [1, 16], [3, 16], [5, 16], [2, 3], [3, 4], [4, 5], [7, 20],
];

export function makeProblem(rng: Rng, kind: Kind = rng.pick(KINDS)): Problem {
  switch (kind) {
    case "add": {
      const a = rng.int(100, 999), b = rng.int(100, 999);
      return { kind, text: `${a} + ${b}`, answer: a + b, tol: 0 };
    }
    case "sub": {
      const a = rng.int(200, 1999), b = rng.int(100, a - 1);
      return { kind, text: `${a} − ${b}`, answer: a - b, tol: 0 };
    }
    case "mul": {
      const a = rng.int(12, 99), b = rng.bernoulli(0.5) ? rng.int(3, 9) : rng.int(11, 29);
      return { kind, text: `${a} × ${b}`, answer: a * b, tol: 0 };
    }
    case "div": {
      const b = rng.int(3, 19), q = rng.int(12, 99);
      return { kind, text: `${b * q} ÷ ${b}`, answer: q, tol: 0 };
    }
    case "dec": {
      const a = rng.int(11, 99) / 10, b = rng.int(2, 9) / (rng.bernoulli(0.5) ? 10 : 1);
      return { kind, text: `${a} × ${b}`, answer: round(a * b, 4), tol: 1e-6 };
    }
    case "pct": {
      const p = rng.pick([5, 12.5, 15, 20, 25, 35, 40, 60, 75, 120, 150]);
      const x = rng.int(4, 96) * 10;
      return { kind, text: `${p}% of ${x}`, answer: round((p / 100) * x, 4), tol: 1e-6 };
    }
    case "frac": {
      const [n, d] = rng.pick(FRACTIONS);
      return { kind, text: `${n}/${d} as a decimal (3 d.p.)`, answer: round(n / d, 3), tol: 0.0011 };
    }
  }
}

export function round(x: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round(x * f) / f;
}

export function check(p: Problem, input: string): boolean {
  const s = input.trim().replace(/,/g, "");
  if (s === "") return false;
  const v = Number(s);
  return Number.isFinite(v) && Math.abs(v - p.answer) <= p.tol + 1e-9;
}

export function makeSet(seed: number, n: number): Problem[] {
  const rng = new Rng(seed);
  return Array.from({ length: n }, () => makeProblem(rng));
}

export const SPRINT_SECONDS = 120;
