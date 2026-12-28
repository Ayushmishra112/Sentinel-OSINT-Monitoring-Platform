import React from 'react';
import { motion } from 'framer-motion';
import AnimatedCounter from './AnimatedCounter';
import { SYSTEM_METRICS } from '../data/systemMetrics';
import { HOTSPOTS } from '../data/hotspots';

const tierDot = (t) => {
  switch (t) {
    case 'CRITICAL': return '#c47866';
    case 'ELEVATED': return '#9ab4ce';
    case 'GUARDED': return '#7a8595';
    default: return '#7c92a8';
  }
};

const Stat = ({ label, value, suffix, decimals = 0, delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 4 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.55, ease: 'easeOut' }}
    className="py-3"
  >
    <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">{label}</div>
    <div className="mt-1.5 text-[24px] font-extralight text-[#dde3ea] tabular-nums tracking-tight leading-none">
      <AnimatedCounter value={value} decimals={decimals} suffix={suffix || ''} />
    </div>
  </motion.div>
);

export default function LeftPanel({ className = 'h-full w-[240px] xl:w-[300px] shrink-0 border-r' }) {
  const elevated = HOTSPOTS.filter((h) => h.threatTier === 'ELEVATED' || h.threatTier === 'CRITICAL').length;
  return (
    <div
      className={`${className} panel-surface border-[rgba(221,227,234,0.04)] px-6 py-7 flex flex-col gap-7 overflow-y-auto relative`}
      data-testid="left-panel"
    >
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#7e95ab] tracking-[0.12em] uppercase">01</span>
          <span className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Overview</span>
        </div>
        <h2 className="mt-3 text-[16px] text-[#dde3ea] font-light tracking-tight">Global Attention Index</h2>
        <p className="mt-2 text-[12px] text-[#5e6773] leading-relaxed">
          Aggregate signal of collective attention shifts and anomaly density across monitored regions.
        </p>
      </div>

      {/* Composite index — HERO number */}
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="relative"
      >
        <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Composite Index</div>
        <div className="mt-2 flex items-baseline gap-3">
          <AnimatedCounter
            value={SYSTEM_METRICS.attentionIndex}
            decimals={1}
            className="text-[56px] font-extralight text-[#eaf0f6] tabular-nums tracking-[-0.02em] leading-none"
          />
          <span className="text-[13px] text-[#9ab4ce] tabular-nums tracking-tight pb-1">+4.2σ</span>
        </div>
        <div className="mt-4 flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5 text-[#b8c2cf]">
            <span className="w-1 h-1 rounded-full bg-[#9ab4ce] data-pulse" />
            Elevated
          </span>
          <span className="text-[#222a35]">·</span>
          <span className="flex items-center gap-1.5 text-[#7a8290]">
            <span className="w-1 h-1 rounded-full bg-[#7c9b8e]" />
            Nominal
          </span>
        </div>
        {/* hairline below hero */}
        <div className="mt-5 h-px w-full" style={{
          background: 'linear-gradient(90deg, rgba(221,227,234,0.18) 0%, rgba(221,227,234,0) 100%)',
        }} />
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 -mt-2">
        <Stat label="Active anomalies" value={SYSTEM_METRICS.activeAnomalies} delay={0.05} />
        <Stat label="Monitored regions" value={SYSTEM_METRICS.monitoredRegions} delay={0.1} />
        <Stat label="Sensors online" value={SYSTEM_METRICS.sensorsOnline} delay={0.15} />
        <Stat label="Collection latency" value={SYSTEM_METRICS.collectionLatencyMs} suffix=" ms" delay={0.2} />
      </div>

      {/* Threat tiers list */}
      <div>
        <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase mb-3">Region Threat Tiers</div>
        <div className="space-y-2.5">
          {HOTSPOTS.map((h, i) => (
            <motion.div
              key={h.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.04 * i, duration: 0.45 }}
              className="flex items-center text-[12px]"
            >
              <span className="w-1 h-1 rounded-full mr-3" style={{ background: tierDot(h.threatTier) }} />
              <span className="text-[#b8c2cf] flex-1 truncate">{h.name}</span>
              <span className="text-[10px] text-[#5e6773] tracking-[0.08em] uppercase tabular-nums">
                {h.threatTier.charAt(0) + h.threatTier.slice(1).toLowerCase()}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Footer meta — quiet system info */}
      <div className="mt-auto pt-5 border-t border-[rgba(221,227,234,0.05)] text-[11px] text-[#5e6773] space-y-1.5">
        <div className="flex justify-between">
          <span className="tracking-[0.06em] uppercase text-[10px]">Grid</span>
          <span className="text-[#8a93a0] tabular-nums">{SYSTEM_METRICS.grid}</span>
        </div>
        <div className="flex justify-between tabular-nums">
          <span>Uplink latency</span>
          <span>{SYSTEM_METRICS.uplinkLatency} ms</span>
        </div>
        <div className="flex justify-between tabular-nums">
          <span>Elevated+ regions</span>
          <span>{elevated}</span>
        </div>
      </div>
    </div>
  );
}
