import { useMemo, useRef, useState } from "react";
import { MM_LEVELS, MMLevel, MarketMakingGame, Quote, Settlement, TurnRecord } from "../engine/mm";
import { randomSeed } from "../engine/rng";
import { DistChart } from "../ui/charts";
import { Burst, Die, Seg, Stat, fmt } from "../ui/common";
import { saveSession } from "../ui/storage";

type Coach = "live" | "exam";

export default function MarketMaking() {
  const [level, setLevel] = useState<MMLevel>("warmup");
  const [coach, setCoach] = useState<Coach>("live");
  const [seed, setSeed] = useState(randomSeed);
  const game = useMemo(() => new MarketMakingGame(MM_LEVELS[level].config, seed), [level, seed]);
  const [, setTick] = useState(0);
  const [bid, setBid] = useState("");
  const [ask, setAsk] = useState("");
  const [error, setError] = useState("");
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const askRef = useRef<HTMLInputElement>(null);
  const bidRef = useRef<HTMLInputElement>(null);
  const cfg = game.cfg;
  const last: TurnRecord | undefined = game.history[game.history.length - 1];

  function restart(nextSeed = randomSeed(), nextLevel = level) {
    setLevel(nextLevel);
    setSeed(nextSeed);
    setBid("");
    setAsk("");
    setError("");
    setSettlement(null);
  }

  function submit() {
    const allow = game.allowed();
    const b = bid.trim() === "" || !allow.bid ? null : Number(bid);
    const a = ask.trim() === "" || !allow.ask ? null : Number(ask);
    if ((b !== null && !Number.isFinite(b)) || (a !== null && !Number.isFinite(a))) return setError("Quotes must be numbers.");
    if (b === null && a === null) return setError("Post at least one side.");
    if (b !== null && a !== null && b >= a) return setError("Your bid must be below your ask.");
    setError("");
    game.submit({ bid: b, ask: a } as Quote);
    if (game.finished) {
      const s = game.settle();
      setSettlement(s);
      saveSession({
        mode: "mm",
        level,
        seed,
        score: s.edgeCaptured,
        detail: { pnl: s.pnl, value: s.value, trades: s.trades, pnlVsInformed: s.pnlVsInformed, pnlVsNoise: s.pnlVsNoise },
      });
    }
    setTick((t) => t + 1);
    bidRef.current?.focus();
  }

  const fair = game.finished ? null : game.fair();
  const allow = game.allowed();

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <div className="tag">Train · Market making</div>
        <h1>Make a market on <em>four dice</em></h1>
        <p className="lede">
          The contract settles at the sum of four 10-sided dice. One die is revealed each turn. Post a bid and an ask; counterparties
          arrive and trade one lot. Some of them already know the answer. Your job: earn the spread from the uninformed without
          being picked off by the informed, and read what the fills are telling you.
        </p>
      </div>

      <div className="row spread">
        <Seg<MMLevel>
          value={level}
          onChange={(l) => restart(randomSeed(), l)}
          options={(Object.keys(MM_LEVELS) as MMLevel[]).map((k) => ({ value: k, label: MM_LEVELS[k].label }))}
        />
        <div className="row">
          <Seg<Coach> value={coach} onChange={setCoach} options={[{ value: "live", label: "Coach after each turn" }, { value: "exam", label: "Exam mode" }]} />
          <button className="btn ghost" onClick={() => restart()}>New game</button>
        </div>
      </div>
      <div className="small muted" style={{ marginTop: -8 }}>
        {MM_LEVELS[level].blurb} {cfg.arrivalsPerTurn} arrivals per turn, position limit ±{cfg.positionLimit}. <span className="faint mono">seed {seed}</span>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="stack">
          <div className="panel stack">
            <div className="row spread">
              <h3 style={{ margin: 0 }}>Dice</h3>
              <span className="small muted mono">turn {Math.min(game.turn + 1, cfg.dice)} / {cfg.dice}</span>
            </div>
            <div className="row">
              {game.dice.map((d, i) => (
                <Die key={`${seed}-${i}`} value={d} shown={i < game.turn || game.finished} faces={cfg.faces} />
              ))}
            </div>
            <div className="grid g3 keep">
              <Stat label="Position" value={`${game.position > 0 ? "+" : ""}${game.position}`} />
              <Stat label="Cash" value={fmt.signed(game.cash, 1)} />
              <Stat
                label={game.finished ? "Final P&L" : coach === "live" && fair ? "P&L at fair value" : "Trades"}
                value={
                  game.finished
                    ? fmt.signed(settlement?.pnl ?? 0, 1)
                    : coach === "live" && fair
                      ? fmt.signed(game.cash + game.position * fair.mean, 1)
                      : String(game.history.reduce((s, t) => s + t.arrivals.filter((a) => a.price !== null).length, 0))
                }
                tone={game.finished ? fmt.tone(settlement?.pnl ?? 0) : ""}
              />
            </div>
          </div>

          {!game.finished && (
            <form
              className="panel stack"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <h3 style={{ margin: 0 }}>Your quote</h3>
              <div className="book">
                <label className="field bid">
                  Bid (you buy) {!allow.bid && <span className="neg">· at long limit</span>}
                  <input ref={bidRef} type="number" step={cfg.tick} value={bid} onChange={(e) => setBid(e.target.value)} disabled={!allow.bid} placeholder="e.g. 19.5" autoFocus />
                </label>
                <label className="field ask">
                  Ask (you sell) {!allow.ask && <span className="neg">· at short limit</span>}
                  <input ref={askRef} type="number" step={cfg.tick} value={ask} onChange={(e) => setAsk(e.target.value)} disabled={!allow.ask} placeholder="e.g. 24.5" />
                </label>
              </div>
              {error && <div className="small neg">{error}</div>}
              <div className="row spread">
                <span className="small faint">
                  Prices on a .5 can never equal the settlement. <span className="kbd">Enter</span> to post.
                </span>
                <button className="btn primary" type="submit">Post quote</button>
              </div>
            </form>
          )}

          {settlement && <SettlementPanel s={settlement} onNew={() => restart()} onReplay={() => restart(seed)} />}
        </div>

        <div className="stack">
          {last && <TurnPanel t={last} coach={coach} game={game} />}
          {!last && (
            <div className="panel stack">
              <h3 style={{ margin: 0 }}>How to think about it</h3>
              <p className="small muted" style={{ margin: 0 }}>
                Four d10s: each has mean 5.5 and variance 8.25, so the sum starts at mean 22 and standard deviation about 5.7. A
                tight quote around 22 attracts noise flow, but anyone who knows the total is above your ask will buy. Every fill is
                evidence. When someone lifts your offer, ask yourself how much more likely that was if the dice are high.
              </p>
              <p className="small muted" style={{ margin: 0 }}>
                The lesson <a href="#/learn/market-making">Adverse selection and the dealer's spread</a> derives the optimal quote.
              </p>
            </div>
          )}
        </div>
      </div>
      {game.history.length > 0 && (game.finished || coach === "live") && <HistoryTable game={game} />}
    </div>
  );
}

