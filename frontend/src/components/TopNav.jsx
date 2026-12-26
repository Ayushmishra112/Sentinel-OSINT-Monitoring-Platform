import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

// Shown on every view and screen size: nothing here is a live reading.
const SampleBadge = () => (
  <span data-testid="sample-badge" className="border border-[rgba(196,120,102,0.55)] text-[#d99b8c] px-2 py-0.5 text-[11px] whitespace-nowrap">
    Sample data
  </span>
);

export default function TopNav({ active, onChange }) {
  const tabs = [
    { id: 'globe', label: 'Global View', short: 'Global' },
    { id: 'network', label: 'Signal Network', short: 'Network' },
    { id: 'temporal', label: 'Temporal Analysis', short: 'Temporal' },
  ];

  const [time, setTime] = useState(() => new Date().toISOString().slice(11, 19));
  useEffect(() => {
    const i = setInterval(() => setTime(new Date().toISOString().slice(11, 19)), 1000);
    return () => clearInterval(i);
  }, []);

  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between md:h-12 md:px-4 lg:px-6 border-b border-[rgba(221,227,234,0.05)] panel-surface relative z-30" data-testid="top-nav">
      <div className="flex items-center justify-between gap-3 h-11 px-4 md:h-auto md:px-0">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-1.5 rounded-full bg-[#9ab4ce] data-pulse" />
          <span className="text-[#dde3ea] text-[14px] font-medium tracking-tight">Sentinel</span>
          <span className="hidden lg:inline text-[10px] text-[#7e95ab] tracking-[0.18em] uppercase ml-1">Intelligence Grid</span>
        </div>
        <div className="md:hidden flex items-center gap-3">
          <SampleBadge />
          <span className="text-[12px] text-[#848e9b] tabular-nums">{time} UTC</span>
        </div>
      </div>

      <div className="flex md:gap-7">
        {tabs.map((t) => {
          const isActive = active === t.id;
          return (
            <button
              key={t.id}
              data-testid={`tab-${t.id}`}
              onClick={() => onChange(t.id)}
              className="relative h-11 md:h-12 flex flex-1 md:flex-none items-center justify-center text-[13px] transition-colors"
            >
              <span className={isActive ? 'text-[#dde3ea]' : 'text-[#5e6773] hover:text-[#c4ccd6]'}>
                <span className="md:hidden">{t.short}</span>
                <span className="hidden md:inline">{t.label}</span>
              </span>
              {isActive && (
                <motion.div
                  layoutId="nav-underline"
                  className="absolute -bottom-px left-0 right-0 h-px bg-[#9ab4ce]"
                  transition={{ type: 'tween', duration: 0.25, ease: 'easeOut' }}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="hidden md:flex items-center gap-5 text-[11px] text-[#5e6773] tabular-nums">
        <SampleBadge />
        <span className="text-[#8a93a0]">{time} UTC</span>
      </div>
    </div>
  );
}
