// Remembers, for this browser session, that the boot splash has been shown.
const KEY = 'sentinel:booted';

export function hasBooted() {
  try {
    return window.sessionStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage blocked: just show the splash again
  }
}

export function markBooted() {
  try {
    window.sessionStorage.setItem(KEY, '1');
  } catch {
    // storage blocked: nothing to remember
  }
}
