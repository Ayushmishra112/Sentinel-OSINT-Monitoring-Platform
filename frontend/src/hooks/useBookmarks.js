import { useEffect, useState, useCallback } from 'react';

const KEY = 'sentinel.bookmarks.v1';

// Same-tab pub/sub so every consumer rerenders the moment a bookmark toggles
const SUBSCRIBERS = new Set();
function notifyLocal() {
  SUBSCRIBERS.forEach((fn) => {
    try {
      fn();
    } catch (err) {
      console.warn('[useBookmarks] subscriber callback failed:', err);
    }
  });
}

function readBookmarks() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch (err) {
    console.warn('[useBookmarks] failed to read bookmarks:', err);
    return [];
  }
}

function writeBookmarks(arr) {
  try {
    localStorage.setItem(KEY, JSON.stringify(arr));
  } catch (err) {
    console.warn('[useBookmarks] failed to persist bookmarks:', err);
  }
}

export default function useBookmarks() {
  const [bookmarks, setBookmarks] = useState(() => readBookmarks());

  useEffect(() => {
    const sync = () => setBookmarks(readBookmarks());
    SUBSCRIBERS.add(sync);
    // also keep cross-tab sync
    const onStorage = (e) => {
      if (e.key === KEY) sync();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      SUBSCRIBERS.delete(sync);
      window.removeEventListener('storage', onStorage);
    };
    // Intentionally empty deps: setBookmarks is stable, KEY/SUBSCRIBERS/readBookmarks
    // are module-level constants/functions and do not need to be tracked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = useCallback((id) => {
    const cur = readBookmarks();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    writeBookmarks(next);
    notifyLocal();
    // Intentionally empty deps: read/write helpers and notifyLocal are module-level.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const has = useCallback((id) => bookmarks.includes(id), [bookmarks]);

  return { bookmarks, toggle, has };
}
