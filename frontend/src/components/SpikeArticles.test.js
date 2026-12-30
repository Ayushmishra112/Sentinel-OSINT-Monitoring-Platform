import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import SpikeArticles from './SpikeArticles';
import { loadArticles } from '../lib/data/load';

jest.mock('../lib/data/load', () => ({ loadArticles: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function open(found) {
  loadArticles.mockImplementation(() => found);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(<SpikeArticles region="Red Sea" start="2026-12-25T03:00:00+00:00" hours={1} />));
  await act(async () => { host.querySelector('button').click(); });
  return { host, done: () => { act(() => root.unmount()); host.remove(); } };
}

test('lists the articles from the time of a spike, with links', async () => {
  const view = await open(Promise.resolve({ articles: [{ title: 'Ships rerouted', url: 'https://a.example/1', outlet: 'a.example' }], outlets: null }));
  expect(loadArticles).toHaveBeenCalledWith('Red Sea', '2026-12-25T03:00:00+00:00', 1);
  expect(view.host.querySelector('a[href="https://a.example/1"]').textContent).toBe('Ships rerouted');
  view.done();
});

test('says so when none were kept, and when they cannot be loaded', async () => {
  const none = await open(Promise.resolve({ articles: [], outlets: null }));
  expect(none.host.textContent).toContain('No articles were kept from that time');
  none.done();
  const failed = await open(Promise.reject(new Error('down')));
  expect(failed.host.textContent).toContain('Could not load');
  failed.done();
});

test('says how many outlets were behind the time, when that is known', async () => {
  const many = await open(Promise.resolve({ articles: [], outlets: 312 }));
  expect(many.host.textContent).toContain('312 outlets reported on the region in this time');
  many.done();
  const one = await open(Promise.resolve({ articles: [], outlets: 1 }));
  expect(one.host.textContent).toContain('1 outlet reported');
  one.done();
  const unknown = await open(Promise.resolve({ articles: [], outlets: null }));
  expect(unknown.host.textContent).not.toContain('outlet');
  unknown.done();
});
