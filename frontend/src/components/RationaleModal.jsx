import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogPortal } from './ui/dialog';
import { formatDelta } from '../lib/format';

export default function RationaleModal({ open, onClose, hotspot, intel }) {
  const visible = Boolean(open && hotspot && intel);
  const returnFocusTo = useRef(null);

  // Radix handles Escape, outside clicks and the focus trap. There is no
  // DialogTrigger, so remember the opener and give focus back to it ourselves.
  const rememberOpener = () => {
    returnFocusTo.current = document.activeElement;
  };
  const restoreFocus = (e) => {
    e.preventDefault();
    returnFocusTo.current?.focus();
  };

  return (
    <Dialog open={visible} onOpenChange={(next) => !next && onClose()}>
      <AnimatePresence>
        {visible && (
          <DialogPortal key="rationale" forceMount>
            <DialogPrimitive.Overlay forceMount asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="fixed inset-0 z-[80] flex items-center justify-center px-6"
                data-testid="rationale-modal"
              >
                <div className="absolute inset-0 bg-[#0e0c08]/85 backdrop-blur-[2px]" />
                <DialogPrimitive.Content
                  forceMount
                  asChild
                  aria-describedby={undefined}
                  onOpenAutoFocus={rememberOpener}
                  onCloseAutoFocus={restoreFocus}
                >
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                    className="relative w-[min(820px,94vw)] max-h-[86vh] overflow-y-auto border border-[rgba(221,227,234,0.10)] bg-[#161b22] shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
                  >
                      <div className="px-7 py-5 border-b border-[rgba(221,227,234,0.06)] flex items-center justify-between">
                        <div>
                          <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Confidence rationale</div>
                          <DialogPrimitive.Title className="mt-1 text-[#e8e2d5] text-[20px] font-light">{hotspot.name}</DialogPrimitive.Title>
                        </div>
                        <button
                          data-testid="rationale-close"
                          onClick={onClose}
                          className="text-[11px] px-2.5 py-1 border border-[rgba(221,227,234,0.10)] text-[#5e6773] hover:text-[#b8c2cf] hover:border-[rgba(221,227,234,0.18)] transition-colors"
                        >
                          Close
                        </button>
                      </div>

                      <div className="p-7 grid md:grid-cols-2 gap-10">
                        <section>
                          <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase mb-4">Methodology — why this confidence</div>
                          <ul className="space-y-3">
                            {(intel.extended_rationale || []).map((r, i) => (
                              <motion.li
                                key={`ext-${i}-${r.slice(0, 24)}`}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.05 * i }}
                                className="flex gap-3"
                              >
                                <span className="text-[11px] text-[#3e4753] tabular-nums pt-0.5">{(i + 1).toString().padStart(2, '0')}</span>
                                <span className="text-[#b8c2cf] text-[13px] leading-relaxed">{r}</span>
                              </motion.li>
                            ))}
                          </ul>

                          <div className="mt-8 text-[10px] text-[#5e6773] tracking-[0.1em] uppercase mb-3">Signal weighting</div>
                          <div className="space-y-3">
                            {(hotspot.sources || []).map((s, i) => (
                              <motion.div
                                key={s.name}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.04 * i + 0.15 }}
                              >
                                <div className="flex items-center justify-between text-[12px]">
                                  <span className="text-[#8a93a0]">{s.name}</span>
                                  <span className="text-[#b8c2cf] tabular-nums">{s.value}{s.unit}</span>
                                </div>
                                <div className="mt-1.5 h-[2px] w-full bg-[rgba(221,227,234,0.05)] overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${s.value}%` }}
                                    transition={{ duration: 0.8, delay: 0.05 * i, ease: 'easeOut' }}
                                    className="h-full"
                                    style={{ background: s.accent }}
                                  />
                                </div>
                              </motion.div>
                            ))}
                          </div>
                        </section>

                        <section>
                          <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase mb-4">Historical analogs</div>
                          <ul className="space-y-3">
                            {(intel.historical_analogs || []).map((r, i) => (
                              <motion.li
                                key={`hist-${i}-${r.slice(0, 24)}`}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.05 * i }}
                                className="flex gap-3"
                              >
                                <span className="shrink-0 mt-1.5 w-1 h-1 rounded-full bg-[#9ab4ce]" />
                                <span className="text-[#b8c2cf] text-[13px] leading-relaxed">{r}</span>
                              </motion.li>
                            ))}
                          </ul>

                          <div className="mt-8 p-5 border border-[rgba(221,227,234,0.08)] bg-[#1a2029]">
                            <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Composite score</div>
                            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                              <span className="text-[#e8e2d5] text-[30px] font-extralight tracking-tight">{hotspot.attentionScore.toFixed(1)}</span>
                              <span className="text-[#9ab4ce] text-[13px]">{formatDelta(hotspot.delta)}</span>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#7a8290]">
                              <span>Conf {Math.round(hotspot.confidence * 100)}%</span>
                              <span className="text-[#3e4753]">·</span>
                              <span>{hotspot.threatTier.charAt(0) + hotspot.threatTier.slice(1).toLowerCase()}</span>
                              <span className="text-[#3e4753]">·</span>
                              <span>Model {(intel.model || 'static').toLowerCase()}</span>
                            </div>
                          </div>

                          <div className="mt-5 text-[11px] text-[#5e6773] leading-relaxed">
                            Sentinel outputs are anomaly-detection signals and attention-flow descriptions, not predictions of kinetic events. Analyst judgement is required for downstream interpretation.
                          </div>
                        </section>
                      </div>
                  </motion.div>
                </DialogPrimitive.Content>
              </motion.div>
            </DialogPrimitive.Overlay>
          </DialogPortal>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
