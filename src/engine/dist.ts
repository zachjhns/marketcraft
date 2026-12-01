/**
 * Discrete distributions on consecutive integers: probs[i] = P(X = min + i).
 */
export interface Dist {
  min: number;
  probs: number[];
}

export function point(x: number): Dist {
  return { min: x, probs: [1] };
}

export function uniformDie(faces: number): Dist {
  return { min: 1, probs: Array(faces).fill(1 / faces) };
}

/** Distribution of X + Y for independent X, Y. */
export function convolve(x: Dist, y: Dist): Dist {
  const probs = Array(x.probs.length + y.probs.length - 1).fill(0);
  x.probs.forEach((px, i) => y.probs.forEach((py, j) => (probs[i + j] += px * py)));
  return { min: x.min + y.min, probs };
}

/** Sum of n independent fair dice with the given number of faces (n = 0 gives the point 0). */
export function diceSum(n: number, faces: number): Dist {
  let d = point(0);
  for (let i = 0; i < n; i++) d = convolve(d, uniformDie(faces));
  return d;
}

export function shift(d: Dist, by: number): Dist {
  return { min: d.min + by, probs: d.probs.slice() };
}

export function values(d: Dist): number[] {
  return d.probs.map((_, i) => d.min + i);
}

export function mean(d: Dist): number {
  return d.probs.reduce((s, p, i) => s + p * (d.min + i), 0);
}

export function variance(d: Dist): number {
  const m = mean(d);
  return d.probs.reduce((s, p, i) => s + p * (d.min + i - m) ** 2, 0);
}

export function normalize(probs: number[]): number[] {
  const z = probs.reduce((a, b) => a + b, 0);
  if (!(z > 0)) throw new Error("Cannot normalize a distribution with zero mass");
  return probs.map((p) => p / z);
}

/** Smallest x with P(X <= x) >= q. */
export function quantile(d: Dist, q: number): number {
  let c = 0;
  for (let i = 0; i < d.probs.length; i++) {
    c += d.probs[i];
    if (c >= q - 1e-12) return d.min + i;
  }
  return d.min + d.probs.length - 1;
}
