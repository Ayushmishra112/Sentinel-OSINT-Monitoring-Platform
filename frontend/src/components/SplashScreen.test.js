import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import SplashScreen from './SplashScreen';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;
beforeEach(() => {
  jest.useFakeTimers();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  jest.useRealTimers();
});

const render = (onComplete) => act(() => root.render(<SplashScreen onComplete={onComplete} />));

test('completes on its own after the boot sequence', () => {
  const done = jest.fn();
  render(done);
  act(() => jest.advanceTimersByTime(5200));
  expect(done).toHaveBeenCalledTimes(1);
});

test.each([
  ['Escape', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
  ['Enter', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))],
  ['a click', () => host.querySelector('[data-testid=splash-screen]').click()],
  ['the skip button', () => host.querySelector('[data-testid=splash-skip]').click()],
])('can be skipped with %s, and completes only once', (_, skip) => {
  const done = jest.fn();
  render(done);
  act(() => skip());
  expect(done).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(6000));
  expect(done).toHaveBeenCalledTimes(1);
});

test('a re-render with a new callback does not restart the sequence', () => {
  const done = jest.fn();
  render(() => done());
  act(() => jest.advanceTimersByTime(3000));
  render(() => done());
  act(() => jest.advanceTimersByTime(2200));
  expect(done).toHaveBeenCalledTimes(1);
});
