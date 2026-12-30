import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { useResource, forgetResources } from './useResource';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function mount(load, options) {
  const seen = {};
  function Probe() {
    Object.assign(seen, useResource('thing', { load, ...options }));
    return null;
  }
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(<Probe />));
  return { seen, unmount: () => act(() => root.unmount()) };
}

const settle = () => act(async () => { await Promise.resolve(); });

beforeEach(forgetResources);

test('goes from loading to ready', async () => {
  const view = mount(() => Promise.resolve({ n: 1 }));
  expect(view.seen.data).toBeNull();
  expect(view.seen.error).toBeNull();
  await settle();
  expect(view.seen.data).toEqual({ n: 1 });
  view.unmount();
});

test('a failure is reported and can be retried', async () => {
  let fail = true;
  const view = mount(() => (fail ? Promise.reject(new Error('down')) : Promise.resolve({ n: 2 })));
  await settle();
  expect(view.seen.error).toBeTruthy();
  fail = false;
  act(() => view.seen.reload());
  await settle();
  expect(view.seen.data).toEqual({ n: 2 });
  expect(view.seen.error).toBeNull();
  view.unmount();
});

test('a failed refresh keeps the last data and says it failed', async () => {
  jest.useFakeTimers();
  let calls = 0;
  const view = mount(() => (calls++ === 0 ? Promise.resolve({ n: 3 }) : Promise.reject(new Error('down'))), { refreshMs: 1000 });
  await settle();
  await act(async () => { jest.advanceTimersByTime(1000); });
  await settle();
  expect(view.seen.data).toEqual({ n: 3 });
  expect(view.seen.error).toBeTruthy();
  view.unmount();
  jest.useRealTimers();
});