function TurnPanel({ t, coach, game }: { t: TurnRecord; coach: Coach; game: MarketMakingGame }) {
  const show = coach === "live" || game.finished;
  const post = game.finished ? null : game.posterior();
  const fills = t.arrivals.filter((a) => a.price !== null).length;
  return (
    <div className="panel stack">
      <div className="row spread">
        <h3 style={{ margin: 0 }}>Turn {t.turn + 1}: the tape</h3>
        <span className="small muted mono">
          {t.quote.bid ?? "—"} / {t.quote.ask ?? "—"} · {fills} fill{fills === 1 ? "" : "s"}
        </span>
      </div>
      <div className="tape">
        {t.arrivals.map((a, i) => (
          <div key={`${t.turn}-${i}`} className={`e ${a.action}`}>
            <span className="faint">#{i + 1}</span>
            <span>
              {a.action === "buy" && <span className="neg">lifted your ask at {a.price}</span>}
              {a.action === "sell" && <span className="pos">hit your bid at {a.price}</span>}
              {a.action === "pass" && <span className="muted">passed</span>}
              {game.finished && <span className="faint"> · {a.informed ? "informed" : "noise"}</span>}
            </span>
            {show && <span className="faint">fair {a.fairAfter.toFixed(1)}</span>}
          </div>
        ))}
      </div>
      {show && (
        <>
          <div className="callout small">
            Benchmark quote was{" "}
            <b className="mono">
              {t.optimal.bid ?? "—"} / {t.optimal.ask ?? "—"}
            </b>{" "}
            around a fair value of <span className="mono">{t.fairBefore.toFixed(2)}</span> (σ {t.sdBefore.toFixed(1)}). Expected
            profit per arrival: yours <b className={`mono ${fmt.tone(t.edgeUser)}`}>{fmt.signed(t.edgeUser)}</b>, benchmark{" "}
            <b className="mono">{fmt.signed(t.edgeOptimal)}</b>.
            {t.quote.bid !== null && t.quote.ask !== null && (
              <> Your mid was {fmt.signed((t.quote.bid + t.quote.ask) / 2 - t.fairBefore, 1)} from fair.</>
            )}
          </div>
          {post && (
            <div>
              <div className="small muted">What you should believe now: the posterior over the settlement, given the dice and the flow.</div>
              <DistChart
                dist={post}
                markers={[
                  { x: game.fair().mean, label: `fair ${game.fair().mean.toFixed(1)}`, color: "var(--info)" },
                ]}
              />
            </div>
          )}
        </>
      )}
      {!show && <div className="small faint">Exam mode: the coach stays quiet until settlement.</div>}
    </div>
  );
}

