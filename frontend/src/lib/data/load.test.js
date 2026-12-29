import { apiUrlFrom, loadResource, loadLinkArticles, loadArticles } from './load';

const reply = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });
beforeEach(() => { global.fetch = jest.fn(); });

test('where the data comes from depends on the build settings', () => {
  expect(apiUrlFrom({ REACT_APP_BACKEND_URL: 'https://api.example.org/' })).toBe('https://api.example.org');
  expect(apiUrlFrom({ NODE_ENV: 'development' })).toBe('http://localhost:8000');
  expect(apiUrlFrom({ NODE_ENV: 'production' })).toBe(''); // no backend: the bundled sample
  expect(apiUrlFrom({ NODE_ENV: 'development', REACT_APP_BACKEND_URL: 'none' })).toBe('');
});

test('without a backend, the sample data is served from the app', async () => {
  const dashboard = await loadResource('dashboard', '');
  expect(dashboard.mode).toBe('sample');
  expect(dashboard.hotspots).toHaveLength(5);
  expect((await loadResource('temporal', '')).ranges['24h'].series.length).toBeGreaterThan(0);
  expect((await loadResource('network', '')).nodes.length).toBeGreaterThan(1000);
  expect(fetch).not.toHaveBeenCalled();
});

test('with a backend, the data is requested from it', async () => {
  fetch.mockResolvedValueOnce(reply({ domains: [], nodes: [], links: [] }));
  await loadResource('network', 'http://api');
  expect(fetch).toHaveBeenCalledWith('http://api/api/network', expect.objectContaining({ signal: expect.anything() }));
});

test('a reply that is not the expected data is an error', async () => {
  fetch.mockResolvedValueOnce(reply('<!doctype html>'));
  await expect(loadResource('dashboard', 'http://api')).rejects.toThrow();
  fetch.mockResolvedValueOnce(reply({ hotspots: [], alerts: [] }, false));
  await expect(loadResource('dashboard', 'http://api')).rejects.toThrow('500');
});

test('the articles behind a link are asked for by both ids', async () => {
  fetch.mockResolvedValueOnce(reply({ articles: ['https://a.example'] }));
  await expect(loadLinkArticles('a b', 'c', 'http://api')).resolves.toEqual(['https://a.example']);
  expect(fetch.mock.calls[0][0]).toBe('http://api/api/network/link?a=a+b&b=c');
});

test('the articles from one stretch of time are asked for by region and start', async () => {
  fetch.mockResolvedValueOnce(reply({ articles: [{ title: 't', url: 'https://a.example' }] }));
  await expect(loadArticles('Red Sea', '2026-12-25T03:00:00+00:00', 24, 'http://api')).resolves.toEqual({ articles: expect.any(Array), outlets: null });
  expect(fetch.mock.calls[0][0]).toBe('http://api/api/articles?region=Red+Sea&start=2026-12-25T03%3A00%3A00%2B00%3A00&hours=24');
});
