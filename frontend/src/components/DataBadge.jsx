import React from 'react';

const clock = (iso) => new Date(iso).toISOString().slice(11, 16);
const WARNING = 'border-[rgba(196,120,102,0.55)] text-[#d99b8c]';
const CALM = 'border-[rgba(154,180,206,0.45)] text-[#9ab4ce]';

// Says on every view how good the figures are.
function describe({ data, error }) {
  if (!data) return error ? ['No connection', WARNING] : ['Loading', CALM];
  if (data.mode === 'sample') return ['Sample data', WARNING];
  if (error || data.stale) return ['Out of date', WARNING];
  return [data.updatedAt ? `Live · ${clock(data.updatedAt)} UTC` : 'Live · nothing collected yet', CALM];
}

export default function DataBadge({ state }) {
  const [words, tone] = describe(state);
  return (
    <span data-testid="data-badge" className={`border ${tone} px-2 py-0.5 text-[11px] whitespace-nowrap`}>
      {words}
    </span>
  );
}
