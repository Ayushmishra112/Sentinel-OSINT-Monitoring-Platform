import { mergeIntel } from './mergeIntel';

const prewritten = { headline: 'Prewritten', body: ['prewritten body'], rationale: ['prewritten reason'] };

test('without model output, the prewritten summary is shown and labelled as such', () => {
  const merged = mergeIntel(prewritten, null);
  expect(merged.source).toBe('static');
  expect(merged.headline).toEqual({ text: 'Prewritten', cites: [] });
  expect(merged.body).toEqual([{ text: 'prewritten body', cites: [] }]);
});

test('with neither, there is nothing to show', () => {
  expect(mergeIntel(null, null)).toEqual({ source: 'none', model: null, headline: null, body: [], rationale: [] });
});

test('parts the model left out are not filled with prewritten text under its name', () => {
  const merged = mergeIntel(prewritten, { headline: { text: 'From the model', cites: [1] }, model: 'm' });
  expect(merged).toEqual({ source: 'llm', model: 'm', headline: { text: 'From the model', cites: [1] }, body: [], rationale: [] });
});
