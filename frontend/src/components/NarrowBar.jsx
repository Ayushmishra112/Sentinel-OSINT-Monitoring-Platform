import React from 'react';
import { SYSTEM_METRICS } from '../data/systemMetrics';
import { HOTSPOTS } from '../data/hotspots';

// Under the globe on narrow screens: the headline index and the drawer buttons.
export default function NarrowBar({ showIndex, onOverview, onHotspots }) {
  return (
    <div data-testid="narrow-bar" className="shrink-0">
      {showIndex && (
        <div className="flex items-end justify-between px-4 py-3 border-t border-[rgba(221,227,234,0.06)]">
          <div>
            <div className="text-[12px] text-[#848e9b]">Composite index</div>
            <div className="mt-1 text-[32px] font-extralight leading-none text-[#eaf0f6] tabular-nums">
              {SYSTEM_METRICS.attentionIndex.toFixed(1)}
            </div>
          </div>
          <span className="text-[13px] text-[#9ab4ce] tabular-nums">Sample · Elevated</span>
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
          Hotspots <span className="text-[#9ab4ce] tabular-nums">{HOTSPOTS.length}</span>
        </button>
      </div>
    </div>
  );
}
