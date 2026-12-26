import { useEffect, useState } from 'react';

const RAIL_WIDTH = 320; // hotspot list on the right of the globe view
const WIDE_MIN = 1440;

// Where the hotspot detail panel sits, and how many pixels of the globe it covers.
// Wide screens: beside the hotspot list. Narrower: over the list, so the globe stays visible.
export function detailLayout(windowWidth) {
  if (windowWidth >= WIDE_MIN) return { width: 440, right: RAIL_WIDTH, inset: 440 };
  const width = 380;
  return { width, right: 0, inset: width - RAIL_WIDTH };
}

export function useDetailLayout() {
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return detailLayout(windowWidth);
}
