import { formatDelta, formatScore, formatShare, levelName, webUrl, pointSize } from './format';

test.each([
  [18.2, '+18.2%'],
  [-5, '-5.0%'],
  [0, '+0.0%'],
])('formatDelta(%p) is %s', (value, text) => {
  expect(formatDelta(value)).toBe(text);
});

test('missing values are shown as a dash, not as zero', () => {
  expect(formatScore(null)).toBe('—');
  expect(formatScore(0)).toBe('0.0');
  expect(formatDelta(null)).toBe('—');
  expect(formatShare(undefined)).toBe('—');
  expect(formatShare(0.5)).toBe('50%');
  expect(levelName('UNKNOWN')).toBe('No data');
  expect(levelName('ELEVATED')).toBe('Elevated');
});

test('only web addresses are turned into links', () => {
  expect(webUrl('https://a.example/x')).toBe('https://a.example/x');
  expect(webUrl('javascript:alert(1)')).toBeNull();
  expect(webUrl(undefined)).toBeNull();
});

test('a hotspot on the globe never gets a negative size', () => {
  expect(pointSize(null)).toBeGreaterThan(0);
  expect(pointSize(0)).toBeGreaterThan(0);
  expect(pointSize(90)).toBeGreaterThan(pointSize(60));
});
