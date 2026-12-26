import { useCallback, useRef, useState } from 'react';

// Width and height of an element, updated as it resizes. Returns a callback ref,
// so it also works for elements that mount later.
export default function useSize() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const observer = useRef(null);
  const ref = useCallback((element) => {
    observer.current?.disconnect();
    if (!element) return;
    observer.current = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      const height = Math.floor(entry.contentRect.height);
      setSize((now) => (now.width === width && now.height === height ? now : { width, height }));
    });
    observer.current.observe(element);
  }, []);
  return [ref, size];
}
