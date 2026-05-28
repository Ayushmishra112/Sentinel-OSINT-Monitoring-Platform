import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export default function TopNav({ active, onChange }) {
  const tabs = [
    { id: 'globe', label: 'Global View' },
    { id: 'network', label: 'Signal Network' },
    { id: 'temporal', label: 'Temporal Analysis' },
  ];

  const [time, setTime] = useState(() => new Date().toISOString().slice(11, 19));
  useEffect(() => {
    const i = setInterval(() => setTime(new Date().toISOString().slice(11, 19)), 1000);
    return () => clearInterval(i);
  }, []);

  return (
    <div className="flex items-center justify-between px-6 h-12 border-b border-[rgba(221,227,234,0.05)] panel-surface relative z-30" data-testid="top-nav">
      <div className="flex items-center gap-3">
        <div className="w-1.5 h-1.5 rounded-full bg-[#9ab4ce] data-pulse" />
        <span className="text-[#dde3ea] text-[14px] font-medium tracking-tight">Sentinel</span>
        <span className="text-[10px] text-[#7e95ab] tracking-[0.18em] uppercase ml-1">Intelligence Grid</span>
      </div>

      <div className="flex items-center gap-7">
        {tabs.map((t) => {
          const isActive = active === t.id;
          return (
            <button
              key={t.id}
              data-testid={`tab-${t.id}`}
              onClick={() => onChange(t.id)}
              className="relative h-12 flex items-center text-[13px] transition-colors"
            >
              <span className={isActive ? 'text-[#dde3ea]' : 'text-[#5e6773] hover:text-[#c4ccd6]'}>
                {t.label}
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

      <div className="flex items-center gap-5 text-[11px] text-[#5e6773] tabular-nums">
        <div className="flex items-center gap-2">
          <span className="w-1 h-1 rounded-full bg-[#7c9b8e]" />
          <span>Uplink stable</span>
        </div>
        <span className="text-[#8a93a0]">{time} UTC</span>
      </div>
    </div>
  );
}
