import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { HOTSPOTS } from '../data/hotspots';
import { INTEL_SUMMARIES } from '../data/intelSummaries';
import { generateIntelSummary, cachedIntel } from '../lib/intelApi';
import { formatDelta } from '../lib/format';
import RationaleModal from './RationaleModal';
import useBookmarks from '../hooks/useBookmarks';

const TAG_STYLE = {
  COMMS: '#8a90b5',
  NAVAL: '#9ab4ce',
  AIR: '#94a3b4',
  ISR: '#7c92a8',
  MEDIA: '#8aa3bb',
  CYBER: '#8a90b5',
  LOG: '#7c9b8e',
  EW: '#c47866',
  ECON: '#7c9b8e',
};

function mergeIntel(staticIntel, llmIntel) {
  if (!llmIntel) {
    return {
      headline: staticIntel?.headline || '',
      body: staticIntel?.body || [],
      rationale: staticIntel?.rationale || [],
      extended_rationale: [],
      historical_analogs: [],
      model: 'static',
      source: 'static',
    };
  }
  return {
    headline: llmIntel.headline || staticIntel?.headline || '',
    body: (llmIntel.body && llmIntel.body.length ? llmIntel.body : staticIntel?.body) || [],
    rationale: (llmIntel.rationale && llmIntel.rationale.length ? llmIntel.rationale : staticIntel?.rationale) || [],
    extended_rationale: llmIntel.extended_rationale || [],
    historical_analogs: llmIntel.historical_analogs || [],
    model: llmIntel.model || 'unknown',
    source: 'llm',
  };
}

const SectionLabel = ({ children }) => (
  <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase mb-3">{children}</div>
);

