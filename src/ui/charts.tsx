import { useId } from "react";
import type { Dist } from "../engine/dist";

export interface Series {
  name: string;
  values: number[];
  color: string;
  dashed?: boolean;
}

/** Minimal responsive line chart. Optionally log-scaled on y. */
export function LineChart({ series, height = 220, log = false, yLabel }: { series: Series[]; height?: number; log?: boolean; yLabel?: (y: number) => string }) {
  const gid = useId().replace(/:/g, "");
  const W = 640, H = height, pl = 48, pr = 12, pt = 10, pb = 24;
  const all = series.flatMap((s) => s.values).filter((v) => Number.isFinite(v) && (!log || v > 0));
  if (all.length === 0) return null;
  const tf = (v: number) => (log ? Math.log10(Math.max(v, 1e-9)) : v);
  let lo = Math.min(...all.map(tf)), hi = Math.max(...all.map(tf));
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const n = Math.max(...series.map((s) => s.values.length));
  const x = (i: number) => pl + (i / Math.max(n - 1, 1)) * (W - pl - pr);
  const y = (v: number) => pt + (1 - (tf(v) - lo) / (hi - lo)) * (H - pt - pb);
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((i + 0.5) / 4) * (hi - lo));
  const fmt = yLabel ?? ((v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v < 10 ? 1 : 0)));
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={series.map((s) => s.name).join(", ")}>
        {ticks.map((t, i) => {
          const yy = pt + (1 - (t - lo) / (hi - lo)) * (H - pt - pb);
          return (
            <g key={i}>
              <line x1={pl} x2={W - pr} y1={yy} y2={yy} stroke="var(--line)" />
              <text x={pl - 8} y={yy + 4} textAnchor="end" fontSize="11" fill="var(--faint)" fontFamily="var(--mono)">
                {fmt(log ? 10 ** t : t)}
              </text>
            </g>
          );
        })}
        <text x={pl} y={H - 6} fontSize="11" fill="var(--faint)" fontFamily="var(--mono)">0</text>
        <text x={W - pr} y={H - 6} fontSize="11" fill="var(--faint)" textAnchor="end" fontFamily="var(--mono)">{n - 1}</text>
        <defs>
          <linearGradient id={`area${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#60a5fa" stopOpacity="0.35" />
            <stop offset="1" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`stroke${gid}`} x1="0" x2="1">
            <stop offset="0" stopColor="#a78bfa" />
            <stop offset="0.5" stopColor="#60a5fa" />
            <stop offset="1" stopColor="#34d399" />
          </linearGradient>
        </defs>
        {series[0] && series[0].values.length > 1 && (
          <polygon
            fill={`url(#area${gid})`}
            points={`${x(0)},${H - pb} ${series[0].values.map((v, i) => `${x(i)},${y(Math.max(v, log ? 1e-9 : v))}`).join(" ")} ${x(series[0].values.length - 1)},${H - pb}`}
          />
        )}
        {series.map((s, si) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={si === 0 ? `url(#stroke${gid})` : s.color}
            strokeWidth={si === 0 ? 2.5 : 1.6}
            strokeDasharray={s.dashed ? "5 4" : undefined}
            strokeLinejoin="round"
            points={s.values.map((v, i) => `${x(i)},${y(Math.max(v, log ? 1e-9 : v))}`).join(" ")}
          />
        ))}
      </svg>
      <div className="row small" style={{ gap: 16, marginTop: 4 }}>
        {series.map((s) => (
          <span key={s.name} className="row" style={{ gap: 6 }}>
            <svg width="16" height="4"><line x1="0" x2="16" y1="2" y2="2" stroke={s.color} strokeWidth="3" strokeDasharray={s.dashed ? "4 3" : undefined} /></svg>
            <span className="muted">{s.name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export interface Marker {
  x: number;
  label: string;
  color: string;
}

/** Bar chart of a discrete distribution, with vertical markers (quotes, fair value, outcome). */
export function DistChart({ dist, markers = [], height = 150 }: { dist: Dist; markers?: Marker[]; height?: number }) {
  const id = useId();
  const gid = id.replace(/:/g, "");
  const W = 640, H = height, pl = 8, pr = 8, pt = 22, pb = 22;
  const n = dist.probs.length;
  const max = Math.max(...dist.probs);
  const bw = (W - pl - pr) / n;
  const x = (v: number) => pl + (v - dist.min + 0.5) * bw;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-labelledby={id}>
      <title id={id}>Probability of each settlement value</title>
      <defs>
        <linearGradient id={`bar${gid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#a78bfa" stopOpacity="0.95" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      {dist.probs.map((p, i) => {
        const h = max > 0 ? (p / max) * (H - pt - pb) : 0;
        return <rect key={i} x={pl + i * bw + 1} y={H - pb - h} width={Math.max(bw - 2, 1)} height={h} rx={2} fill={`url(#bar${gid})`} style={{ transition: "height .5s, y .5s" }} />;
      })}
      {dist.probs.map((_, i) =>
        (dist.min + i) % 5 === 0 ? (
          <text key={i} x={pl + (i + 0.5) * bw} y={H - 6} fontSize="11" textAnchor="middle" fill="var(--faint)" fontFamily="var(--mono)">
            {dist.min + i}
          </text>
        ) : null,
      )}
      {markers.map((m, k) => (
        <g key={k}>
          <line x1={x(m.x)} x2={x(m.x)} y1={pt - 4} y2={H - pb} stroke={m.color} strokeWidth={2} />
          <text x={x(m.x)} y={12 + (k % 2) * 0} fontSize="11" textAnchor="middle" fill={m.color} fontFamily="var(--mono)">
            {m.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
