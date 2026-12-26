import axios from 'axios';
import { generateIntelSummary } from './intelApi';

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
    await expect(generateIntelSummary(hotspot)).resolves.toBeNull();
  });
});