export default function HotspotDetail({ hotspotId, layout, onClose }) {
  const hotspot = hotspotId ? HOTSPOTS.find((h) => h.id === hotspotId) : null;
  const staticIntel = hotspotId ? INTEL_SUMMARIES[hotspotId] : null;

  const [intel, setIntel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [llmError, setLlmError] = useState(false);
  const [rationaleOpen, setRationaleOpen] = useState(false);
  const requestKeyRef = useRef(0);

  const { has: isBookmarked, toggle: toggleBookmark } = useBookmarks();

  useEffect(() => {
    const myKey = ++requestKeyRef.current;
    const cached = hotspot ? cachedIntel(hotspot.id) : undefined;
    setIntel(cached || null);
    setLlmError(false);
    setLoading(Boolean(hotspot) && !cached);
    if (!hotspot || cached) return;
    const recentEvents = (hotspot.timeline || []).slice(0, 4).map((e) => e.label);
    generateIntelSummary(hotspot, recentEvents)
      .then((data) => {
        if (myKey !== requestKeyRef.current) return;
        setIntel(data);
        setLlmError(!data);
      })
      .catch((err) => {
        if (myKey !== requestKeyRef.current) return;
        console.warn('Intel generation failed:', err?.message || err);
        setLlmError(true);
      })
      .finally(() => {
        if (myKey === requestKeyRef.current) setLoading(false);
      });
  }, [hotspot]);

  const merged = mergeIntel(staticIntel, intel);

  const chartData = hotspot
    ? hotspot.trend.map((v, i) => ({
        t: `T-${(hotspot.trend.length - i - 1)}h`,
        score: v,
        baseline: Math.max(20, v - 14 - Math.sin(i / 3) * 4),
      }))
    : [];

  const tierTone = hotspot && hotspot.threatTier === 'CRITICAL' ? '#c47866' : '#9ab4ce';

  return (
    <>
      <AnimatePresence>
        {hotspot && (
          <motion.div
            key={hotspot.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            style={layout.sheet ? { height: `${layout.coveredBottom * 100}%` } : { width: layout.width, right: layout.right }}
            className={`absolute bottom-0 z-20 panel-surface border-[rgba(221,227,234,0.05)] overflow-y-auto ${
              layout.sheet ? 'inset-x-0 border-t rounded-t-xl' : 'top-0 border-l'
            }`}
            data-testid="hotspot-detail"
          >
            {/* tier accent edge */}
            <div className="absolute left-0 top-0 bottom-0 w-px" style={{
              background: `linear-gradient(180deg, ${tierTone}88 0%, ${tierTone}22 50%, transparent 100%)`,
            }} />
            {/* header */}
            <div className="px-6 pt-6 pb-5 border-b border-[rgba(221,227,234,0.06)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">
                  <span className="w-1 h-1 rounded-full" style={{ background: tierTone }} />
                  <span>Hotspot Intel</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    data-testid="bookmark-toggle"
                    onClick={() => toggleBookmark(hotspot.id)}
                    title={isBookmarked(hotspot.id) ? 'Remove bookmark' : 'Bookmark hotspot'}
                    className={
                      'max-lg:h-11 text-[11px] px-2.5 py-1 border transition-colors tracking-[0.04em] ' +
                      (isBookmarked(hotspot.id)
                        ? 'border-[rgba(140,175,210,0.4)] text-[#9ab4ce]'
                        : 'border-[rgba(221,227,234,0.10)] text-[#5e6773] hover:text-[#b8c2cf] hover:border-[rgba(221,227,234,0.18)]')
                    }
                  >
                    {isBookmarked(hotspot.id) ? '★ Saved' : '☆ Save'}
                  </button>
                  <button
                    data-testid="close-detail"
                    onClick={onClose}
                    className="max-lg:h-11 text-[11px] px-2.5 py-1 border border-[rgba(221,227,234,0.10)] text-[#5e6773] hover:text-[#b8c2cf] hover:border-[rgba(221,227,234,0.18)] transition-colors tracking-[0.04em]"
                  >
                    Close
                  </button>
                </div>
              </div>
              <h2 className="mt-3 text-[#dde3ea] text-[26px] font-extralight tracking-[-0.005em] leading-tight">{hotspot.name}</h2>
              <div className="mt-1 text-[11px] text-[#5e6773] tabular-nums">
                {hotspot.region} · LAT {hotspot.lat.toFixed(2)} · LON {hotspot.lng.toFixed(2)}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {hotspot.tags.map((t) => (
                  <span key={t} className="px-2 py-0.5 text-[10.5px] text-[#8a93a0] border border-[rgba(221,227,234,0.10)]">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* score row — large authoritative numbers */}
            <div className="grid grid-cols-3 border-b border-[rgba(221,227,234,0.05)]">
              {[
                { label: 'Attention', value: hotspot.attentionScore.toFixed(1), accent: '#eaf0f6' },
                { label: 'Confidence', value: `${Math.round(hotspot.confidence * 100)}%`, accent: '#b8c2cf' },
                { label: 'Δ 24h', value: formatDelta(hotspot.delta), accent: '#9ab4ce' },
              ].map((s, idx) => (
                <div key={s.label} className={
                  'px-5 py-5 ' + (idx > 0 ? 'border-l border-[rgba(221,227,234,0.05)]' : '')
                }>
                  <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">{s.label}</div>
                  <div className="mt-2 text-[26px] font-extralight tabular-nums tracking-[-0.015em] leading-none" style={{ color: s.accent }}>
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            {/* AI intel */}
            <div className="px-6 pt-6 pb-6 border-b border-[rgba(221,227,234,0.06)]">
              <div className="flex items-center justify-between mb-3">
                <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Intel summary</div>
                <div
                  className="flex items-center gap-1.5 text-[10px] tracking-[0.06em] uppercase"
                  data-testid="intel-status"
                >
                  <span className={
                    'w-1 h-1 rounded-full ' +
                    (loading ? 'bg-[#9ab4ce]' : merged.source === 'llm' ? 'bg-[#7c9b8e]' : 'bg-[#3e4753]')
                  } />
                  <span className={loading ? 'text-[#9ab4ce]' : merged.source === 'llm' ? 'text-[#7a8290]' : 'text-[#5e6773]'}>
                    {loading ? 'Generating' : merged.source === 'llm' ? `Live · ${(merged.model || '').toLowerCase()}` : 'Static'}
                  </span>
                </div>
              </div>

              {loading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-2.5"
                  data-testid="intel-loading"
                >
                  <div className="h-2 w-full bg-[rgba(221,227,234,0.05)] overflow-hidden">
                    <motion.div
                      className="h-full bg-[rgba(140,175,210,0.5)]"
                      animate={{ x: ['-100%', '120%'] }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                      style={{ width: '35%' }}
                    />
                  </div>
                  <div className="h-1.5 w-3/4 bg-[rgba(221,227,234,0.04)]" />
                  <div className="h-1.5 w-2/3 bg-[rgba(221,227,234,0.04)]" />
                  <div className="text-[11px] text-[#5e6773] mt-2">
                    Aggregating multi-discipline signals.
                  </div>
                </motion.div>
              )}

              {!loading && merged.headline && (
                <motion.p
                  key={merged.source + (merged.headline || '')}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="text-[#e8e2d5] text-[14px] leading-[1.55] font-light"
                >
                  {merged.headline}
                </motion.p>
              )}

              {!loading && merged.body && merged.body.length > 0 && (
                <ul className="mt-4 space-y-3">
                  {merged.body.map((line, i) => (
                    <motion.li
                      key={`${merged.source}-body-${i}-${(line || '').slice(0, 24)}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.05 + i * 0.06, duration: 0.35 }}
                      className="text-[12.5px] text-[#8a93a0] leading-relaxed pl-4 border-l border-[rgba(221,227,234,0.08)]"
                    >
                      {line}
                    </motion.li>
                  ))}
                </ul>
              )}

              {!loading && merged.rationale && merged.rationale.length > 0 && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Confidence rationale</div>
                    {intel && (intel.extended_rationale?.length || intel.historical_analogs?.length) > 0 && (
                      <button
                        data-testid="view-rationale-details"
                        onClick={() => setRationaleOpen(true)}
                        className="text-[11px] text-[#8a93a0] hover:text-[#e8e2d5] transition-colors"
                      >
                        Full analysis →
                      </button>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {merged.rationale.map((r, i) => (
                      <div key={`rat-${i}-${r.slice(0, 24)}`} className="flex gap-2 text-[12px] text-[#7a8290]">
                        <span className="text-[#3e4753] tabular-nums">{(i + 1).toString().padStart(2, '0')}</span>
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {llmError && !loading && (
                <div className="mt-3 text-[11px] text-[#8aa3bb]">
                  Live model unavailable. Showing static analysis.
                </div>
              )}
            </div>

            {/* trend chart */}
            <div className="px-6 pt-5 pb-5 border-b border-[rgba(221,227,234,0.06)]">
              <SectionLabel>Attention trace · 16h</SectionLabel>
              <div className="h-[140px] -mx-1">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
                  <AreaChart data={chartData} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`g-score-${hotspot.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={tierTone} stopOpacity={0.18} />
                        <stop offset="100%" stopColor={tierTone} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(221,227,234,0.04)" vertical={false} />
                    <XAxis dataKey="t" tick={{ fill: 'rgba(221,227,234,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} interval={2} />
                    <YAxis tick={{ fill: 'rgba(221,227,234,0.35)', fontSize: 10 }} axisLine={false} tickLine={false} width={24} />
                    <Tooltip cursor={{ stroke: tierTone, strokeOpacity: 0.3 }} />
                    <Area type="monotone" dataKey="baseline" stroke="rgba(221,227,234,0.35)" strokeDasharray="3 3" fill="transparent" strokeWidth={1} />
                    <Area type="monotone" dataKey="score" stroke={tierTone} fill={`url(#g-score-${hotspot.id})`} strokeWidth={1.4} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* signal sources */}
            <div className="px-6 pt-5 pb-5 border-b border-[rgba(221,227,234,0.06)]">
              <SectionLabel>Signal sources</SectionLabel>
              <div className="space-y-3">
                {hotspot.sources.map((s, i) => (
                  <motion.div
                    key={s.name}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.04 * i }}
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-[#b8c2cf]">{s.name}</span>
                      <span className="text-[#7a8290] tabular-nums">{s.value}{s.unit}</span>
                    </div>
                    <div className="mt-1.5 h-[2px] w-full bg-[rgba(221,227,234,0.05)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${s.value}%` }}
                        transition={{ duration: 0.9, delay: 0.05 * i, ease: 'easeOut' }}
                        className="h-full"
                        style={{ background: s.accent }}
                      />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* recent timeline */}
            <div className="px-6 pt-5 pb-8">
              <SectionLabel>Recent activity</SectionLabel>
              <div className="relative pl-4">
                <div className="absolute left-0 top-1 bottom-1 w-px bg-[rgba(221,227,234,0.08)]" />
                <div className="space-y-4">
                  {hotspot.timeline.map((e, i) => (
                    <motion.div
                      key={`${e.t}-${e.tag}-${i}`}
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06 * i }}
                      className="relative"
                    >
                      <div className="absolute -left-[19px] top-1 w-2 h-px bg-[rgba(221,227,234,0.2)]" />
                      <div className="flex items-center gap-2.5 text-[11px]">
                        <span className="text-[#5e6773] tabular-nums">{e.t}</span>
                        <span className="text-[10px] tracking-[0.06em] uppercase" style={{ color: TAG_STYLE[e.tag] || '#8a93a0' }}>
                          {e.tag}
                        </span>
                      </div>
                      <div className="mt-1 text-[12.5px] text-[#b8c2cf] leading-relaxed">{e.label}</div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <RationaleModal
        open={rationaleOpen}
        onClose={() => setRationaleOpen(false)}
        hotspot={hotspot}
        intel={intel}
      />
    </>
  );
}
