import { useMemo, useState } from "react";
import { Coin, KELLY_LEVELS, KellyGame, KellyLevel, botPath, growth, kellyBots } from "../engine/kelly";
import { randomSeed } from "../engine/rng";
import { LineChart } from "../ui/charts";
import { Burst, Seg, Stat, fmt } from "../ui/common";
import { saveSession } from "../ui/storage";

export default function Kelly() {
  const [level, setLevel] = useState<KellyLevel>("known");
  const [seed, setSeed] = useState(randomSeed);
  const game = useMemo(() => new KellyGame(KELLY_LEVELS[level].config, seed), [level, seed]);
  const [, setTick] = useState(0);
  const [side, setSide] = useState<Coin>("H");
  const [pct, setPct] = useState(10);
  const [saved, setSaved] = useState(false);
  const cfg = game.cfg;

  function restart(s = randomSeed(), l = level) {
    setLevel(l);
    setSeed(s);
    setSaved(false);
  }

  function flip() {
    game.place({ side, fraction: pct / 100 });
    if (game.finished && !saved) {
      setSaved(true);
      saveSession({ mode: "kelly", level, seed, score: game.growthEfficiency(), detail: { final: game.wealth, p: game.p, flips: game.t } });
    }
    setTick((t) => t + 1);
  }

  const path = [cfg.start, ...game.history.map((r) => r.wealthAfter)];
  const last = game.history[game.history.length - 1];
  const known = cfg.p !== null;
  const q = side === "H" ? game.p : 1 - game.p;
  const gNow = growth(pct / 100, q);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <div className="tag">Train · Sizing</div>
        <h1>Size your bets on a <em>biased coin</em></h1>
        <p className="lede">
          You have an edge. The question is how much of your bankroll to put behind it, flip after flip. Bet too little and you
          leave growth on the table; bet too much and a run of bad luck wipes you out, even though every single bet is favourable.
        </p>
      </div>

      <div className="row spread">
        <Seg<KellyLevel>
          value={level}
          onChange={(l) => restart(randomSeed(), l)}
          options={(Object.keys(KELLY_LEVELS) as KellyLevel[]).map((k) => ({ value: k, label: KELLY_LEVELS[k].label }))}
        />
        <button className="btn ghost" onClick={() => restart()}>New game</button>
      </div>
      <div className="small muted" style={{ marginTop: -8 }}>{KELLY_LEVELS[level].blurb} <span className="faint mono">seed {seed}</span></div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="stack">
          <div className="panel stack">
            <div className="grid g3 keep">
              <Stat label="Bankroll" value={fmt.money(game.wealth)} tone={fmt.tone(game.wealth - cfg.start)} />
              <Stat label="Flip" value={`${game.t} / ${cfg.flips}`} />
              <Stat label="Heads so far" value={game.t ? `${game.heads} (${fmt.pct(game.heads / game.t)})` : "—"} />
            </div>
            {last && (
              <div className="small muted">
                Last flip: <b className={last.outcome === last.bet.side ? "pos" : "neg"}>{last.outcome === "H" ? "Heads" : "Tails"}</b>. You
                bet {fmt.pct(last.bet.fraction)} on {last.bet.side === "H" ? "heads" : "tails"} and {last.outcome === last.bet.side ? "won" : "lost"}{" "}
                {fmt.money(Math.abs(last.wealthAfter - last.wealthBefore))}.
              </div>
            )}
          </div>

          {!game.finished ? (
            <div className="panel stack">
              <h3 style={{ margin: 0 }}>Your bet</h3>
              <div className="row spread">
                <Seg<Coin> value={side} onChange={setSide} options={[{ value: "H", label: "Heads" }, { value: "T", label: "Tails" }]} />
                <span className="mono" style={{ fontSize: 22 }}>{pct}%</span>
              </div>
              <input type="range" min={0} max={100} value={pct} style={{ ["--fill" as string]: `${pct}%` }} onChange={(e) => setPct(Number(e.target.value))} aria-label="Fraction of bankroll" />
              <div className="row">
                {[0, 5, 10, 20, 30, 50, 100].map((v) => (
                  <button key={v} className="btn" style={{ padding: "4px 10px" }} onClick={() => setPct(v)}>{v}%</button>
                ))}
              </div>
              <div className="row spread">
                <span className="small muted">Stake: <span className="mono">{fmt.money((game.wealth * pct) / 100)}</span>{known && <> · expected log-growth <span className={`mono ${fmt.tone(gNow)}`}>{fmt.signed(gNow * 100, 2)}%</span> per flip</>}</span>
                <button className="btn primary" onClick={flip}>Flip</button>
              </div>
            </div>
          ) : (
            <KellyResult game={game} onNew={() => restart()} onReplay={() => restart(seed)} />
          )}
        </div>

        <div className="panel">
          <h3>Bankroll</h3>
          <LineChart
            log
            series={[
              { name: "You", values: path, color: "var(--accent)" },
              ...(game.finished
                ? Object.entries(kellyBots).filter(([k]) => !known || k !== "bayes").map(([, b], i) => ({
                    name: b.label,
                    values: botPath(game, b.bot, game.t),
                    color: ["var(--info)", "var(--warn)", "var(--faint)"][i],
                    dashed: true,
                  }))
                : []),
            ]}
            yLabel={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v < 10 ? 1 : 0)}`}
          />
          <p className="small faint" style={{ marginBottom: 0 }}>Log scale. The bots' paths on the same flips appear when the game ends.</p>
        </div>
      </div>
    </div>
  );
}

function KellyResult({ game, onNew, onReplay }: { game: KellyGame; onNew: () => void; onReplay: () => void }) {
  const eff = game.growthEfficiency();
  const kellyFinal = botPath(game, kellyBots.kelly.bot, game.t).at(-1)!;
  const bayesFinal = botPath(game, kellyBots.bayes.bot, game.t).at(-1)!;
  const avgF = game.history.reduce((s, r) => s + r.bet.fraction, 0) / Math.max(game.history.length, 1);
  const kellyF = Math.max(0, 2 * Math.max(game.p, 1 - game.p) - 1);
  return (
    <div className="panel stack">
      {eff >= 0.8 && <Burst />}
      <div className="row spread">
        <h2 style={{ margin: 0 }}>{game.wealth < 0.01 ? "Bust" : `Finished with ${fmt.money(game.wealth)}`}</h2>
        <div className="row">
          <button className="btn ghost" onClick={onReplay}>Replay these flips</button>
          <button className="btn primary" onClick={onNew}>New game</button>
        </div>
      </div>
      <div className="grid g4 keep">
        <Stat label="Growth efficiency" value={fmt.pct(eff)} tone={fmt.tone(eff)} />
        <Stat label="True P(heads)" value={fmt.pct(game.p, 1)} />
        <Stat label="Your average bet" value={fmt.pct(avgF, 1)} />
        <Stat label="Kelly bet" value={fmt.pct(kellyF, 1)} />
      </div>
      <div className="callout small">
        Kelly with the true p would have finished at <b className="mono">{fmt.money(kellyFinal)}</b>; the Bayes-Kelly bot, which had to learn
        p like you, at <b className="mono">{fmt.money(bayesFinal)}</b>. Growth efficiency compares the <i>expected</i> log-growth of your bets
        with Kelly's, so it judges sizing, not the flips.{" "}
        {avgF > 1.5 * kellyF && kellyF > 0 && "You consistently over-bet: past twice Kelly, a positive edge has negative growth."}
        {avgF < 0.5 * kellyF && "You under-bet: safe, but slow."}
      </div>
    </div>
  );
}
