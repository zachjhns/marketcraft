import { useEffect, useMemo, useRef, useState } from "react";
import { Kind, Problem, SPRINT_SECONDS, check, makeSet } from "../engine/arithmetic";
import { randomSeed } from "../engine/rng";
import { Stat } from "../ui/common";
import { saveSession } from "../ui/storage";

type Phase = "ready" | "running" | "done";
interface Answer { p: Problem; input: string; ok: boolean; ms: number }

const KIND_LABEL: Record<Kind, string> = {
  add: "Addition", sub: "Subtraction", mul: "Multiplication", div: "Division", dec: "Decimals", pct: "Percentages", frac: "Fractions",
};

export default function Arithmetic() {
  const [seed, setSeed] = useState(randomSeed);
  const problems = useMemo(() => makeSet(seed, 200), [seed]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [i, setI] = useState(0);
  const [input, setInput] = useState("");
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [left, setLeft] = useState(SPRINT_SECONDS);
  const startRef = useRef(0);
  const qStartRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => {
      const l = SPRINT_SECONDS - (Date.now() - startRef.current) / 1000;
      setLeft(Math.max(0, l));
      if (l <= 0) setPhase("done");
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  const correct = answers.filter((a) => a.ok).length;
  const wrong = answers.length - correct;
  const net = correct - wrong;
  const last = answers[answers.length - 1];

  useEffect(() => {
    if (phase === "done") saveSession({ mode: "arithmetic", level: "sprint", seed, score: net, detail: { correct, wrong } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function start() {
    setSeed(randomSeed());
    setAnswers([]);
    setI(0);
    setInput("");
    setLeft(SPRINT_SECONDS);
    startRef.current = qStartRef.current = Date.now();
    setPhase("running");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function submit() {
    if (input.trim() === "") return;
    const p = problems[i];
    const now = Date.now();
    setAnswers((a) => [...a, { p, input, ok: check(p, input), ms: now - qStartRef.current }]);
    qStartRef.current = now;
    setI(i + 1);
    setInput("");
  }

  const byKind = useMemo(() => {
    const m = new Map<Kind, { n: number; ok: number; ms: number }>();
    for (const a of answers) {
      const e = m.get(a.p.kind) ?? { n: 0, ok: 0, ms: 0 };
      e.n++; e.ok += a.ok ? 1 : 0; e.ms += a.ms;
      m.set(a.p.kind, e);
    }
    return [...m.entries()].sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
  }, [answers]);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <div className="tag">Train · Mental maths</div>
        <h1>Two-minute <em>arithmetic</em> sprint</h1>
        <p className="lede">
          Trading numeracy tests give you many questions, little time, and a penalty for wrong answers. Score is correct minus wrong,
          so guessing costs you. Accuracy first, then speed.
        </p>
      </div>

      {phase === "ready" && (
        <div className="panel stack" style={{ alignItems: "center", padding: 40 }}>
          <p className="muted" style={{ margin: 0 }}>{SPRINT_SECONDS} seconds · addition, multiplication, division, decimals, percentages, fractions</p>
          <button className="btn primary" onClick={start} style={{ padding: "10px 28px" }}>Start sprint</button>
        </div>
      )}

      {phase === "running" && (
        <div className="panel stack">
          <div className="timer"><div style={{ width: `${(left / SPRINT_SECONDS) * 100}%` }} /></div>
          <div className="row spread small muted mono">
            <span>{Math.ceil(left)}s</span>
            <span><span className="pos">{correct} ✓</span> · <span className="neg">{wrong} ✗</span></span>
          </div>
          <div key={i} className={`big-q ${last ? (last.ok ? "flash-ok" : "flash-bad") : ""}`}>{problems[i].text}</div>
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ maxWidth: 320, margin: "0 auto", width: "100%" }}>
            <input ref={inputRef} type="text" inputMode="decimal" autoComplete="off" value={input} onChange={(e) => setInput(e.target.value)} style={{ fontSize: 24, textAlign: "center" }} aria-label="Answer" />
          </form>
          <div className="small faint" style={{ textAlign: "center" }}><span className="kbd">Enter</span> to submit</div>
        </div>
      )}

      {phase === "done" && (
        <>
          <div className="panel stack">
            <div className="row spread">
              <h2 style={{ margin: 0 }}>Net score {net}</h2>
              <button className="btn primary" onClick={start}>Go again</button>
            </div>
            <div className="grid g4 keep">
              <Stat label="Correct" value={String(correct)} tone="pos" />
              <Stat label="Wrong" value={String(wrong)} tone={wrong ? "neg" : ""} />
              <Stat label="Accuracy" value={answers.length ? `${Math.round((correct / answers.length) * 100)}%` : "—"} />
              <Stat label="Seconds per answer" value={answers.length ? (SPRINT_SECONDS / answers.length).toFixed(1) : "—"} />
            </div>
          </div>
          <div className="grid g2" style={{ alignItems: "start" }}>
            <div className="panel">
              <h3>By kind, weakest first</h3>
              <table>
                <thead><tr><th>Kind</th><th className="num">Accuracy</th><th className="num">Avg s</th></tr></thead>
                <tbody>
                  {byKind.map(([k, e]) => (
                    <tr key={k}><td>{KIND_LABEL[k]}</td><td className="num">{e.ok}/{e.n}</td><td className="num">{(e.ms / e.n / 1000).toFixed(1)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="panel">
              <h3>Mistakes</h3>
              {answers.filter((a) => !a.ok).length === 0 ? (
                <p className="small muted">None. Push for speed next time.</p>
              ) : (
                <table>
                  <tbody>
                    {answers.filter((a) => !a.ok).map((a, k) => (
                      <tr key={k}><td className="mono">{a.p.text}</td><td className="num neg">{a.input}</td><td className="num pos">{a.p.answer}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
