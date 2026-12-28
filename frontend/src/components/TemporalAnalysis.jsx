import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import { ANOMALY_24H, ANOMALY_7D, ANOMALY_30D, REGION_HEATMAP, SOURCE_MIX } from '../data/temporalData';

const RANGES = [
  { id: '24h', label: '24 hours', data: ANOMALY_24H },
  { id: '7d', label: '7 days', data: ANOMALY_7D },
  { id: '30d', label: '30 days', data: ANOMALY_30D },
];

// Restrained cool-tone heatmap (slate low → muted coral peak), no neon.
function heatColor(v) {
  if (v < 30) return 'rgba(124,146,168,0.22)';
  if (v < 50) return 'rgba(124,146,168,0.45)';
  if (v < 65) return 'rgba(154,180,206,0.55)';
  if (v < 80) return 'rgba(140,175,210,0.65)';
  return 'rgba(196,120,102,0.78)';
}

const SectionLabel = ({ children, right }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
    <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">{children}</div>
    {right}
  </div>
);

export default function TemporalAnalysis() {
  const [rangeId, setRangeId] = useState('24h');
  const range = RANGES.find((r) => r.id === rangeId);

  const summary = useMemo(() => {
    const scores = range.data.map((d) => d.score);
    const max = Math.max(...scores);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const baseline = range.data.map((d) => d.baseline);
    const baselineAvg = baseline.reduce((a, b) => a + b, 0) / baseline.length;
    return { peak: max, avg: avg.toFixed(1), delta: ((avg - baselineAvg) / baselineAvg * 100).toFixed(1) };
  }, [range]);

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden px-4 py-6 lg:px-10 lg:py-8 relative" data-testid="temporal-view">
      {/* atmospheric wash */}
      <div className="absolute inset-0 pointer-events-none -z-[1]" style={{
        background: 'radial-gradient(ellipse 80% 60% at 50% 30%, rgba(140,175,210,0.04) 0%, transparent 60%)',
      }} />
      {/* header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between mb-7">
        <div>
          <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Section — Analysis</div>
          <h2 className="mt-2 text-[20px] text-[#e8e2d5] font-light tracking-tight">Temporal Analysis</h2>
          <p className="mt-1 text-[12.5px] text-[#5e6773]">
            Anomaly scores vs baseline, confidence drift, and region attention heatmap.
          </p>
        </div>
        <div className="flex items-center gap-5 text-[11.5px]">
          {RANGES.map((r) => {
            const active = rangeId === r.id;
            return (
              <button
                key={r.id}
                data-testid={`range-${r.id}`}
                onClick={() => setRangeId(r.id)}
                className="relative pb-1 transition-colors max-lg:h-11"
              >
                <span className={active ? 'text-[#e8e2d5]' : 'text-[#5e6773] hover:text-[#c4ccd6]'}>
                  {r.label}
                </span>
                {active && (
                  <motion.div
                    layoutId="range-underline"
                    className="absolute bottom-0 left-0 right-0 h-px bg-[#9ab4ce]"
                    transition={{ type: 'tween', duration: 0.22, ease: 'easeOut' }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[rgba(221,227,234,0.06)] border-y border-[rgba(221,227,234,0.06)] mb-8">
        {[
          { label: 'Peak score', value: summary.peak },
          { label: 'Avg score', value: summary.avg },
          { label: 'vs baseline', value: `${summary.delta > 0 ? '+' : ''}${summary.delta}%`, accent: '#9ab4ce' },
          { label: 'Window', value: range.label },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.04 }}
            className="px-5 py-4 bg-[#10141a]"
          >
            <div className="text-[10px] text-[#5e6773] tracking-[0.08em] uppercase">{s.label}</div>
            <div className="mt-1 text-[22px] font-light tabular-nums tracking-tight" style={{ color: s.accent || '#e8e2d5' }}>
              {s.value}
            </div>
          </motion.div>
        ))}
      </div>

      {/* main anomaly chart */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-10">
        <SectionLabel right={<div className="text-[10.5px] text-[#5e6773]">Series: anomaly · baseline</div>}>
          Anomaly score vs baseline
        </SectionLabel>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
            <AreaChart data={range.data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="score-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9ab4ce" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#9ab4ce" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(221,227,234,0.04)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'rgba(221,227,234,0.4)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'rgba(221,227,234,0.4)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ stroke: '#9ab4ce', strokeOpacity: 0.3 }} />
              <Area type="monotone" name="Baseline" dataKey="baseline" stroke="rgba(221,227,234,0.5)" strokeDasharray="3 3" fill="transparent" strokeWidth={1} />
              <Area type="monotone" name="Anomaly score" dataKey="score" stroke="#9ab4ce" fill="url(#score-grad)" strokeWidth={1.4} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-8 mb-10">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.03 }}>
          <SectionLabel>Confidence trend</SectionLabel>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
              <LineChart data={range.data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(221,227,234,0.04)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'rgba(221,227,234,0.4)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis domain={[40, 100]} tick={{ fill: 'rgba(221,227,234,0.4)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ stroke: '#7c92a8', strokeOpacity: 0.3 }} />
                <Line type="monotone" dataKey="confidence" stroke="#7c92a8" strokeWidth={1.4} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.06 }}>
          <SectionLabel right={
            <div className="flex flex-wrap gap-3 text-[10px] text-[#5e6773]">
              {[['Satellite', '#7c92a8'], ['Naval', '#9ab4ce'], ['Aircraft', '#94a3b4'], ['Media', '#8aa3bb'], ['Cyber', '#8a90b5']].map(([k, c]) => (
                <div key={k} className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full" style={{ background: c }} />
                  {k}
                </div>
              ))}
            </div>
          }>
            Source mix · 24h
          </SectionLabel>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
              <BarChart data={SOURCE_MIX} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(221,227,234,0.04)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'rgba(221,227,234,0.4)', fontSize: 9 }} axisLine={false} tickLine={false} interval={2} />
                <YAxis tick={{ fill: 'rgba(221,227,234,0.4)', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="satellite" stackId="a" fill="#7c92a8" />
                <Bar dataKey="naval" stackId="a" fill="#9ab4ce" />
                <Bar dataKey="aircraft" stackId="a" fill="#94a3b4" />
                <Bar dataKey="media" stackId="a" fill="#8aa3bb" />
                <Bar dataKey="cyber" stackId="a" fill="#8a90b5" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* heatmap */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
        <SectionLabel right={
          <div className="flex items-center gap-2 text-[10px] text-[#5e6773]">
            <span>Low</span>
            <div className="flex">
              {[15, 35, 55, 75, 92].map((v) => (
                <div key={v} className="w-4 h-2.5" style={{ background: heatColor(v) }} />
              ))}
            </div>
            <span>High</span>
          </div>
        }>
          Region attention heatmap · 24h
        </SectionLabel>
        <div className="space-y-1.5">
          {REGION_HEATMAP.map((row, ri) => (
            <div key={row.region} className="flex items-center gap-4">
              <div className="w-24 md:w-40 shrink-0 text-[12px] text-[#8a93a0]">{row.region}</div>
              <div className="flex-1 grid gap-[2px]" style={{ gridTemplateColumns: 'repeat(24, minmax(0,1fr))' }}>
                {row.cells.map((v, ci) => (
                  <motion.div
                    key={`${row.region}-h${ci}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.003 * (ri * 24 + ci), duration: 0.2 }}
                    className="h-4"
                    style={{ background: heatColor(v) }}
                    title={`${row.region} @ ${String(ci).padStart(2, '0')}:00 — ${v}`}
                  />
                ))}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-4 pt-2">
            <div className="w-24 md:w-40 shrink-0" />
            <div className="flex-1 grid" style={{ gridTemplateColumns: 'repeat(24, minmax(0,1fr))' }}>
              {Array.from({ length: 24 }).map((_, h) => (
                <div key={`hour-${h}`} className="text-center text-[9.5px] text-[#3e4753] tabular-nums">{h % 3 === 0 ? String(h).padStart(2, '0') : ''}</div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
