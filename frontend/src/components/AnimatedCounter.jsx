import React, { useEffect, useState } from 'react';

// Restrained counter — simple ease-out, no scaling/bouncing.
export default function AnimatedCounter({ value, decimals = 0, duration = 1.0, suffix = '', className = '' }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - t, 2);
      setDisplay(value * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span className={'tabular-nums ' + className}>
      {display.toFixed(decimals)}{suffix}
    </span>
  );
}
