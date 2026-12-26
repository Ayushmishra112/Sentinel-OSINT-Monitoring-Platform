import React from 'react';

// Shows its children once there is data, and says what is happening until then.
export default function DataGate({ state, children }) {
  if (state.data) return children(state.data);
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center" data-testid="data-gate">
      {state.error ? (
        <>
          <p className="text-[14px] text-[#dde3ea]">Cannot reach the data server.</p>
          <p className="text-[12.5px] text-[#848e9b]">Check that it is running, then try again.</p>
          <button type="button" onClick={state.reload} className="h-11 px-5 text-[13px] text-[#dde3ea] border border-[#9ab4ce]">
            Try again
          </button>
        </>
      ) : (
        <p className="text-[11px] text-[#848e9b] tracking-[0.1em] uppercase">Loading data</p>
      )}
    </div>
  );
}
