import axios from 'axios';
import { generateIntelSummary, cachedIntel } from './intelApi';

jest.mock('axios', () => ({ __esModule: true, default: { post: jest.fn() } }));

const hotspot = {
  id: 'taiwan-strait',
  name: 'Taiwan Strait',
  region: 'Indo-Pacific',
  attentionScore: 92.4,
  delta: 18.2,
  confidence: 0.87,
  threatTier: 'ELEVATED',
};

describe('generateIntelSummary', () => {
  it('returns the model output when the server used a model', async () => {
    const live = { headline: 'h', model: 'gemini-2.5-flash' };
    axios.post.mockResolvedValue({ data: live });
    await expect(generateIntelSummary(hotspot)).resolves.toEqual(live);
  });

  it('returns null for the server fallback, so the local summary is shown', async () => {
    axios.post.mockResolvedValue({ data: { headline: 'generic', model: 'static-fallback' } });
    await expect(generateIntelSummary({ ...hotspot, id: 'red-sea' })).resolves.toBeNull();
  });
});

describe('session cache', () => {
  const live = { headline: 'h', model: 'gemini-2.5-flash' };
  const at = (id) => ({ ...hotspot, id });
  beforeEach(() => axios.post.mockReset());

  it('asks once per hotspot after a success, including while the first request is pending', async () => {
    axios.post.mockResolvedValue({ data: live });
    await Promise.all([generateIntelSummary(at('a')), generateIntelSummary(at('a'))]);
    await generateIntelSummary(at('a'));
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(cachedIntel('a')).toEqual(live);
  });

  it('keeps hotspots apart', async () => {
    axios.post.mockResolvedValue({ data: live });
    await generateIntelSummary(at('b'));
    await generateIntelSummary(at('c'));
    expect(axios.post).toHaveBeenCalledTimes(2);
  });

  it('does not cache a failed request', async () => {
    axios.post.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ data: live });
    await expect(generateIntelSummary(at('d'))).rejects.toThrow('down');
    expect(cachedIntel('d')).toBeUndefined();
    await expect(generateIntelSummary(at('d'))).resolves.toEqual(live);
    expect(axios.post).toHaveBeenCalledTimes(2);
  });

  it('does not cache the server fallback', async () => {
    axios.post.mockResolvedValueOnce({ data: { model: 'static-fallback' } }).mockResolvedValue({ data: live });
    await expect(generateIntelSummary(at('e'))).resolves.toBeNull();
    await expect(generateIntelSummary(at('e'))).resolves.toEqual(live);
    expect(axios.post).toHaveBeenCalledTimes(2);
  });
});

it('treats a 200 that is not a summary as no result, and does not cache it', async () => {
  axios.post.mockReset();
  axios.post.mockResolvedValue({ data: '<!doctype html><title>app</title>' });
  await expect(generateIntelSummary({ ...hotspot, id: 'html' })).resolves.toBeNull();
  expect(cachedIntel('html')).toBeUndefined();
});
