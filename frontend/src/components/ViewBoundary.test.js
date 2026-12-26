import React, { act, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import ViewBoundary from './ViewBoundary';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('a view whose chunk fails to load shows a reload notice and leaves the rest up', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = lazy(() => Promise.reject(new Error('Loading chunk 7 failed')));
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);

  await act(async () => {
    root.render(
      <>
        <nav>navigation</nav>
        <ViewBoundary>
          <Suspense fallback="loading">
            <Broken />
          </Suspense>
        </ViewBoundary>
      </>,
    );
  });

  expect(host.textContent).toContain('navigation');
  expect(host.textContent).toContain('failed to load');
  expect(host.querySelector('button').textContent).toBe('Reload');
  act(() => root.unmount());
  console.error.mockRestore();
});
