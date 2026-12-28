import { mergeIntel } from './mergeIntel';

const prewritten = { headline: 'Prewritten', body: ['prewritten body'], rationale: ['prewritten reason'] };

test('without model output, the prewritten summary is shown and labelled as such', () => {
  expect(mergeIntel(prewritten, null)).toEqual(expect.objectContaining({ headline: 'Prewritten', body: ['prewritten body'], source: 'static' }));
});

test('parts the model left out are not filled with prewritten text under its name', () => {
  const merged = mergeIntel(prewritten, { headline: 'From the model', body: [], model: 'm' });
  expect(merged).toEqual(expect.objectContaining({ headline: 'From the model', body: [], rationale: [], source: 'llm', model: 'm' }));
});
