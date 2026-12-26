import { useCallback, useEffect, useRef, useState } from 'react';
import { loadResource } from './load';

const cache = new Map(); // name -> { data, at }, so switching views does not start from nothing
export const forgetResources = () => cache.clear();

// { data, error, reload }. After a failed refresh the last data stays, with the error.
export function useResource(name, { load, refreshMs, maxAgeMs = 0 } = {}) {
  const loader = useRef();
  loader.current = load || (() => loadResource(name));
  const [state, setState] = useState(() => ({ data: cache.get(name)?.data ?? null, error: null }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let wanted = true;
    const run = () => loader.current().then(
      (data) => {
        cache.set(name, { data, at: Date.now() });
        if (wanted) setState({ data, error: null });
      },
      (error) => {
        if (wanted) setState((s) => ({ data: s.data, error }));
      },
    );
    const have = cache.get(name);
    if (attempt > 0 || !have || Date.now() - have.at >= maxAgeMs) run();
    const timer = refreshMs ? setInterval(run, refreshMs) : null;
    return () => { wanted = false; clearInterval(timer); };
  }, [name, refreshMs, maxAgeMs, attempt]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, error: null }));
    setAttempt((a) => a + 1);
  }, []);
  return { ...state, reload };
}
