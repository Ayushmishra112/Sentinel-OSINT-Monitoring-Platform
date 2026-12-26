// The app runs on sample data. Screens must say so, and must not claim things
// that nothing measures.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import TopNav from './TopNav';
import LeftPanel from './LeftPanel';
import NarrowBar from './NarrowBar';
import { DashboardContext } from '../lib/data/dashboard';
import { sampleDashboard } from '../lib/data/sampleDashboard';
import { HOTSPOTS } from '../data/hotspots';
import { INTEL_SUMMARIES, SYSTEM_ALERTS } from '../data/intelSummaries';
import { STARTUP_SEQUENCE } from '../data/systemMetrics';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const textOf = (element) => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(<DashboardContext.Provider value={sampleDashboard}>{element}</DashboardContext.Provider>));
  const text = host.textContent;
  act(() => root.unmount());
  host.remove();
  return text;
};

const INVENTED = /σ|analog|of last \d|sensors|uplink|latency|classified|authenticat|precursor|episodes/i;

test('the top bar always says the data is sample data', () => {
  const text = textOf(<TopNav active="globe" onChange={() => {}} state={{ data: sampleDashboard, error: null }} />);
  expect(text).toContain('Sample data');
  expect(text).not.toMatch(INVENTED);
});

test('the overview shows only figures that come from the sample hotspots', () => {
  const text = textOf(<LeftPanel />);
  expect(text).not.toMatch(INVENTED);
  expect(text).not.toContain('Monitored regions');
  expect(text).toContain('Sample hotspots');
});

test('the narrow overview bar makes no measured claim', () => {
  const text = textOf(<NarrowBar showIndex onOverview={() => {}} onHotspots={() => {}} />);
  expect(text).not.toMatch(INVENTED);
  expect(text).toContain('Sample');
});

test('prewritten summaries, alerts and loading steps make no invented claims', () => {
  HOTSPOTS.forEach((h) => expect(INTEL_SUMMARIES[h.id]).toBeDefined());
  const text = JSON.stringify([INTEL_SUMMARIES, SYSTEM_ALERTS, STARTUP_SEQUENCE]);
  expect(text).not.toMatch(INVENTED);
  expect(text).not.toMatch(/\d+ (minutes|hours)\b|~\d/i);
});
