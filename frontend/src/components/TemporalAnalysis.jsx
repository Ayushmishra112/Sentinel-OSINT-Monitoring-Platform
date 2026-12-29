import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  Area,
  Line,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
} from 'recharts';
import DataGate from './DataGate';
import SpikeArticles from './SpikeArticles';
import SourceCredit from './SourceCredit';
import { API_URL } from '../lib/data/load';
import { useResource } from '../lib/data/useResource';
import { analyse } from '../lib/temporalModel';

const AXIS = { fill: '#848e9b', fontSize: 11 };
const GRID = 'rgba(221,227,234,0.06)';
const STEEL = '#9ab4ce';
const CORAL = '#c47866';
const FIRST_SIZE = { width: 1, height: 1 }; // stops the chart warning before it is measured

const direction = (percent) => (percent > 0 ? `up ${percent}%` : percent < 0 ? `down ${-percent}%` : 'level');
const signed = (v) => (v > 0 ? `+${v}` : `${v}`);

const Title = ({ children, note }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
    <h3 className="text-[15px] text-[#dde3ea]">{children}</h3>
    {note && <span className="text-[12px] text-[#848e9b]">{note}</span>}
  </div>
);

const Tip = ({ active, payload, label, scoreName }) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-[#10141a] border border-[rgba(221,227,234,0.14)] px-3 py-2 text-[12px] text-[#a9b2be] tabular-nums">
      <div className="text-[#dde3ea]">{label}</div>
      <div>{scoreName} {Math.round(point.score)}</div>
      {point.range ? (
        <>
          <div>Baseline {Math.round(point.baseline)}</div>
          <div>Normal range {Math.round(point.range[0])} to {Math.round(point.range[1])}</div>
        </>
      ) : <div>No history to compare with yet</div>}
      {point.confidence != null && <div>Corroboration {point.confidence}%</div>}
    </div>
  );
};

function Small({ item, labels, max, color, children, onClick, active }) {
  const data = item.values.map((value, i) => ({ label: labels[i], value }));
  const Box = onClick ? 'button' : 'div';
  return (
    <Box
      {...(onClick ? { type: 'button', onClick, 'aria-pressed': active } : {})}
      data-testid="temporal-small"
      className={`text-left min-w-0 bg-[#10141a] border p-3 ${active ? 'border-[#9ab4ce]' : 'border-transparent'} ${onClick ? 'hover:border-[rgba(154,180,206,0.45)]' : ''}`}
    >
      <div className="text-[13px] text-[#dde3ea] truncate">{item.name}</div>
      <div className="text-[11.5px] text-[#848e9b] leading-snug min-h-[32px] tabular-nums">{children}</div>
      <div className="h-[72px] mt-1">
        <ResponsiveContainer width="100%" height="100%" initialDimension={FIRST_SIZE}>
          <AreaChart data={data} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} accessibilityLayer={false}>
            <XAxis dataKey="label" hide />
            <YAxis domain={[0, max]} hide />
            <Tooltip formatter={(v) => [v, item.name]} contentStyle={{ background: '#161b22', border: '1px solid rgba(221,227,234,0.14)', fontSize: 11 }} labelStyle={{ color: '#dde3ea' }} itemStyle={{ color: '#a9b2be' }} />
            <Area type="linear" dataKey="value" stroke={color} strokeWidth={1.6} fill={color} fillOpacity={0.14} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Box>
  );
}

// Quiet steel for ordinary hours, coral for 80 and over.
const heat = (v) => (v >= 80 ? CORAL : `rgba(154,180,206,${(0.08 + (Math.max(0, v - 20) / 80) * 0.8).toFixed(2)})`);

