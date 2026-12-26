import React from 'react';
import { motion } from 'framer-motion';

/**
 * Right-hand inspector sidebar for the Signal Network.
 * Renders three sections: header, selected-node details (or empty state),
 * and the threat-domain legend.
 *
 * Pure presentational — receives all state via props.
 */
function SelectedNodeCard({ selectedNode, connected, domainMap, byId, onClear }) {
  return (
    <motion.div
      key={selectedNode.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
      data-testid="signal-inspector-selected"
    >
      <div className="py-4 border-y border-[rgba(221,227,234,0.06)]">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: selectedNode.color }} />
          <span className="text-[#e8e2d5] text-[13px] font-medium">{selectedNode.name}</span>
        </div>
        <div className="mt-1 text-[11px] text-[#5e6773] tracking-[0.04em]">
          {domainMap[selectedNode.domain]?.label}
          {selectedNode.isAnchor && <span className="ml-2 text-[#9ab4ce]">· anchor</span>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-5 tabular-nums">
          <div>
            <div className="text-[10px] text-[#5e6773] tracking-[0.08em] uppercase">Weight</div>
            <div className="text-[#e8e2d5] text-[18px] font-light leading-tight mt-1">{selectedNode.val}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#5e6773] tracking-[0.08em] uppercase">Degree</div>
            <div className="text-[#9ab4ce] text-[18px] font-light leading-tight mt-1">
              {connected ? connected.size - 1 : 0}
            </div>
          </div>
        </div>
      </div>

      <ConnectedSignalsList selectedNode={selectedNode} connected={connected} domainMap={domainMap} byId={byId} />

      <button
        data-testid="signal-clear-focus"
        onClick={onClear}
        className="w-full text-center py-2 text-[11px] text-[#5e6773] hover:text-[#b8c2cf] tracking-[0.06em] uppercase border-t border-[rgba(221,227,234,0.06)] transition-colors"
      >
        Clear focus
      </button>
    </motion.div>
  );
}

function ConnectedSignalsList({ selectedNode, connected, domainMap, byId }) {
  if (!connected) return null;
  const ids = [...connected].filter((id) => id !== selectedNode.id);
  const sample = ids.slice(0, 24);
  const overflow = ids.length - sample.length;

  return (
    <div>
      <div className="text-[10px] text-[#5e6773] tracking-[0.08em] uppercase mb-2">Connected signals (sample)</div>
      <div className="space-y-1 max-h-[220px] overflow-y-auto pr-1">
        {sample.map((id) => {
          const n = byId.get(id);
          if (!n) return null;
          return (
            <div key={id} className="flex items-center gap-2 py-1.5 text-[12px]">
              <span className="w-1 h-1 rounded-full" style={{ background: n.color }} />
              <span className="text-[#b8c2cf] flex-1 truncate">{n.name}</span>
              <span className="text-[10px] text-[#5e6773] tracking-[0.04em] uppercase">
                {domainMap[n.domain]?.id}
              </span>
            </div>
          );
        })}
        {overflow > 0 && (
          <div className="text-[10px] text-[#5e6773] pt-1">+ {overflow} more</div>
        )}
      </div>
    </div>
  );
}

function DomainLegend({ domains, nodes }) {
  return (
    <div className="mt-6 pt-5 border-t border-[rgba(221,227,234,0.06)]">
      <div className="text-[10px] text-[#5e6773] tracking-[0.08em] uppercase mb-3">Domains</div>
      <div className="space-y-1.5">
        {domains.map((d) => (
          <div key={d.id} className="flex items-center gap-2 text-[12px]">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: d.color }} />
            <span className="text-[#b8c2cf] flex-1 truncate">{d.label}</span>
            <span className="text-[10px] text-[#5e6773] tracking-[0.04em] tabular-nums">{nodes.filter((n) => n.domain === d.id).length}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SignalInspector({
  selectedNode,
  connected,
  domainMap,
  domainsCount,
  byId,
  domains,
  nodes,
  onClear,
  onClose, // set when shown as a bottom sheet
}) {
  return (
    <motion.div
      initial={onClose ? { opacity: 0, y: 40 } : { opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: onClose ? 0.28 : 0.5, ease: 'easeOut' }}
      data-testid="signal-inspector"
      className={`panel-surface border-[rgba(221,227,234,0.05)] overflow-y-auto ${
        onClose
          ? 'absolute inset-x-0 bottom-0 z-30 h-[60%] border-t rounded-t-xl px-4 pt-3 pb-6'
          : 'w-[320px] shrink-0 border-l px-6 py-7'
      }`}
    >
      {onClose && (
        <div className="flex justify-end">
          <button
            type="button"
            data-testid="close-inspector"
            onClick={onClose}
            className="h-11 px-4 text-[13px] border border-[rgba(221,227,234,0.10)] text-[#a9b2be]"
          >
            Close
          </button>
        </div>
      )}
      <div className="text-[10px] text-[#5e6773] tracking-[0.1em] uppercase">Section — Inspector</div>
      <h3 className="mt-2 text-[15px] text-[#e8e2d5] font-medium">Node intelligence</h3>
      <p className="mt-2 text-[12px] text-[#5e6773] leading-relaxed">
        Hover any node to preview · click to lock focus and reveal its connected signals across {domainsCount} domains.
      </p>

      <div className="mt-6">
        {selectedNode ? (
          <SelectedNodeCard
            selectedNode={selectedNode}
            connected={connected}
            domainMap={domainMap}
            byId={byId}
            onClear={onClear}
          />
        ) : (
          <div className="text-[#5e6773] text-[12px] py-3 leading-relaxed">
            No node selected. Hover or click a node in the topology to inspect its relationships.
          </div>
        )}
      </div>

      <DomainLegend domains={domains} nodes={nodes} />
    </motion.div>
  );
}
