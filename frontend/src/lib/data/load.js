// Where the screens get their data. With a backend, from its API. Without one
// (a static build with no REACT_APP_BACKEND_URL), from the sample inside the app.

export function apiUrlFrom(env) {
  const set = (env.REACT_APP_BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (set === 'none') return '';
  if (set) return set;
  return env.NODE_ENV === 'development' ? 'http://localhost:8000' : '';
}

export const API_URL = apiUrlFrom({ REACT_APP_BACKEND_URL: process.env.REACT_APP_BACKEND_URL, NODE_ENV: process.env.NODE_ENV });

const bundled = {
  dashboard: () => import('./sampleDashboard').then((m) => m.sampleDashboard),
  temporal: () => import('./sampleTemporal').then((m) => m.sampleTemporal),
  network: () => import('./sampleNetwork').then((m) => m.sampleNetwork),
};

// A static host with no backend answers 200 with a web page, so check the shape.
const looksRight = {
  dashboard: (d) => Array.isArray(d?.hotspots) && Array.isArray(d.alerts),
  temporal: (d) => Boolean(d?.ranges?.['24h']),
  network: (d) => Array.isArray(d?.nodes) && Array.isArray(d.links),
  status: (d) => Array.isArray(d?.sources),
};

// fetch rather than a library: this is part of the first load.
async function get(url) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20000);
  try {
    const response = await fetch(url, { signal: stop.signal });
    if (!response.ok) throw new Error(`the server answered ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function loadResource(name, apiUrl = API_URL) {
  if (!apiUrl) return bundled[name]();
  const data = await get(`${apiUrl}/api/${name}`);
  if (!looksRight[name](data)) throw new Error(`the server did not return ${name} data`);
  return data;
}

// The headlines kept from one stretch of time, to see what was behind a spike.
export async function loadArticles(region, start, hours, apiUrl = API_URL) {
  const data = await get(`${apiUrl}/api/articles?${new URLSearchParams({ region, start, hours })}`);
  return { articles: Array.isArray(data?.articles) ? data.articles : [], outlets: typeof data?.outlets === 'number' ? data.outlets : null };
}

// The articles behind one link of the signal network.
export async function loadLinkArticles(a, b, apiUrl = API_URL) {
  const data = await get(`${apiUrl}/api/network/link?${new URLSearchParams({ a, b })}`);
  return Array.isArray(data?.articles) ? data.articles : [];
}
