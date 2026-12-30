import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import MiniSparkline from './MiniSparkline';
import { useDashboard } from '../lib/data/dashboard';
import { formatDelta, formatScore, formatShare } from '../lib/format';
import useBookmarks from '../hooks/useBookmarks';

const tierDot = (t) => {
  switch (t) {
    case 'CRITICAL': return '#c47866';
    case 'ELEVATED': return '#9ab4ce';
    case 'GUARDED': return '#7a8595';
    default: return '#7c92a8';
  }
};

export default function RightPanel({ onSelect, selectedId, className = 'h-full w-[320px] shrink-0 border-l' }) {
  const { has: isBookmarked, toggle: toggleBookmark, bookmarks } = useBookmarks();
  const [filter, setFilter] = useState('all');
  const { hotspots } = useDashboard();

  const sorted = useMemo(() => {
    const base = [...hotspots].sort((a, b) => (b.attentionScore ?? -1) - (a.attentionScore ?? -1));
    if (filter === 'bookmarked') return base.filter((h) => isBookmarked(h.id));
    return base;
  }, [filter, isBookmarked, hotspots]);

  return (
    <div
      className={`${className} panel-surface border-[rgba(221,227,234,0.04)] px-6 py-7 flex flex-col gap-5 overflow-y-auto`}
      data-testid="right-panel"
    >
      <div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#7e95ab] tracking-[0.12em] uppercase">02</span>
          <span className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Hotspots</span>
        </div>
        <h2 className="mt-3 text-[16px] text-[#dde3ea] font-light tracking-tight">Top emerging</h2>
        <p className="mt-2 text-[12px] text-[#5e6773] leading-relaxed">
          Ranked by composite attention score over the last 24 hours.
        </p>
      </div>

      {/* filter underline buttons */}
      <div className="flex items-center gap-5 text-[11px] -mt-2">
        {[
          { id: 'all', label: 'All', count: hotspots.length },
          { id: 'bookmarked', label: 'Saved', count: bookmarks.length },
        ].map((p) => {
          const active = filter === p.id;
          return (
            <button
              key={p.id}
              data-testid={`filter-${p.id}`}
              onClick={() => setFilter(p.id)}
              className="relative pb-1 transition-colors max-lg:h-11"
            >
              <span className={active ? 'text-[#dde3ea]' : 'text-[#5e6773] hover:text-[#c4ccd6]'}>
                {p.label} <span className="text-[#3e4753] tabular-nums">{p.count}</span>
              </span>
              {active && (
                <motion.div
                  layoutId="hotspot-filter-underline"
                  className="absolute bottom-0 left-0 right-0 h-px bg-[#9ab4ce]"
                  transition={{ type: 'tween', duration: 0.22, ease: 'easeOut' }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col">
        {sorted.length === 0 && (
          <div className="text-[#5e6773] text-[12px] py-6 leading-relaxed">
            No saved hotspots yet. Star a hotspot to keep it pinned here for quick recall.
          </div>
        )}
        {sorted.map((h, idx) => {
          const isSelected = selectedId === h.id;
          const bookmarked = isBookmarked(h.id);
          return (
            <motion.div
              key={h.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.4, ease: 'easeOut' }}
              className="relative"
            >
              <button
                data-testid={`hotspot-card-${h.id}`}
                onClick={() => onSelect(h.id)}
                className={
                  'relative w-full text-left py-4 border-t transition-all duration-300 ' +
                  (isSelected
                    ? 'border-[rgba(221,227,234,0.12)]'
                    : 'border-[rgba(221,227,234,0.05)] hover:bg-[rgba(221,227,234,0.018)]')
                }
                style={isSelected ? {
                  background: 'linear-gradient(90deg, rgba(140,175,210,0.06) 0%, rgba(140,175,210,0) 90%)',
                } : undefined}
              >
                {isSelected && (
                  <div className="absolute left-0 top-0 bottom-0 w-px bg-[#9ab4ce]" />
                )}
                <div className={'flex items-start justify-between gap-3 ' + (isSelected ? 'pl-3' : '')}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full" style={{ background: tierDot(h.threatTier) }} />
                      <span className="text-[#dde3ea] text-[13px] font-medium truncate tracking-tight">{h.name}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5e6773]">{h.region}</div>
                    <div className="mt-3 flex items-end gap-5 tabular-nums">
                      <div>
                        <div className="text-[9.5px] text-[#5e6773] tracking-[0.08em] uppercase">Attention</div>
                        <div className="text-[#eaf0f6] text-[20px] font-extralight leading-none mt-1">{formatScore(h.attentionScore)}</div>
                      </div>
                      <div>
                        <div className="text-[9.5px] text-[#5e6773] tracking-[0.08em] uppercase">Δ 24h</div>
                        <div className="text-[#9ab4ce] text-[20px] font-extralight leading-none mt-1">{formatDelta(h.delta)}</div>
                      </div>
                      <div>
                        <div className="text-[9.5px] text-[#5e6773] tracking-[0.08em] uppercase">Corr</div>
                        <div className="text-[#b8c2cf] text-[20px] font-extralight leading-none mt-1">{formatShare(h.confidence)}</div>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 pt-1 max-lg:pt-9">
                    <MiniSparkline data={h.trend} stroke={h.color} />
                  </div>
                </div>
              </button>
              <button
                data-testid={`bookmark-card-${h.id}`}
                onClick={(e) => { e.stopPropagation(); toggleBookmark(h.id); }}
                aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark hotspot'}
                className={
                  'absolute top-3 max-lg:top-1 right-0 z-10 w-6 h-6 max-lg:w-11 max-lg:h-11 flex items-center justify-center text-[11px] transition-colors ' +
                  (bookmarked
                    ? 'text-[#9ab4ce]'
                    : 'text-[#2d3540] hover:text-[#7a8290]')
                }
              >
                {bookmarked ? '★' : '☆'}
              </button>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
