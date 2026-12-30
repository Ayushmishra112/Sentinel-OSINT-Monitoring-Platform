// Asks the server for a region's summary. The server writes it from what it has
// collected; the browser sends only the region's id.
import axios from 'axios';
import { API_URL } from './data/load';

const results = new Map(); // region and hour -> reply with a summary
const pending = new Map();
const keyFor = (id) => `${id}:${new Date().toISOString().slice(0, 13)}`; // the server writes one an hour

export const cachedSummary = (id) => results.get(keyFor(id));
export const forgetSummaries = () => { results.clear(); pending.clear(); };

async function request(id, apiUrl) {
  const { data } = await axios.post(`${apiUrl}/api/regions/${encodeURIComponent(id)}/summary`, null, { timeout: 40000 });
  if (!data || !Array.isArray(data.evidence)) throw new Error('the server did not return a summary reply');
  return data;
}

// Resolves to { summary, reason, evidence }. summary is null when none could be written.
export function getSummary(id, apiUrl = API_URL) {
  if (!apiUrl) return Promise.resolve({ summary: null, reason: 'no_server', evidence: [] });
  const key = keyFor(id);
  if (results.has(key)) return Promise.resolve(results.get(key));
  if (!pending.has(key)) {
    pending.set(key, request(id, apiUrl)
      .then((data) => {
        if (data.summary) results.set(key, data);
        return data;
      })
      .finally(() => pending.delete(key)));
  }
  return pending.get(key);
}
