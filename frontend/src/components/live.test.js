// The screens with real-data replies, including the parts that are still empty.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import TopNav from './TopNav';
import LeftPanel from './LeftPanel';
import RightPanel from './RightPanel';
import NarrowBar from './NarrowBar';
import AlertTicker from './AlertTicker';
import DataGate from './DataGate';
import SourcesView from './SourcesView';
import SourceCredit from './SourceCredit';
import { DashboardContext } from '../lib/data/dashboard';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const quiet = (id, name) => ({
  id, name, region: 'x', lat: 0, lng: 0, color: '#5e6773', attentionScore: null, delta: null, confidence: null,
  threatTier: 'UNKNOWN', tags: [], sources: [], trend: [], timeline: [], summary: null,
});
const empty = {
  mode: 'live', updatedAt: null, stale: false, overview: { index: null, level: 'UNKNOWN' },
  hotspots: [quiet('red-sea', 'Red Sea'), quiet('ukraine', 'Ukraine Corridor')], arcs: [], alerts: [], sources: [],
};

function render(element, dashboard = empty) {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(<DashboardContext.Provider value={dashboard}>{element}</DashboardContext.Provider>));
  const done = () => { act(() => root.unmount()); host.remove(); };
  return { host, text: host.textContent, done };
}

test('nothing collected yet shows dashes, not zeros or sample labels', () => {
  const view = render(<><LeftPanel /><RightPanel onSelect={() => {}} /><NarrowBar showIndex onOverview={() => {}} onHotspots={() => {}} /></>);
  expect(view.text).toContain('—');
  expect(view.text).toContain('No data');
  expect(view.text).not.toMatch(/sample|made-up|NaN|null|undefined/i);
  view.done();
});

test('the alert ticker is left out when there are no alerts', () => {
  const view = render(<AlertTicker />);
  expect(view.host.querySelector('[data-testid="alert-ticker"]')).toBeNull();
  view.done();
});

test.each([
  [{ data: empty, error: null }, 'nothing collected yet'],
  [{ data: { ...empty, updatedAt: '2026-12-26T10:05:00+00:00' }, error: null }, 'Live · 10:05 UTC'],
  [{ data: { ...empty, updatedAt: '2026-12-26T10:05:00+00:00', stale: true }, error: null }, 'Out of date'],
  [{ data: { ...empty }, error: new Error('down') }, 'Out of date'],
  [{ data: null, error: new Error('down') }, 'No connection'],
  [{ data: null, error: null }, 'Loading'],
])('the top bar states how good the data is (%#)', (state, words) => {
  const view = render(<TopNav active="globe" onChange={() => {}} state={state} />);
  expect(view.host.querySelector('[data-testid="data-badge"]').textContent).toContain(words);
  view.done();
});

test('a server that cannot be reached gives a message and a retry, not a blank screen', () => {
  const retry = jest.fn();
  const view = render(<DataGate state={{ data: null, error: new Error('down'), reload: retry }}>{() => <p>never</p>}</DataGate>);
  expect(view.text).toContain('Cannot reach the data server');
  act(() => view.host.querySelector('button').click());
  expect(retry).toHaveBeenCalled();
  view.done();
});

test('the sources page lists every source with its credit and what it still needs', () => {
  const sources = [{ id: 'firms', label: 'NASA FIRMS heat detections', credit: 'NASA FIRMS', url: 'https://firms.example', licence: 'Open', state: 'not_configured', needs: ['FIRMS_MAP_KEY'], lastSuccess: null }];
  const view = render(<SourcesView sources={sources} mode="live" />);
  expect(view.text).toContain('FIRMS_MAP_KEY');
  expect(view.text).toContain('Not set up');
  expect(view.text).toContain('volume of coverage, not danger');
  expect(view.host.querySelector('a[href="https://firms.example"]')).not.toBeNull();
  view.done();
});

test('a real alert links to where it came from', () => {
  const alerts = [{ id: 'q', tier: 'ELEVATED', text: 'M 6.1 earthquake', url: 'https://quake.example' }, { id: 'x', tier: 'ELEVATED', text: 'No link', url: 'javascript:alert(1)' }];
  const view = render(<AlertTicker />, { ...empty, alerts });
  expect(view.host.querySelector('a[href="https://quake.example"]')).not.toBeNull();
  expect(view.host.querySelector('a[href^="javascript"]')).toBeNull();
  view.done();
});

test('live figures credit GDELT with a link, and sample figures do not claim it', () => {
  const live = render(<SourceCredit />);
  const link = live.host.querySelector('a');
  expect(link.getAttribute('href')).toBe('https://www.gdeltproject.org/');
  expect(live.text).toContain('News data: The GDELT Project');
  live.done();
  const sample = render(<SourceCredit />, { ...empty, mode: 'sample' });
  expect(sample.text).toBe('');
  sample.done();
});
