import { useEffect, useState } from 'react';

const RAIL_WIDTH = 320; // hotspot list on the right of the globe view

// phone: bottom sheets. tablet: side drawers. compact and wide: fixed side panels.
export function viewportFor(width) {
  if (width >= 1440) return 'wide';
  if (width >= 1024) return 'compact';
  if (width >= 768) return 'tablet';
  return 'phone';
}

export const isNarrow = (viewport) => viewport === 'phone' || viewport === 'tablet';

// Where the hotspot detail panel sits, and how much of the globe it covers.
const DETAIL = {
  // beside the hotspot list
  wide: { width: 440, right: RAIL_WIDTH, inset: 440 },
  // over the hotspot list, so the globe stays visible
  compact: { width: 380, right: 0, inset: 380 - RAIL_WIDTH },
  // a side drawer over the full-width globe
  tablet: { width: 380, right: 0, inset: 380 },
  // a bottom sheet; coveredBottom is the share of the view it takes
  phone: { sheet: true, inset: 0, coveredBottom: 0.62 },
};

export const detailLayout = (width) => DETAIL[viewportFor(width)];

// Re-renders only when the window crosses a breakpoint, not on every resize step.
export function useViewport() {
  const [viewport, setViewport] = useState(() => viewportFor(window.innerWidth));
  useEffect(() => {
    const onResize = () => setViewport(viewportFor(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return { viewport, narrow: isNarrow(viewport), detail: DETAIL[viewport] };
}
