import React from 'react';

/**
 * Layered atmospheric haze / "atomic void" backdrop for the Signal Network canvas.
 * Pure presentational component — no state, no side effects. Sits behind the canvas
 * and the inset vignette overlay sits above the canvas (z-[2]).
 */
export const SignalAtmosphere = React.memo(function SignalAtmosphere() {
  return (
    <>
      {/* Deep core glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(120,150,180,0.08) 0%, rgba(60,80,110,0.04) 25%, transparent 55%)',
        }}
      />
      {/* Outer cool wash — pulls eye to center */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 50%, transparent 30%, rgba(8,11,16,0.55) 75%, rgba(4,6,9,0.85) 100%)',
        }}
      />
      {/* Off-center indigo haze — adds dimension */}
      <div
        className="absolute inset-0 pointer-events-none signal-fog-a"
        style={{
          background:
            'radial-gradient(ellipse 40% 35% at 32% 38%, rgba(110,128,170,0.10) 0%, transparent 65%)',
          mixBlendMode: 'screen',
        }}
      />
      {/* Off-center teal haze */}
      <div
        className="absolute inset-0 pointer-events-none signal-fog-b"
        style={{
          background:
            'radial-gradient(ellipse 38% 30% at 68% 62%, rgba(110,160,170,0.08) 0%, transparent 65%)',
          mixBlendMode: 'screen',
        }}
      />
      {/* Subtle drifting noise / grain */}
      <div className="absolute inset-0 pointer-events-none signal-grain" />
    </>
  );
});

/**
 * Inset vignette that should render ABOVE the canvas (and above SignalAtmosphere).
 */
export const SignalVignette = React.memo(function SignalVignette() {
  return (
    <div
      className="absolute inset-0 pointer-events-none z-[2]"
      style={{
        boxShadow:
          'inset 0 0 220px 60px rgba(0,0,0,0.7), inset 0 0 60px 10px rgba(0,0,0,0.4)',
      }}
    />
  );
});
