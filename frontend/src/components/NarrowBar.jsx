import React from 'react';
import { useDashboard } from '../lib/data/dashboard';
import { formatScore, levelName } from '../lib/format';

// Under the globe on narrow screens: the headline index and the drawer buttons.
export default function NarrowBar({ showIndex, onOverview, onHotspots }) {
  const { mode, overview, hotspots } = useDashboard();
  return (
    <div data-testid="narrow-bar" className="shrink-0">
      {showIndex && (
        <div className="flex items-end justify-between px-4 py-3 border-t border-[rgba(221,227,234,0.06)]">
          <div>
            <div className="text-[12px] text-[#848e9b]">Composite index</div>
            <div className="mt-1 text-[32px] font-extralight leading-none text-[#eaf0f6] tabular-nums">
              {formatScore(overview.index)}
            </div>
          </div>
          <span className="text-[13px] text-[#9ab4ce] tabular-nums">
            {mode === 'sample' ? 'Sample · ' : ''}{levelName(overview.level)}
          </span>
        </div>
      )}
      <div className="flex gap-3 px-4 py-3 border-t border-[rgba(221,227,234,0.06)] bg-[#10141a]">
        <button
          type="button"
          data-testid="open-overview"
          onClick={onOverview}
          className="h-11 flex-1 text-[13px] text-[#dde3ea] border border-[rgba(221,227,234,0.14)]"
        >
          Overview
        </button>
        <button
          type="button"
          data-testid="open-hotspots"
          onClick={onHotspots}
          className="h-11 flex-1 text-[13px] text-[#dde3ea] border border-[#9ab4ce]"
        >
          Hotspots <span className="text-[#9ab4ce] tabular-nums">{hotspots.length}</span>
        </button>
      </div>
    </div>
  );
}
