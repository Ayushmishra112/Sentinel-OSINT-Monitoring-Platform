import { formatDelta } from './format';

test.each([
  [18.2, '+18.2%'],
  [-5, '-5.0%'],
  [0, '+0.0%'],
])('formatDelta(%p) is %s', (value, text) => {
  expect(formatDelta(value)).toBe(text);
});
