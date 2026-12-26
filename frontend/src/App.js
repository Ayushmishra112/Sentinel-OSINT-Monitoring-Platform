import React, { useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import '@/App.css';

import SplashScreen from './components/SplashScreen';
import TopNav from './components/TopNav';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import GlobeView from './components/GlobeView';
import SignalNetwork from './components/SignalNetwork';
import TemporalAnalysis from './components/TemporalAnalysis';
import HotspotDetail from './components/HotspotDetail';
import AlertTicker from './components/AlertTicker';
import { useDetailLayout } from './lib/layout';

function App() {
  const [booted, setBooted] = useState(false);
  const [tab, setTab] = useState('globe');
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [focusKey, setFocusKey] = useState(0);
  const detail = useDetailLayout();

  const handleSelect = useCallback((id) => {
    setSelectedHotspot(id);
    setFocusKey((k) => k + 1);
  }, []);

  return (
    <div className="App">
      {/* Cinematic background system — layered atmosphere */}
      <div className="fixed inset-0 -z-10 bg-[#0a0d11]" />
      {/* Sun-like ambient backwash, anchored behind globe area */}
      <div className="fixed inset-0 -z-10 pointer-events-none" style={{
        background:
          'radial-gradient(ellipse 78% 66% at 50% 58%, rgba(140,175,210,0.10) 0%, rgba(95,130,170,0.05) 22%, rgba(10,13,17,0) 60%)',
      }} />
      {/* Subtle horizon dim — top + bottom */}
      <div className="fixed inset-0 -z-10 pointer-events-none" style={{
        background:
          'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, transparent 16%, transparent 78%, rgba(0,0,0,0.6) 100%)',
      }} />
      {/* Starfield */}
      <div className="fixed inset-0 -z-10 starfield" />
      {/* Faint cool horizon band, behind everything */}
      <div className="fixed inset-x-0 top-1/2 -translate-y-1/2 h-[60vh] -z-10 pointer-events-none" style={{
        background:
          'radial-gradient(ellipse 70% 100% at 50% 50%, rgba(95,130,170,0.05) 0%, transparent 70%)',
        filter: 'blur(28px)',
      }} />

      <AnimatePresence>
        {!booted && <SplashScreen onComplete={() => setBooted(true)} />}
      </AnimatePresence>

      {booted && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="h-screen w-screen flex flex-col text-[#dde3ea] relative"
        >
          <TopNav active={tab} onChange={(t) => setTab(t)} />
          <AlertTicker />

          <div className="flex-1 flex relative overflow-hidden">
            {tab === 'globe' && (
              <motion.div
                key="globe-shell"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="flex flex-1 min-w-0 relative"
              >
                <LeftPanel />
                <div className="flex-1 min-w-0 relative">
                  <GlobeView
                    selectedId={selectedHotspot}
                    focusKey={focusKey}
                    onSelect={handleSelect}
                    coveredRight={selectedHotspot ? detail.inset : 0}
                  />
                </div>
                <HotspotDetail
                  hotspotId={selectedHotspot}
                  layout={detail}
                  onClose={() => setSelectedHotspot(null)}
                />
                <RightPanel onSelect={handleSelect} selectedId={selectedHotspot} />
              </motion.div>
            )}

            {tab === 'network' && (
              <motion.div
                key="network-shell"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="flex-1 min-w-0"
              >
                <SignalNetwork />
              </motion.div>
            )}

            {tab === 'temporal' && (
              <motion.div
                key="temporal-shell"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="flex-1 min-w-0"
              >
                <TemporalAnalysis />
              </motion.div>
            )}
          </div>

          {/* Footer status bar — embedded */}
          <div className="flex items-center justify-between px-6 h-9 border-t border-[rgba(221,227,234,0.05)] panel-surface text-[11px] text-[#5e6773] relative z-30">
            <div className="flex items-center gap-6">
              <span className="text-[#8a93a0]">Sentinel</span>
              <span>v3.1.7</span>
              <span>Node 04</span>
              <span className="flex items-center gap-1.5">
                <span className="w-1 h-1 rounded-full bg-[#7c9b8e] data-pulse" />
                Ops nominal
              </span>
            </div>
            <div className="flex items-center gap-6 tabular-nums">
              <span>Uplink 18ms</span>
              <span>Queue 0</span>
              <span className="text-[#7e95ab] tracking-[0.08em] uppercase text-[10px]">Internal Use · Classified</span>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default App;
