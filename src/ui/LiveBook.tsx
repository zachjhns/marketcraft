/**
 * Hero visual: the Bayes-optimal benchmark dealer playing real games of the market-making
 * engine, animated one arrival at a time. Nothing here is mocked: quotes, fills and the
 * posterior are exactly what the game would show.
 */
import { useEffect, useRef, useState } from "react";
import { Arrival, MM_LEVELS, MarketMakingGame, Quote, policies } from "../engine/mm";
import { Dist } from "../engine/dist";
import { randomSeed } from "../engine/rng";

interface Frame {
  dist: Dist;
  quote: Quote;
  fair: number;
  revealed: number;
  dice: number[];
  events: (Arrival & { id: number })[];
  position: number;
  cash: number;
  settled: number | null;
  game: number;
}

const policy = policies.bayesOptimal();
const STEP_MS = 1150;

export default function LiveBook() {
  const ref = useRef<{ game: MarketMakingGame; queue: Arrival[]; pending: Frame | null; n: number; id: number } | null>(null);
  const [frame, setFrame] = useState<Frame | null>(null);

  useEffect(() => {
    const cfg = MM_LEVELS.desk.config;
    const fresh = (n: number) => ({ game: new MarketMakingGame(cfg, randomSeed()), queue: [] as Arrival[], pending: null, n, id: 0 });
    ref.current = fresh(1);
    const snapshot = (s = ref.current!, events: Frame["events"] = []): Frame => ({
      dist: s.game.posterior(),
      quote: s.game.finished ? { bid: null, ask: null } : s.game.benchmark(),
      fair: s.game.fair().mean,
      revealed: s.game.turn,
      dice: s.game.dice,
      events,
      position: s.game.position,
      cash: s.game.cash,
      settled: null,
      game: s.n,
    });
    let current = snapshot();
    setFrame(current);

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let pause = 0;
    const step = () => {
      const s = ref.current!;
      if (pause > 0) return void pause--;
      const next = ((prev: Frame): Frame => {
        if (s.queue.length === 0) {
          if (s.game.finished) {
            if (prev.settled === null) {
              pause = 2;
              return { ...prev, settled: s.game.value, revealed: s.game.cfg.dice, quote: { bid: null, ask: null } };
            }
            ref.current = fresh(s.n + 1);
            return snapshot(ref.current);
          }
          const before = snapshot(s, prev.events);
          const rec = s.game.submit(policy(s.game));
          s.queue = rec.arrivals.slice();
          // Show the quote being posted before the arrivals hit it.
          return { ...before, quote: rec.quote, revealed: rec.turn };
        }
        const a = s.queue.shift()!;
        const done = s.queue.length === 0;
        const events = [{ ...a, id: ++s.id }, ...prev.events].slice(0, 4);
        if (done) return { ...snapshot(s, events), quote: prev.quote, revealed: s.game.turn };
        let position = prev.position, cash = prev.cash;
        if (a.action === "buy") { position--; cash += a.price!; }
        if (a.action === "sell") { position++; cash -= a.price!; }
        return { ...prev, events, fair: a.fairAfter, position, cash };
      })(current);
      current = next;
      setFrame(next);
    };
    const id = window.setInterval(step, reduce ? STEP_MS * 3 : STEP_MS);
    return () => window.clearInterval(id);
  }, []);

  if (!frame) return <div className="panel livebook" style={{ minHeight: 380 }} />;
  const { dist } = frame;
  const n = dist.probs.length;
  const max = Math.max(...dist.probs);
  const pos = (x: number) => `${((x - dist.min + 0.5) / n) * 100}%`;
  const pnl = frame.cash + frame.position * (frame.settled ?? frame.fair);

  return (
    <div className="panel livebook" aria-label="Live demonstration of the benchmark market maker">
      <div className="row spread">
        <span className="row small" style={{ gap: 8 }}>
          <span className="livedot" /> <span className="muted">Benchmark dealer · live · game {frame.game}</span>
        </span>
        <span className="row" style={{ gap: 6 }}>
          {frame.dice.map((d, i) => (
            <span key={`${frame.game}-${i}-${i < frame.revealed}`} className={`die ${i < frame.revealed ? "landed" : "hidden"}`} style={{ width: 34, height: 34, fontSize: 14, borderRadius: 9 }}>
              {i < frame.revealed ? d : "?"}
            </span>
          ))}
        </span>
      </div>

      <div className="scale">
        <div className="bars">
          {dist.probs.map((p, i) => (
            <i key={i} style={{ height: `${max ? (p / max) * 100 : 0}%`, opacity: p > 0 ? 1 : 0.15 }} />
          ))}
        </div>
        {frame.quote.bid !== null && <div className="q bid" style={{ left: pos(frame.quote.bid) }}><span>bid {frame.quote.bid}</span></div>}
        {frame.quote.ask !== null && <div className="q ask" style={{ left: pos(frame.quote.ask) }}><span>ask {frame.quote.ask}</span></div>}
        <div className="q fair" style={{ left: pos(frame.settled ?? frame.fair) }} />
        <div className="axis"><span>{dist.min}</span><span>{Math.round(dist.min + n / 2)}</span><span>{dist.min + n - 1}</span></div>
      </div>

      <div className="events">
        {frame.settled !== null && (
          <div className="ev" style={{ boxShadow: "inset 3px 0 0 #a78bfa" }}>
            <span>settled at {frame.settled}</span>
            <span className={pnl >= 0 ? "pos" : "neg"}>P&amp;L {pnl >= 0 ? "+" : "−"}{Math.abs(pnl).toFixed(1)}</span>
          </div>
        )}
        {frame.events.map((e) => (
          <div key={e.id} className={`ev ${e.action}`}>
            <span>
              {e.action === "buy" && <>buyer lifts <span className="neg">{e.price}</span></>}
              {e.action === "sell" && <>seller hits <span className="pos">{e.price}</span></>}
              {e.action === "pass" && <>trader passes</>}
            </span>
            <span className="faint">fair {e.fairBefore.toFixed(1)} → {e.fairAfter.toFixed(1)}</span>
          </div>
        ))}
      </div>

      <div className="row spread small" style={{ marginTop: 12 }}>
        <span className="muted">position <span className="mono">{frame.position > 0 ? "+" : ""}{frame.position}</span></span>
        <span className="muted">P&amp;L at fair <span className={`mono ${pnl >= 0 ? "pos" : "neg"}`}>{pnl >= 0 ? "+" : "−"}{Math.abs(pnl).toFixed(1)}</span></span>
      </div>
    </div>
  );
}