function TemporalView({ ranges }) {
  const [rangeId, setRangeId] = useState('24h');
  const [region, setRegion] = useState(null);
  const range = ranges[rangeId];
  const result = useMemo(() => analyse(range, region), [range, region]);
  const toggleRegion = (name) => setRegion(region === name ? null : name);

  if (!result) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-6 text-center" data-testid="temporal-view">
        <h2 className="text-[20px] text-[#eef2f7] font-light tracking-tight">Temporal Analysis</h2>
        <p className="text-[13px] text-[#848e9b]">Nothing has been collected yet. Charts appear once there is data.</p>
      </div>
    );
  }

  const { series, spikes, summary, regions, sources, spikeAt } = result;
  const live = Boolean(range.unit);
  const scoreName = live ? 'Articles' : 'Score';
  const rated = summary.confidence != null;
  const labels = series.map((p) => p.label);
  const busiest = regions.length ? regions.reduce((a, b) => (b.average > a.average ? b : a)) : null;
  const biggest = spikes.length ? spikes.reduce((a, b) => (b.swing > a.swing ? b : a)) : null;
  const sourceMax = Math.max(1, ...sources.flatMap((s) => s.values));

  const againstBaseline = summary.overBaseline == null ? 'no history to compare with' : `${signed(summary.overBaseline)}% against baseline`;
  const figures = [
    { label: live && !region ? 'Most articles' : 'Peak score', value: summary.peak, note: `at ${summary.peakAt}` },
    { label: live && !region ? 'Average articles' : 'Average score', value: summary.average, note: region ? 'own average is the baseline' : againstBaseline },
    { label: 'Spikes', value: spikes.length, note: 'above the normal range', color: spikes.length ? CORAL : undefined },
    ...(rated ? [{ label: 'Average corroboration', value: `${summary.confidence}%`, note: biggest ? `${biggest.confidence}% at the biggest spike` : 'across the period' }] : []),
    region
      ? { label: 'Region', value: region, note: `average ${regions.find((r) => r.name === region).average}` }
      : { label: 'Most active region', value: busiest ? busiest.name : '—', note: busiest ? `average ${busiest.average}` : '' },
  ];

  const chip = (on) => `h-8 max-lg:h-11 px-3 text-[12px] border ${on ? 'border-[#9ab4ce] bg-[#161b22] text-[#eef2f7]' : 'border-[rgba(221,227,234,0.10)] text-[#a9b2be] hover:text-[#eef2f7]'}`;

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden px-4 py-6 lg:px-10 lg:py-8" data-testid="temporal-view">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between mb-6">
        <div className="min-w-0">
          <h2 className="text-[20px] text-[#eef2f7] font-light tracking-tight">Temporal Analysis</h2>
          <SourceCredit className="mt-1" />
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Region">
            <button type="button" data-testid="region-all" aria-pressed={!region} onClick={() => setRegion(null)} className={chip(!region)}>All regions</button>
            {range.regions.map((r) => (
              <button key={r.name} type="button" aria-pressed={region === r.name} onClick={() => toggleRegion(r.name)} className={chip(region === r.name)}>{r.name}</button>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 self-start xl:self-auto border border-[rgba(221,227,234,0.10)]" role="group" aria-label="Time range">
          {Object.entries(ranges).map(([id, r]) => (
            <button
              key={id}
              type="button"
              data-testid={`range-${id}`}
              aria-pressed={rangeId === id}
              onClick={() => setRangeId(id)}
              className={`h-9 max-lg:h-11 px-4 text-[13px] ${rangeId === id ? 'bg-[rgba(154,180,206,0.16)] text-[#eef2f7]' : 'text-[#848e9b] hover:text-[#dde3ea]'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div data-testid="temporal-summary" className={`grid grid-cols-2 ${rated ? 'lg:grid-cols-5' : 'lg:grid-cols-4 [&>*:last-child]:max-lg:col-span-1'} gap-px bg-[rgba(221,227,234,0.06)] border-y border-[rgba(221,227,234,0.06)] mb-8`}>
        {figures.map((f) => (
          <div key={f.label} className="bg-[#0d1015] px-4 py-3 min-w-0 last:max-lg:col-span-2">
            <div className="text-[12px] text-[#848e9b]">{f.label}</div>
            <div className="text-[23px] font-light tabular-nums truncate" style={{ color: f.color || '#eef2f7' }}>{f.value}</div>
            <div className="text-[11.5px] text-[#848e9b]">{f.note}</div>
          </div>
        ))}
      </div>

      <section className="mb-8">
        <Title note={`Solid line: ${live && !region ? 'articles' : 'score'}. Dashed: baseline. Shaded: normal range. Numbers: spikes.`}>
          {region ? `Attention in ${region} against its average` : live ? 'Articles against the usual for that time' : 'Anomaly score against baseline'}
        </Title>
        <div className="h-[280px]" data-testid="main-chart">
          <ResponsiveContainer width="100%" height="100%" initialDimension={FIRST_SIZE}>
            <ComposedChart data={series} margin={{ top: 14, right: 14, left: -18, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} minTickGap={16} />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={[0, (max) => (live && !region ? Math.ceil((max + 10) / 10) * 10 : Math.min(110, Math.ceil((max + 10) / 10) * 10))]} />
              <Tooltip content={<Tip scoreName={region ? 'Score' : scoreName} />} cursor={{ stroke: STEEL, strokeOpacity: 0.35 }} />
              <Area dataKey="range" stroke="none" fill={STEEL} fillOpacity={0.11} isAnimationActive={false} activeDot={false} />
              <Line dataKey="baseline" stroke="#a9b2be" strokeDasharray="4 4" strokeWidth={1} dot={false} isAnimationActive={false} />
              <Line dataKey="score" stroke={STEEL} strokeWidth={2} dot={false} isAnimationActive={false} />
              {spikes.map((s, i) => (
                <ReferenceDot key={s.at} x={s.at} y={s.score} r={10} fill={CORAL} stroke="#0a0d11" label={{ value: i + 1, fill: '#0a0d11', fontSize: 11, fontWeight: 700 }} />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        {rated && (
        <>
        <div className="mt-4 text-[12px] text-[#848e9b]">Corroboration{region ? ' (all regions)' : ''}</div>
        <div className="h-[96px]">
          <ResponsiveContainer width="100%" height="100%" initialDimension={FIRST_SIZE}>
            <LineChart data={series} margin={{ top: 8, right: 14, left: -18, bottom: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" hide />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={[40, 100]} ticks={[40, 70, 100]} />
              <Tooltip formatter={(v) => [`${v}%`, 'Corroboration']} contentStyle={{ background: '#10141a', border: '1px solid rgba(221,227,234,0.14)', fontSize: 12 }} labelStyle={{ color: '#dde3ea' }} itemStyle={{ color: '#a9b2be' }} />
              <Line dataKey="confidence" stroke="#7c92a8" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        </>
        )}
      </section>

      <section className="mb-8">
        <Title note={`A spike is ${spikeAt} times the usual swing above the baseline, or more.`}>What happened at each spike</Title>
        {spikes.length === 0 ? (
          <p className="text-[13px] text-[#848e9b]">No spikes in this period.</p>
        ) : (
          <>
          <ul className="lg:hidden" data-testid="spike-list">
            {spikes.map((s, i) => (
              <li key={s.at} className="border-b border-[rgba(221,227,234,0.08)] py-2.5 tabular-nums">
                <div className="text-[13.5px] text-[#dde3ea]"><span style={{ color: CORAL }}>{i + 1}</span> · {s.at} · {live && !region ? `${Math.round(s.score)} articles` : `score ${Math.round(s.score)}`}</div>
                <div className="text-[12.5px] text-[#a9b2be] mt-0.5">{s.region || 'No single region'}{s.source ? ` · ${s.source}, ${direction(s.sourceRise)}` : ''}</div>
                <div className="text-[12px] text-[#848e9b] mt-0.5">{s.swing} times the usual swing{rated ? ` · ${s.confidence}% corroboration` : ''}</div>
                {live && s.region && <SpikeArticles region={s.region} start={s.start} hours={range.stepHours} />}
              </li>
            ))}
          </ul>
          <div className="hidden lg:block overflow-x-auto">
            <table data-testid="spike-table" className="w-full text-left text-[13px] tabular-nums whitespace-nowrap">
              <thead className="text-[12px] text-[#848e9b]">
                <tr className="border-b border-[rgba(221,227,234,0.10)]">
                  {['No.', 'Time', region ? 'Score' : scoreName, 'Times the usual swing', region ? 'Region' : 'Region furthest above its average', 'Source furthest above its average', ...(rated ? ['Corroboration'] : [])].map((h) => (
                    <th key={h} scope="col" className="py-2 pr-4 font-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-[#dde3ea]">
                {spikes.map((s, i) => (
                  <tr key={s.at} className="border-b border-[rgba(221,227,234,0.06)]">
                    <td className="py-2 pr-4" style={{ color: CORAL }}>{i + 1}</td>
                    <td className="py-2 pr-4">{s.at}</td>
                    <td className="py-2 pr-4">{Math.round(s.score)}</td>
                    <td className="py-2 pr-4">{s.swing}</td>
                    <td className="py-2 pr-4 whitespace-normal">
                      {s.region || 'No single region'}
                      {live && s.region && <SpikeArticles region={s.region} start={s.start} hours={range.stepHours} />}
                    </td>
                    <td className="py-2 pr-4">{s.source ? `${s.source}, ${direction(s.sourceRise)}` : '—'}</td>
                    {rated && <td className="py-2">{s.confidence}%</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      <section className="mb-8">
        <Title note="Up or down compares the second half of the period with the first.">Each region</Title>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {regions.map((r) => (
            <Small key={r.name} item={r} labels={labels} max={100} color={region === r.name ? '#dde3ea' : STEEL} onClick={() => toggleRegion(r.name)} active={region === r.name}>
              Avg {r.average}, peak {r.peak} at {r.peakAt}, {direction(r.change)}
            </Small>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <Title note={region ? 'For all regions.' : undefined}>Where the signals come from</Title>
        {sources.length === 0 && <p className="text-[13px] text-[#848e9b]">No source readings yet.</p>}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {sources.map((s) => (
            <Small key={s.name} item={s} labels={labels} max={sourceMax} color={STEEL}>
              {s.share}% of signals, {direction(s.change)}
            </Small>
          ))}
        </div>
      </section>

      <section>
        <Title note={live ? 'Rank against the same time on earlier days, 0 to 100. Coral means 80 or higher.' : 'Brighter means more attention. Coral means 80 or higher.'}>Attention by region and time</Title>
        <div className="space-y-1" data-testid="heatmap">
          {regions.map((row) => (
            <div key={row.name} className="flex items-center gap-3">
              <button type="button" onClick={() => toggleRegion(row.name)} className={`w-24 md:w-36 shrink-0 text-left text-[12px] max-lg:min-h-[44px] truncate ${region === row.name ? 'text-[#eef2f7]' : 'text-[#a9b2be] hover:text-[#eef2f7]'}`}>
                {row.name}
              </button>
              <div className={`flex-1 min-w-0 grid gap-[2px] ${region && region !== row.name ? 'opacity-40' : ''}`} style={{ gridTemplateColumns: `repeat(${row.values.length}, minmax(0,1fr))` }}>
                {row.values.map((v, i) => (
                  <div key={labels[i]} title={`${row.name}, ${labels[i]}: ${v}`} className="h-7 flex items-center justify-center text-[10.5px] tabular-nums" style={{ background: heat(v), color: v >= 60 ? '#0a0d11' : '#dde3ea' }}>
                    <span className="hidden xl:inline">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="flex justify-between pl-[108px] md:pl-[156px] text-[11px] text-[#848e9b] tabular-nums">
            <span>{labels[0]}</span>
            <span>{labels[Math.floor((labels.length - 1) / 2)]}</span>
            <span>{labels[labels.length - 1]}</span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function TemporalAnalysis() {
  const state = useResource('temporal', { maxAgeMs: API_URL ? 5 * 60 * 1000 : Infinity });
  return <DataGate state={state}>{(data) => <TemporalView ranges={data.ranges} />}</DataGate>;
}
