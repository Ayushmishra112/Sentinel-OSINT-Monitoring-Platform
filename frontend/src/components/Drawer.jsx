import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogPortal } from './ui/dialog';

// Where each drawer sits and where it slides in from.
const SIDES = {
  bottom: { className: 'inset-x-0 bottom-0 h-[72%] rounded-t-xl border-t', from: { y: '100%' } },
  left: { className: 'inset-y-0 left-0 w-[320px] max-w-[90vw] border-r', from: { x: '-100%' } },
  right: { className: 'inset-y-0 right-0 w-[360px] max-w-[90vw] border-l', from: { x: '100%' } },
};

// A modal panel for narrow screens. Radix handles Escape, outside taps and the
// focus trap; focus goes back to whatever opened the drawer.
export default function Drawer({ open, side, title, onClose, children }) {
  const returnFocusTo = useRef(null);
  const { className, from } = SIDES[side];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AnimatePresence>
        {open && (
          <DialogPortal key="drawer" forceMount>
            <DialogPrimitive.Overlay forceMount asChild>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[70] bg-[#0a0d11]/60"
              />
            </DialogPrimitive.Overlay>
            <DialogPrimitive.Content
              forceMount
              asChild
              aria-describedby={undefined}
              onOpenAutoFocus={() => {
                returnFocusTo.current = document.activeElement;
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                returnFocusTo.current?.focus();
              }}
            >
              <motion.div
                initial={from}
                animate={{ x: 0, y: 0 }}
                exit={from}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className={`fixed z-[75] flex flex-col bg-[#10141a] border-[rgba(221,227,234,0.10)] ${className}`}
                data-testid="drawer"
              >
                {side === 'bottom' && <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#232a34]" />}
                <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
                <div className="flex justify-end px-4 pt-2 shrink-0">
                  <button
                    type="button"
                    data-testid="close-drawer"
                    onClick={onClose}
                    className="h-11 px-4 text-[13px] border border-[rgba(221,227,234,0.10)] text-[#a9b2be]"
                  >
                    Close
                  </button>
                </div>
                {children}
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPortal>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
