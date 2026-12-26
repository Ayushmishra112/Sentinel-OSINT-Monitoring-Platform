import React from 'react';
import { motion } from 'framer-motion';
import { useDashboard } from '../lib/data/dashboard';

const tierStyle = (tier) => {
  switch (tier) {
    case 'CRITICAL': return { dot: '#c47866', label: 'Critical' };
    case 'ELEVATED': return { dot: '#9ab4ce', label: 'Elevated' };
    case 'GUARDED': return { dot: '#7a8595', label: 'Guarded' };
    default: return { dot: '#7c92a8', label: 'Info' };
  }
};

export default function AlertTicker() {
  const { alerts } = useDashboard();
  if (!alerts.length) return null;
  const stream = [...alerts, ...alerts];
  return (
    <div className="relative w-full overflow-hidden border-b border-[rgba(221,227,234,0.05)] panel-surface" data-testid="alert-ticker">
      <div className="absolute left-0 top-0 bottom-0 w-8 lg:w-32 z-10 pointer-events-none" style={{
        background: 'linear-gradient(90deg, rgba(16,20,26,0.96) 0%, rgba(16,20,26,0) 100%)',
      }} />
      <div className="absolute right-0 top-0 bottom-0 w-8 lg:w-32 z-10 pointer-events-none" style={{
        background: 'linear-gradient(270deg, rgba(16,20,26,0.96) 0%, rgba(16,20,26,0) 100%)',
      }} />
      <motion.div
        className="flex gap-10 py-2 whitespace-nowrap"
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 90, ease: 'linear', repeat: Infinity }}
      >
        {stream.map((a, i) => {
          const s = tierStyle(a.tier);
          return (
            <div key={`${a.id}-${i}`} className="flex items-center gap-2.5 text-[11.5px]">
              <span className="w-1 h-1 rounded-full" style={{ background: s.dot }} />
              <span className="text-[#5e6773] tracking-[0.06em] uppercase">{s.label}</span>
              <span className="text-[#b8c2cf]">{a.text}</span>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
