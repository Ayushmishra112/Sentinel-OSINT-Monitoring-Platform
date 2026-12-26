import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { STARTUP_SEQUENCE } from '../data/systemMetrics';

export default function SplashScreen({ onComplete }) {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const done = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Runs once, whether the sequence ends on its own or is skipped.
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onCompleteRef.current?.();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (['Escape', 'Enter', ' '].includes(e.key)) finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  useEffect(() => {
    let elapsed = 0;
    const total = STARTUP_SEQUENCE.reduce((a, b) => a + b.ms, 0);
    const timers = [];
    STARTUP_SEQUENCE.forEach((s, idx) => {
      elapsed += s.ms;
      timers.push(
        setTimeout(() => {
          setStep(idx + 1);
          setProgress(Math.min(100, Math.round((elapsed / total) * 100)));
        }, elapsed)
      );
    });
    timers.push(setTimeout(finish, total + 350));
    return () => timers.forEach(clearTimeout);
  }, [finish]);

  return (
    <div className="fixed inset-0 z-[100] bg-[#0a0d11] overflow-hidden" data-testid="splash-screen" onClick={finish}>
      {/* Atmospheric backwash — cool ice-blue, drifting */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          'radial-gradient(ellipse 65% 55% at 50% 52%, rgba(140,175,210,0.13) 0%, rgba(95,130,170,0.06) 25%, rgba(10,13,17,0) 65%)',
      }} />
      {/* horizon dim */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, transparent 22%, transparent 78%, rgba(0,0,0,0.55) 100%)',
      }} />
      {/* starfield */}
      <div className="absolute inset-0 starfield pointer-events-none" />
      {/* vignette via CSS in App.css will not apply here — use inline */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(ellipse 80% 70% at 50% 55%, transparent 30%, rgba(0,0,0,0.55) 100%)',
      }} />

      <div className="relative h-full w-full flex flex-col items-center justify-center px-8">
        {/* corner marks */}
        <div className="absolute top-7 left-7 text-[11px] text-[#5e6773] space-y-0.5">
          <div className="tracking-[0.1em] uppercase text-[#7e95ab]">Sentinel</div>
          <div>Global Intelligence Grid</div>
        </div>
        <div className="absolute top-7 right-7 text-[11px] text-[#5e6773] text-right tabular-nums space-y-0.5">
          <div className="tracking-[0.1em] uppercase">Internal Use</div>
          <div>v3.1.7 · Build 24.11.Δ</div>
        </div>

        {/* brand — large, authoritative */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.0, ease: 'easeOut' }}
          className="text-center mb-3"
        >
          <div className="text-[#dde3ea] text-[56px] font-extralight tracking-[-0.01em] leading-none">Sentinel</div>
          <div className="mt-3 text-[10px] text-[#7e95ab] tracking-[0.32em] uppercase">Intelligence Grid</div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.8 }}
          className="text-[12px] text-[#5e6773] mb-14 tracking-[0.02em] text-center max-w-md leading-relaxed"
        >
          Initializing global attention monitoring environment.<br/>
          <span className="text-[#3e4753]">Aggregating multi-discipline anomaly signals.</span>
        </motion.div>

        {/* progress bar */}
        <div className="w-[min(540px,92vw)]">
          <div className="flex justify-between text-[11px] text-[#5e6773] mb-2.5 tabular-nums">
            <span className="tracking-[0.08em] uppercase">Boot Sequence</span>
            <span>{progress}%</span>
          </div>
          <div className="h-[2px] w-full bg-[rgba(221,227,234,0.05)] overflow-hidden relative">
            <motion.div
              className="h-full bg-gradient-to-r from-[#7e95ab] to-[#9ab4ce]"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>

          <div className="mt-8 space-y-1.5 text-[12px]">
            {STARTUP_SEQUENCE.map((item, i) => {
              const state = i < step ? 'ok' : i === step ? 'live' : 'pending';
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: i <= step ? 1 : 0.22 }}
                  transition={{ duration: 0.35 }}
                  className="flex items-center gap-3"
                >
                  <span className={
                    'w-1 h-1 rounded-full ' +
                    (state === 'ok' ? 'bg-[#7c9b8e]' :
                     state === 'live' ? 'bg-[#9ab4ce] data-pulse' :
                     'bg-[#222a35]')
                  } />
                  <span className={
                    state === 'ok' ? 'text-[#8a93a0]' :
                    state === 'live' ? 'text-[#dde3ea]' : 'text-[#3e4753]'
                  }>
                    {item.label}
                  </span>
                  <span className="ml-auto text-[10px] tracking-[0.08em] uppercase text-[#4d5562] tabular-nums">
                    {state === 'ok' ? 'OK' : state === 'live' ? 'Run' : '—'}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          data-testid="splash-skip"
          onClick={finish}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 text-[11px] px-2.5 py-1 border border-[rgba(221,227,234,0.10)] text-[#5e6773] hover:text-[#b8c2cf] hover:border-[rgba(221,227,234,0.18)] transition-colors tracking-[0.04em]"
        >
          Skip intro
        </button>

        <div className="hidden md:block absolute bottom-7 left-7 text-[11px] text-[#5e6773] tabular-nums tracking-[0.04em]">
          GRID-LINK Secure · Node 04 · LAT 0.000 · LON 0.000
        </div>
        <div className="hidden md:block absolute bottom-7 right-7 text-[11px] text-[#5e6773] tracking-[0.04em]">
          Authorised personnel only
        </div>
      </div>
    </div>
  );
}
