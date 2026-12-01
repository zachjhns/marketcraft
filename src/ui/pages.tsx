import { ReactNode, useEffect, useState } from "react";
import LiveBook from "./LiveBook";
import { LESSONS } from "../lessons";
import { LineChart } from "./charts";
import { Stat } from "./common";
import { METRICS, Mode, SessionRecord, clearSessions, exportSessions, loadSessions } from "./storage";

const MODES: { mode: Mode; href: string; title: string; tag: string; desc: string }[] = [
  { mode: "mm", href: "#/train/market-making", tag: "Market making", title: "Quote against informed flow", desc: "Make markets on a dice sum while some counterparties know the answer. Graded against the Bayes-optimal dealer." },
  { mode: "kelly", href: "#/train/sizing", tag: "Sizing", title: "Bet a biased coin", desc: "Choose how much of your bankroll to stake on each flip, with the edge known or hidden. Graded against Kelly." },
  { mode: "calibration", href: "#/train/estimation", tag: "Estimation", title: "Give 90% intervals", desc: "Fermi questions with a proper scoring rule. Find out whether your 90% really means 90%." },
  { mode: "arithmetic", href: "#/train/arithmetic", tag: "Mental maths", title: "Two-minute sprint", desc: "Timed arithmetic with a penalty for wrong answers, like the numeracy tests trading firms use." },
];

function best(sessions: SessionRecord[], mode: Mode): string {
  const xs = sessions.filter((s) => s.mode === mode).map((s) => s.score);
  return xs.length ? METRICS[mode].format(Math.max(...xs)) : "—";
}

/** Fade sections in as they scroll into view. */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) return els.forEach((e) => e.classList.add("in"));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), io.unobserve(e.target))),
      { threshold: 0.12 },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
}

const ART: Record<string, ReactNode> = {
  mm: (
    <svg className="art" width="360" height="240" viewBox="0 0 360 240" aria-hidden>
      <defs>
        <linearGradient id="artA" x1="0" x2="1"><stop offset="0" stopColor="#a78bfa" stopOpacity=".0" /><stop offset="1" stopColor="#22d3ee" stopOpacity=".9" /></linearGradient>
      </defs>
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i}>
          <rect x={210 - i * 8} y={30 + i * 20} width={120 + i * 8} height="10" rx="5" fill={i < 4 ? "#fb7185" : i === 4 ? "transparent" : "#34d399"} opacity={0.12 + Math.abs(4 - i) * 0.07} />
        </g>
      ))}
      <path d="M20 200 C 90 190, 120 120, 180 125 S 280 60, 345 40" stroke="url(#artA)" strokeWidth="2.5" fill="none" />
    </svg>
  ),
  kelly: (
    <svg className="art" width="200" height="140" viewBox="0 0 200 140" aria-hidden>
      <path d="M20 120 Q 70 20 100 30 T 190 110" stroke="#a78bfa" strokeOpacity=".55" strokeWidth="2" fill="none" />
      <circle cx="100" cy="30" r="5" fill="#22d3ee" />
      <line x1="100" x2="100" y1="30" y2="125" stroke="#22d3ee" strokeOpacity=".35" strokeDasharray="3 4" />
    </svg>
  ),
  calibration: (
    <svg className="art" width="200" height="140" viewBox="0 0 200 140" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={40 + i * 6} x2={150 - i * 9} y1={28 + i * 20} y2={28 + i * 20} stroke="#7dd3fc" strokeOpacity=".45" strokeWidth="6" strokeLinecap="round" />
          <circle cx={i === 3 ? 170 : 70 + i * 12} cy={28 + i * 20} r="4" fill={i === 3 ? "#fb7185" : "#34d399"} />
        </g>
      ))}
    </svg>
  ),
  arithmetic: (
    <svg className="art" width="220" height="140" viewBox="0 0 220 140" aria-hidden>
      <text x="40" y="70" fontFamily="JetBrains Mono, monospace" fontSize="44" fill="#a78bfa" fillOpacity=".22">×÷</text>
      <text x="96" y="118" fontFamily="JetBrains Mono, monospace" fontSize="40" fill="#22d3ee" fillOpacity=".2">7/8</text>
    </svg>
  ),
};

