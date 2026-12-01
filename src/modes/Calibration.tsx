import { useMemo, useState } from "react";
import { ESTIMATES } from "../data/estimates";
import { IntervalResult, drawQuestions, scoreInterval, summarise } from "../engine/calibration";
import { randomSeed } from "../engine/rng";
import { Stat, fmt } from "../ui/common";
import { saveSession } from "../ui/storage";

const N = 10;

/** Accepts plain numbers, 1,234, 3.2e5, and k / m / bn suffixes. */
export function parseNumber(s: string): number {
  const t = s.trim().toLowerCase().replace(/,/g, "").replace(/\s+/g, "");
  const m = t.match(/^(-?[\d.]+(?:e[+-]?\d+)?)(k|m|bn|b|tn|t)?$/);
  if (!m) return NaN;
  const mult = { k: 1e3, m: 1e6, b: 1e9, bn: 1e9, t: 1e12, tn: 1e12 }[m[2] as "k"] ?? 1;
  return Number(m[1]) * mult;
}

function show(x: number, unit = ""): string {
  if (unit === "year") return String(x);
  if (Math.abs(x) >= 1e6 || (Math.abs(x) < 0.01 && x !== 0)) return x.toExponential(2);
  return x.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export default function Calibration() {
  const [seed, setSeed] = useState(randomSeed);
  const qs = useMemo(() => drawQuestions(ESTIMATES, N, seed), [seed]);
  const [inputs, setInputs] = useState<Record<string, { lo: string; hi: string }>>({});
  const [results, setResults] = useState<IntervalResult[] | null>(null);

  const parsed = qs.map((q) => {
    const v = inputs[q.id] ?? { lo: "", hi: "" };
    return { q, lo: parseNumber(v.lo), hi: parseNumber(v.hi) };
  });
  const ready = parsed.every((p) => Number.isFinite(p.lo) && Number.isFinite(p.hi) && p.lo <= p.hi);

  function submit() {
    const rs = parsed.map(scoreInterval);
    setResults(rs);
    const s = summarise(rs);
    saveSession({ mode: "calibration", level: "90%", seed, score: s.hitRate, detail: { hits: s.hits, n: s.n, meanScore: s.meanScore } });
  }

  function restart() {
    setSeed(randomSeed());
    setInputs({});
    setResults(null);
  }

  const summary = results ? summarise(results) : null;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <div className="tag">Train · Estimation</div>
        <h1>Give <em>90% confidence</em> intervals</h1>
        <p className="lede">
          For each quantity, give a range you are 90% sure contains the true value. Interviewers ask for these constantly ("give me a
          market on the population of…"), and what they test is whether your 90% really means 90%. Most people's intervals are far too
          narrow. You can type 1.2m, 3bn or 4e5.
        </p>
      </div>

      <div className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Quantity</th>
                <th style={{ width: 150 }}>Low</th>
                <th style={{ width: 150 }}>High</th>
                {results && <th className="num">Answer</th>}
                {results && <th className="num">Score</th>}
              </tr>
            </thead>
            <tbody>
              {qs.map((q, i) => {
                const r = results?.[i];
                const v = inputs[q.id] ?? { lo: "", hi: "" };
                const set = (k: "lo" | "hi", s: string) => setInputs((prev) => ({ ...prev, [q.id]: { ...v, [k]: s } }));
                return (
                  <tr key={q.id}>
                    <td>
                      {q.q}
                      {q.unit && <span className="faint"> ({q.unit})</span>}
                    </td>
                    <td><input type="text" inputMode="decimal" value={v.lo} disabled={!!results} onChange={(e) => set("lo", e.target.value)} aria-label={`${q.q}, low`} /></td>
                    <td><input type="text" inputMode="decimal" value={v.hi} disabled={!!results} onChange={(e) => set("hi", e.target.value)} aria-label={`${q.q}, high`} /></td>
                    {r && <td className={`num ${r.hit ? "pos" : "neg"}`}>{show(q.answer, q.unit)}</td>}
                    {r && <td className="num">{r.score.toFixed(2)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="row spread" style={{ marginTop: 14 }}>
          <span className="small faint">{results ? "Score is the interval (Winkler) score: width plus 20× any miss. Lower is better." : "Fill every row with low ≤ high."}</span>
          {results ? <button className="btn primary" onClick={restart}>New set</button> : <button className="btn primary" disabled={!ready} onClick={submit}>Reveal answers</button>}
        </div>
      </div>

      {summary && (
        <div className="panel stack">
          <div className="grid g3 keep">
            <Stat label="Inside your interval" value={`${summary.hits} / ${summary.n}`} tone={summary.hitRate >= 0.8 ? "pos" : "neg"} />
            <Stat label="Mean interval score" value={summary.meanScore.toFixed(2)} />
            <Stat label="P-value vs 90%" value={summary.pValue.toFixed(2)} />
          </div>
          <div className={`callout small ${summary.pValue < 0.1 ? "warn" : ""}`}>
            <b>{summary.verdict}.</b> A calibrated forecaster hits 9 of 10 on average, and 7 or fewer only about 7% of the time. Play several
            sets: calibration is a long-run property, and the Progress page pools every set you've played. Hit rate so far this set: {fmt.pct(summary.hitRate)}.
          </div>
        </div>
      )}
    </div>
  );
}
