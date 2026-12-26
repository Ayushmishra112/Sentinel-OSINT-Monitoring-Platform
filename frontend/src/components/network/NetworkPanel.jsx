import React, { useState } from 'react';
import { STAR_COLORS } from '../../lib/drawUniverse';
import { outsideLinks, signalName } from '../../lib/networkModel';
import LinkArticles from './LinkArticles';

const PREVIEW = 8;

const Heading = ({ children }) => <div className="text-[12.5px] text-[#dde3ea] mt-5 mb-1">{children}</div>;

const Row = ({ color, label, note, onClick, testid }) => (
  <button
    type="button"
    data-testid={testid}
    onClick={onClick}
    className="w-full flex items-center gap-2 text-left py-1.5 max-lg:min-h-[44px] text-[12.5px] text-[#a9b2be] hover:text-[#eef2f7] border-b border-[rgba(221,227,234,0.05)]"
  >
    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
    <span className="flex-1 min-w-0 truncate">{label}</span>
    {note && <span className="text-[11px] text-[#848e9b] tabular-nums shrink-0">{note}</span>}
  </button>
);

function Signal({ node, near, byId, labels, onStar, onClear }) {
  const [all, setAll] = useState(false);
  const linked = [...near].map((id) => byId.get(id));
  const away = linked.filter((n) => n.domain !== node.domain);
  const home = linked.filter((n) => n.domain === node.domain);
  return (
    <>
      <h3 className="text-[16px] text-[#eef2f7]">{signalName(node)}</h3>
      <div className="text-[12px] text-[#848e9b] mt-0.5">{node.isAnchor ? 'Hub signal' : 'Signal'} in {labels.domains[node.domain]}</div>
      <div className="mt-3 flex items-baseline gap-2 border-b border-[rgba(221,227,234,0.08)] pb-3">
        <span className="text-[28px] font-light tabular-nums text-[#ff9b78]">{near.size}</span>
        <span className="text-[12px] text-[#848e9b]">linked {near.size === 1 ? 'signal' : 'signals'}</span>
      </div>
      {away.length > 0 && <Heading>In other domains ({away.length})</Heading>}
      {away.map((n) => (
        <React.Fragment key={n.id}>
          <Row color={STAR_COLORS[n.domain]} label={signalName(n)} note={labels.short[n.domain]} onClick={() => onStar(n.id)} />
          <LinkArticles a={node.id} b={n.id} />
        </React.Fragment>
      ))}
      {home.length > 0 && <Heading>In this domain ({home.length})</Heading>}
      {(all ? home : home.slice(0, PREVIEW)).map((n) => (
        <React.Fragment key={n.id}>
          <Row color={STAR_COLORS[n.domain]} label={signalName(n)} onClick={() => onStar(n.id)} />
          <LinkArticles a={node.id} b={n.id} />
        </React.Fragment>
      ))}
      {home.length > PREVIEW && (
        <button type="button" className="text-[12px] text-[#9ab4ce] py-2 max-lg:min-h-[44px]" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${home.length}`}
        </button>
      )}
      <button
        type="button"
        data-testid="signal-clear-focus"
        onClick={onClear}
        className="mt-4 w-full py-2 max-lg:min-h-[44px] text-[12.5px] text-[#a9b2be] border border-[rgba(221,227,234,0.10)] hover:text-[#eef2f7]"
      >
        Clear selection
      </button>
    </>
  );
}

function Domain({ domain, universe, labels, onDomain, onStar }) {
  const hubs = [...labels.values()].filter((n) => n.domain === domain && n.isAnchor);
  const count = universe.galaxies.find((g) => g.id === domain).count;
  return (
    <>
      <h3 className="text-[16px] text-[#eef2f7]">{labels.domains[domain]}</h3>
      <div className="text-[12px] text-[#848e9b] mt-0.5">{count} signals around {hubs.length} hubs</div>
      <Heading>Most linked to</Heading>
      {outsideLinks(universe.pairs, domain).slice(0, 5).map((o) => (
        <Row key={o.domain} color={STAR_COLORS[o.domain]} label={labels.domains[o.domain]} note={`${o.count} links`} onClick={() => onDomain(o.domain)} />
      ))}
      <Heading>Hubs</Heading>
      {hubs.map((n) => <Row key={n.id} testid={`hub-${n.id}`} color={STAR_COLORS[domain]} label={signalName(n)} onClick={() => onStar(n.id)} />)}
    </>
  );
}

function Overview({ universe, labels, onDomain }) {
  return (
    <>
      <h3 className="text-[16px] text-[#eef2f7]">The signal universe</h3>
      <p className="text-[12px] text-[#848e9b] mt-1 leading-relaxed">
        Each cluster is a domain and each bright star a hub. Drag to move, scroll or pinch to zoom, and click a star to trace its links.
      </p>
      <Heading>Closest ties between clusters</Heading>
      {universe.pairs.slice(0, 6).map((p) => (
        <Row key={`${p.a}${p.b}`} color={STAR_COLORS[p.a]} label={`${labels.short[p.a]} and ${labels.short[p.b]}`} note={`${p.count} links`} onClick={() => onDomain(p.a)} />
      ))}
    </>
  );
}

export default function NetworkPanel({ universe, labels, selected, near, domain, onDomain, onStar, onClear, onClose, className }) {
  return (
    <div data-testid="signal-inspector" className={`overflow-y-auto panel-surface border-[rgba(221,227,234,0.07)] ${className}`}>
      {onClose && (
        <div className="flex justify-end">
          <button type="button" data-testid="close-inspector" onClick={onClose} className="h-11 px-4 text-[13px] border border-[rgba(221,227,234,0.10)] text-[#a9b2be]">
            Close
          </button>
        </div>
      )}
      {selected ? (
        <Signal key={selected} node={labels.get(selected)} near={near} byId={labels} labels={labels} onStar={onStar} onClear={onClear} />
      ) : domain ? (
        <Domain domain={domain} universe={universe} labels={labels} onDomain={onDomain} onStar={onStar} />
      ) : (
        <Overview universe={universe} labels={labels} onDomain={onDomain} />
      )}
    </div>
  );
}