export function Home() {
  const sessions = loadSessions();
  useReveal();
  return (
    <div>
      <section className="hero">
        <div>
          <div className="tag">Open source · free · runs in your browser</div>
          <h1>
            Sharpen the instincts <em>trading desks</em> hire for.
          </h1>
          <p className="lede">
            Make markets against traders who know more than you, size bets you only half understand, put honest error bars on
            anything, and do the arithmetic fast. Every decision is graded against the mathematically optimal one, so you see where your
            thinking breaks, not just whether you got lucky.
          </p>
          <div className="row">
            <a className="btn primary" href="#/train/market-making">Start market making <span className="arrow">→</span></a>
            <a className="btn" href="#/learn">Read the theory</a>
          </div>
          <div className="hero-pills">
            {["Glosten–Milgrom", "Exact Bayesian updating", "Kelly criterion", "Proper scoring rules", "Timed numeracy"].map((t) => (
              <span key={t} className="pill">{t}</span>
            ))}
          </div>
        </div>
        <LiveBook />
      </section>

      <div className="panel strip reveal" style={{ padding: 0 }}>
        <div>
          <div className="n">Exact</div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Bayesian posterior over the settlement, recomputed after every trade and every pass.</p>
        </div>
        <div>
          <div className="n">0 luck</div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Scores grade the expected value of your decisions, not the dice or the coin.</p>
        </div>
        <div>
          <div className="n">4 skills</div>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Quoting, sizing, estimation and mental maths: what trading interviews actually probe.</p>
        </div>
      </div>

      <div className="section-head reveal">
        <div>
          <div className="tag">Train</div>
          <h2>Pick a <span className="grad">skill</span></h2>
        </div>
        <a className="btn ghost" href="#/progress">Your progress <span className="arrow">→</span></a>
      </div>

      <div className="bento reveal">
        {MODES.map((m) => (
          <a key={m.mode} className={`card ${m.mode === "mm" ? "feature" : ""}`} href={m.href}>
            {ART[m.mode]}
            <span className="tag">{m.tag}</span>
            <span className="t">{m.title}</span>
            <span className="d">{m.desc}</span>
            <span className="go">
              <span className="mono faint">best {METRICS[m.mode].label.toLowerCase()} · {best(sessions, m.mode)}</span>
              <span className="arrow">→</span>
            </span>
          </a>
        ))}
        <a className="card" href="#/learn">
          <span className="tag">Learn</span>
          <span className="t">The maths behind each game</span>
          <span className="d">Four short lessons that derive every benchmark: adverse selection, Kelly, calibration and mental-maths technique.</span>
          <span className="go">Read the lessons <span className="arrow">→</span></span>
        </a>
      </div>

      <div className="section-head reveal">
        <div>
          <div className="tag">Method</div>
          <h2>Grade the <span className="grad">decision</span>, not the dice</h2>
        </div>
      </div>
      <div className="grid g2 reveal">
        <div className="panel">
          <p className="muted" style={{ marginTop: 0 }}>
            A good quote can lose money and a reckless bet can win. If you judge yourself on outcomes, you learn the wrong lessons. Every game
            here also computes the <i>expected</i> value of each decision exactly, from the game's known probabilities, and compares it with the
            best decision available.
          </p>
          <p className="muted" style={{ marginBottom: 0 }}>Those scores move only when your thinking improves.</p>
        </div>
        <div className="panel stack">
          {[
            ["Market making", "Edge captured", "Expected profit of your quotes ÷ the Bayes-optimal dealer's"],
            ["Sizing", "Growth efficiency", "Expected log-growth of your bets ÷ Kelly's"],
            ["Estimation", "Interval score", "A proper scoring rule: honesty is the optimal strategy"],
          ].map(([a, b, c]) => (
            <div key={a} className="row spread" style={{ alignItems: "baseline", borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
              <span><span className="faint small">{a}</span><br />{b}</span>
              <span className="small muted" style={{ maxWidth: 300, textAlign: "right" }}>{c}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LearnIndex() {
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <div className="tag">Learn</div>
        <h1>The maths behind <em>each game</em></h1>
        <p className="lede">Short, rigorous lessons. Each one derives the benchmark its game grades you against, then sends you to play it.</p>
      </div>
      <div className="cards">
        {LESSONS.map((l) => (
          <a key={l.id} className="card" href={`#/learn/${l.id}`}>
            <span className="tag">Lesson {LESSONS.indexOf(l) + 1}</span>
            <span className="t">{l.title}</span>
            <span className="d">{l.summary}</span>
            <span className="go">Read <span className="arrow">→</span></span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function LessonPage({ id }: { id: string }) {
  const l = LESSONS.find((x) => x.id === id);
  if (!l) return <NotFound />;
  const Body = l.body;
  const i = LESSONS.indexOf(l);
  const next = LESSONS[i + 1];
  return (
    <article className="lesson stack" style={{ gap: 4 }}>
      <a href="#/learn" className="small muted">← All lessons</a>
      <h1 style={{ marginTop: 8 }}>{l.title}</h1>
      <p className="lede">{l.summary}</p>
      <Body />
      <div className="row" style={{ marginTop: 28 }}>
        <a className="btn primary" href={l.play.href} style={{ textDecoration: "none" }}>{l.play.label}</a>
        {next && <a className="btn ghost" href={`#/learn/${next.id}`} style={{ textDecoration: "none" }}>Next: {next.title}</a>}
      </div>
    </article>
  );
}

export function Progress() {
  const [sessions, setSessions] = useState(loadSessions);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <div className="tag">Progress</div>
        <h1>Your <em>record</em></h1>
        <p className="lede">Every session you finish, with its skill score. Stored only in this browser.</p>
      </div>
      {sessions.length === 0 && <div className="panel muted">No sessions yet. Finish a game and it will appear here.</div>}
      <div className="grid g2">
        {MODES.map((m) => {
          const xs = sessions.filter((s) => s.mode === m.mode);
          if (!xs.length) return null;
          const scores = xs.map((s) => s.score);
          const recent = scores.slice(-10);
          const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
          let extra: string | null = null;
          if (m.mode === "calibration") {
            const hits = xs.reduce((s, r) => s + Number(r.detail.hits ?? 0), 0);
            const n = xs.reduce((s, r) => s + Number(r.detail.n ?? 0), 0);
            extra = `${hits}/${n} hits pooled (${n ? Math.round((hits / n) * 100) : 0}%)`;
          }
          return (
            <div key={m.mode} className="panel stack">
              <div className="row spread">
                <h3 style={{ margin: 0 }}>{m.tag}</h3>
                <span className="small faint">{xs.length} sessions</span>
              </div>
              <div className="grid g3 keep">
                <Stat label={`Last 10, ${METRICS[m.mode].label.toLowerCase()}`} value={METRICS[m.mode].format(avg)} />
                <Stat label="Best" value={METRICS[m.mode].format(Math.max(...scores))} />
                <Stat label="Latest" value={METRICS[m.mode].format(scores[scores.length - 1])} />
              </div>
              {extra && <div className="small muted">{extra}</div>}
              {scores.length > 1 && <LineChart height={140} series={[{ name: METRICS[m.mode].label, values: scores, color: "var(--accent)" }]} yLabel={(v) => METRICS[m.mode].format(v)} />}
            </div>
          );
        })}
      </div>
      {sessions.length > 0 && (
        <div className="row">
          <button
            className="btn ghost"
            onClick={() => {
              const blob = new Blob([exportSessions()], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "marketcraft-sessions.json";
              a.click();
            }}
          >
            Export as JSON
          </button>
          {!confirm ? (
            <button className="btn ghost" onClick={() => setConfirm(true)}>Clear history</button>
          ) : (
            <button className="btn" style={{ borderColor: "var(--ask)" }} onClick={() => { clearSessions(); setSessions([]); setConfirm(false); }}>
              Really delete all {sessions.length} sessions?
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function NotFound() {
  return (
    <div className="panel">
      Page not found. <a href="#/">Go home</a>.
    </div>
  );
}
