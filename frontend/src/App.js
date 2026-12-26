import React, { Suspense, lazy, useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import '@/App.css';

import SplashScreen from './components/SplashScreen';
import TopNav from './components/TopNav';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import AlertTicker from './components/AlertTicker';
import ViewBoundary from './components/ViewBoundary';
import NarrowBar from './components/NarrowBar';
import { useViewport } from './lib/layout';
import { hasBooted, markBooted } from './lib/session';

// The heavy views (three.js, force graphs, charts) are split out of the first load.
const loadGlobeView = () => import('./components/GlobeView');
const GlobeView = lazy(loadGlobeView);
const HotspotDetail = lazy(() => import('./components/HotspotDetail'));
const SignalNetwork = lazy(() => import('./components/SignalNetwork'));
const TemporalAnalysis = lazy(() => import('./components/TemporalAnalysis'));
const Drawer = lazy(() => import('./components/Drawer')); // narrow screens only

const viewLoading = (
  <div className="w-full h-full flex items-center justify-center text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">
    Loading view
  </div>
);

function App() {
  const [booted, setBooted] = useState(hasBooted);
  const [tab, setTab] = useState('globe');
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [focusKey, setFocusKey] = useState(0);
  const { viewport, narrow, detail } = useViewport();
  const [drawer, setDrawer] = useState(null); // 'overview' | 'hotspots' on narrow screens

  const finishBoot = useCallback(() => {
    markBooted();
    setBooted(true);
  }, []);

  // Fetch the first view while the splash is playing.
  useEffect(() => {
    loadGlobeView().catch(() => {}); // the view's own boundary reports a failure
  }, []);

  const handleSelect = useCallback((id) => {
    setSelectedHotspot(id);
    setFocusKey((k) => k + 1);
    setDrawer(null);
  }, []);

  // A drawer only belongs to the narrow globe view.
  useEffect(() => {
    setDrawer(null);
  }, [narrow, tab]);

  const detailSheetOpen = Boolean(detail.sheet && selectedHotspot);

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
        {!booted && <SplashScreen onComplete={finishBoot} />}
      </AnimatePresence>

      {booted && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="h-screen h-dvh w-full flex flex-col text-[#dde3ea] relative"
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
                className={`flex flex-1 min-w-0 relative ${narrow ? 'flex-col' : ''}`}
              >
                {!narrow && <LeftPanel />}
                <div className="flex-1 min-w-0 min-h-0 relative">
                  <ViewBoundary>
                    <Suspense fallback={viewLoading}>
                      <GlobeView
                        selectedId={selectedHotspot}
                        focusKey={focusKey}
                        onSelect={handleSelect}
                        coveredRight={selectedHotspot ? detail.inset : 0}
                        coveredBottom={detailSheetOpen ? detail.coveredBottom : 0}
                      />
                    </Suspense>
                  </ViewBoundary>
                </div>
                <ViewBoundary>
                  <Suspense fallback={null}>
                    <HotspotDetail
                      hotspotId={selectedHotspot}
                      layout={detail}
                      onClose={() => setSelectedHotspot(null)}
                    />
                  </Suspense>
                </ViewBoundary>
                {!narrow && <RightPanel onSelect={handleSelect} selectedId={selectedHotspot} />}
                {narrow && !detailSheetOpen && (
                  <NarrowBar
                    showIndex={viewport === 'phone'}
                    onOverview={() => setDrawer('overview')}
                    onHotspots={() => setDrawer('hotspots')}
                  />
                )}
                {narrow && (
                  <ViewBoundary>
                    <Suspense fallback={null}>
                      <>
                        <Drawer
                          open={drawer === 'overview'}
                          side={viewport === 'phone' ? 'bottom' : 'left'}
                          title="Overview"
                          onClose={() => setDrawer(null)}
                        >
                          <LeftPanel className="w-full flex-1 min-h-0" />
                        </Drawer>
                        <Drawer
                          open={drawer === 'hotspots'}
                          side={viewport === 'phone' ? 'bottom' : 'right'}
                          title="Hotspots"
                          onClose={() => setDrawer(null)}
                        >
                          <RightPanel className="w-full flex-1 min-h-0" onSelect={handleSelect} selectedId={selectedHotspot} />
                        </Drawer>
                      </>
                    </Suspense>
                  </ViewBoundary>
                )}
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
                <ViewBoundary>
                  <Suspense fallback={viewLoading}>
                    <SignalNetwork />
                  </Suspense>
                </ViewBoundary>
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
                <ViewBoundary>
                  <Suspense fallback={viewLoading}>
                    <TemporalAnalysis />
                  </Suspense>
                </ViewBoundary>
              </motion.div>
            )}
          </div>

          {/* Footer status bar — embedded */}
          <div className="hidden lg:flex items-center justify-between px-6 h-9 border-t border-[rgba(221,227,234,0.05)] panel-surface text-[11px] text-[#5e6773] relative z-30">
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
