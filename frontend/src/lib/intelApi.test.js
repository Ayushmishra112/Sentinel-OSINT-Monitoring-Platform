import axios from 'axios';
import { getSummary, cachedSummary, forgetSummaries } from './intelApi';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

const written = { summary: { headline: { text: 'h', cites: [1] }, body: [], rationale: [], model: 'm' }, reason: null, evidence: [{ n: 1, title: 't' }] };
const ask = (id) => getSummary(id, 'http://api');

beforeEach(() => { axios.post.mockReset(); forgetSummaries(); });

test('sends only the region, never figures from the browser', async () => {
  axios.post.mockResolvedValue({ data: written });
  await expect(ask('red-sea')).resolves.toEqual(written);
  expect(axios.post).toHaveBeenCalledWith('http://api/api/regions/red-sea/summary', null, expect.anything());
});

test('without a backend nothing is requested', async () => {
  await expect(getSummary('red-sea', '')).resolves.toEqual({ summary: null, reason: 'no_server', evidence: [] });
  expect(axios.post).not.toHaveBeenCalled();
});

test('asks once per region after a success, including while the request is pending', async () => {
  axios.post.mockResolvedValue({ data: written });
  await Promise.all([ask('a'), ask('a')]);
  await ask('a');
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(cachedSummary('a')).toEqual(written);
  await ask('b');
  expect(axios.post).toHaveBeenCalledTimes(2);
});

test('failures and replies without a summary are asked again next time', async () => {
  axios.post.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce({ data: { summary: null, reason: 'unavailable', evidence: [] } }).mockResolvedValue({ data: written });
  await expect(ask('c')).rejects.toThrow('down');
  await expect(ask('c')).resolves.toEqual(expect.objectContaining({ reason: 'unavailable' }));
  expect(cachedSummary('c')).toBeUndefined();
  await expect(ask('c')).resolves.toEqual(written);
});

test('a reply that is not a summary reply is an error', async () => {
  axios.post.mockResolvedValue({ data: '<!doctype html>' });
  await expect(ask('d')).rejects.toThrow();
});