function HistoryTable({ game }: { game: MarketMakingGame }) {
  return (
    <div className="panel">
      <h3>Turn by turn</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Turn</th>
              <th className="num">Fair</th>
              <th className="num">Your quote</th>
              <th className="num">Benchmark</th>
              <th className="num">Edge / arrival</th>
              <th className="num">Pos</th>
            </tr>
          </thead>
          <tbody>
            {game.history.map((t) => (
              <tr key={t.turn}>
                <td>{t.turn + 1}</td>
                <td className="num">{t.fairBefore.toFixed(1)}</td>
                <td className="num">{t.quote.bid ?? "—"} / {t.quote.ask ?? "—"}</td>
                <td className="num faint">{t.optimal.bid ?? "—"} / {t.optimal.ask ?? "—"}</td>
                <td className={`num ${fmt.tone(t.edgeUser)}`}>{fmt.signed(t.edgeUser)} <span className="faint">/ {fmt.signed(t.edgeOptimal)}</span></td>
                <td className="num">{t.positionAfter}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SettlementPanel({ s, onNew, onReplay }: { s: Settlement; onNew: () => void; onReplay: () => void }) {
  const verdict =
    s.edgeCaptured >= 0.9 ? "Desk-ready quoting." : s.edgeCaptured >= 0.6 ? "Solid. The gap is in the table: compare your widths and centres with the benchmark." : s.edgeCaptured >= 0 ? "Positive edge, but a lot left on the table." : "Your quotes lost money in expectation: too tight against informed flow, or centred off fair value.";
  return (
    <div className="panel stack">
      {s.edgeCaptured >= 0.8 && <Burst />}
      <div className="row spread">
        <h2 style={{ margin: 0 }}>Settled at <span className="grad">{s.value}</span></h2>
        <div className="row">
          <button className="btn ghost" onClick={onReplay}>Replay these dice</button>
          <button className="btn primary" onClick={onNew}>New game</button>
        </div>
      </div>
      <div className="grid g4 keep">
        <Stat label="P&L" value={fmt.signed(s.pnl, 1)} tone={fmt.tone(s.pnl)} />
        <Stat label="vs noise traders" value={fmt.signed(s.pnlVsNoise, 1)} tone={fmt.tone(s.pnlVsNoise)} />
        <Stat label="vs informed" value={fmt.signed(s.pnlVsInformed, 1)} tone={fmt.tone(s.pnlVsInformed)} />
        <Stat label="Edge captured" value={fmt.pct(s.edgeCaptured)} tone={fmt.tone(s.edgeCaptured)} />
      </div>
      <div className="callout small">
        <b>{verdict}</b> Realised P&L is noisy. Edge captured is not: it is the expected profit of your quotes divided by the
        benchmark's ({fmt.signed(s.expectedUser, 1)} vs {fmt.signed(s.expectedOptimal, 1)}), so it measures decisions, not luck.
      </div>
    </div>
  );
}
