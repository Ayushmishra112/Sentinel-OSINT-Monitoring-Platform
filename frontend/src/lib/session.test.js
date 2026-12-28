import { hasBooted, markBooted } from './session';

afterEach(() => {
  jest.restoreAllMocks();
  window.sessionStorage.clear();
});

test('remembers the boot for the rest of the session', () => {
  expect(hasBooted()).toBe(false);
  markBooted();
  expect(hasBooted()).toBe(true);
});

test('copes with storage being blocked', () => {
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  expect(() => markBooted()).not.toThrow();
  expect(hasBooted()).toBe(false);
});
