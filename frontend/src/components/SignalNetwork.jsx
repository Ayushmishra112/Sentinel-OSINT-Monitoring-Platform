import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DataGate from './DataGate';
import { API_URL } from '../lib/data/load';
import { useResource } from '../lib/data/useResource';
import { buildUniverse, turnUniverse } from '../lib/universe';
import { neighbours, searchSignals, signalName, labelSignals } from '../lib/networkModel';
import { STAR_COLORS } from '../lib/drawUniverse';
import { useViewport } from '../lib/layout';
import StarMap from './network/StarMap';
import NetworkPanel from './network/NetworkPanel';
import Explorer3D from './network/Explorer3D';
import SourceCredit from './SourceCredit';

const SHORT = {
  cyber: 'Cyber', military: 'Military', economic: 'Economic', political: 'Political', energy: 'Energy', health: 'Biosecurity',
  climate: 'Climate', infowar: 'Information', maritime: 'Maritime', space: 'Space', diplomat: 'Diplomatic', critinf: 'Infrastructure',
};

// Everything the views need from one set of network data, worked out once.
const prepared = new WeakMap();
function prepare(data) {
  if (!prepared.has(data)) {
    const nodes = labelSignals(data.nodes);
    const domains = data.domains.filter((d) => nodes.some((n) => n.domain === d.id));
    // signals by id, plus the domain names
    const labels = Object.assign(new Map(nodes.map((n) => [n.id, n])), {
      domains: Object.fromEntries(data.domains.map((d) => [d.id, d.label])),
      short: SHORT,
    });
    let wide;
    let tall;
    const universe = (turned) => {
      wide = wide || buildUniverse(nodes, data.links, domains);
      if (!turned) return wide;
      tall = tall || turnUniverse(wide);
      return tall;
    };
    prepared.set(data, { nodes, links: data.links, domains, labels, universe });
  }
  return prepared.get(data);
}

function Search({ graph, onPick }) {
  const [query, setQuery] = useState('');
  const found = searchSignals(graph.nodes, query, 8);
  const pick = (node) => { setQuery(''); onPick(node.id); };
  return (
    <div className="relative flex-1 lg:flex-none lg:w-64">
      <input
        type="search"
        data-testid="signal-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && found[0]) pick(found[0]);
          if (e.key === 'Escape') { e.stopPropagation(); setQuery(''); }
        }}
        placeholder="Find a signal"
        aria-label="Find a signal"
        className="w-full h-9 max-lg:h-11 bg-[#10141a] border border-[rgba(221,227,234,0.12)] px-3 text-[13px] text-[#eef2f7] placeholder:text-[#848e9b] outline-none focus:border-[#9ab4ce]"
      />
      {query.trim() && (
        <div className="absolute z-40 top-full left-0 right-0 bg-[#10141a] border border-[rgba(221,227,234,0.14)] max-h-72 overflow-y-auto">
          {found.map((n) => (
            <button key={n.id} type="button" data-testid="search-result" onClick={() => pick(n)} className="w-full text-left px-3 py-2 max-lg:min-h-[44px] hover:bg-[#1a212b]">
              <span className="block text-[12.5px] text-[#dde3ea] truncate">{signalName(n)}</span>
              <span className="block text-[11px] text-[#848e9b]">{graph.labels.domains[n.domain]}</span>
            </button>
          ))}
          {found.length === 0 && <div className="px-3 py-2 text-[12px] text-[#848e9b]">No signal has that name.</div>}
        </div>
      )}
    </div>
  );
}

function Network({ data }) {
  // one set of data for as long as the view is open, so the map does not move under you
  const [graph] = useState(() => prepare(data));
  const { nodes, links, domains, labels } = graph;
  const { viewport, narrow } = useViewport();
  const phone = viewport === 'phone';
  const universe = useMemo(() => graph.universe(phone), [graph, phone]);
  const chips = useRef(null);
  const [mode, setMode] = useState('2d'); // '2d' (star map) or '3d' (explorer)
  const [selected, setSelected] = useState(null);
  const [domain, setDomain] = useState(null);
  const [request, setRequest] = useState({ type: 'all' }); // where the map should fly
  const [panelOpen, setPanelOpen] = useState(false); // narrow screens only

  const near = useMemo(() => (selected ? neighbours(links, selected) : new Set()), [links, selected]);

  const openStar = useCallback((id) => {
    setSelected(id);
    setDomain(labels.get(id).domain);
    setRequest({ type: 'star', id });
  }, [labels]);
  const openDomain = useCallback((id) => {
    setSelected(null);
    setDomain(id);
    setRequest({ type: 'galaxy', id });
  }, []);
  // `stay` leaves the camera alone, for callers that move it themselves.
  const home = useCallback((stay) => {
    setSelected(null);
    setDomain(null);
    setPanelOpen(false);
    if (stay !== true) setRequest({ type: 'all' });
  }, []);
  // a choice made in 3D carries over to the map's breadcrumb
  const select3d = useCallback((id) => {
    setSelected(id);
    if (id) setDomain(labels.get(id).domain);
  }, [labels]);
  const back = () => {
    if (selected && domain) openDomain(domain);
    else if (domain) home();
  };

  const showPanel = !narrow || panelOpen || selected;
  const showMap = () => {
    if (selected) setRequest({ type: 'star', id: selected });
    else if (domain) setRequest({ type: 'galaxy', id: domain });
    else setRequest({ type: 'all' });
    setMode('2d');
  };

  // keep the chosen cluster's chip in view when the row has to scroll
  useEffect(() => {
    chips.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [domain, mode]);
  const crumb = 'text-[12.5px] max-lg:min-h-[44px] text-[#9ab4ce] hover:text-[#eef2f7] shrink-0';
  const toggle = (on) => `h-9 max-lg:h-11 px-3 text-[11.5px] ${on ? 'bg-[rgba(154,180,206,0.16)] text-[#eef2f7]' : 'text-[#848e9b] hover:text-[#dde3ea]'}`;

  return (
    <div
      className="w-full h-full flex flex-col min-h-0"
      data-testid="signal-network-view"
      onKeyDown={(e) => { if (e.key === 'Escape') back(); }}
    >
      <div className="shrink-0 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between px-3 lg:px-5 py-2 border-b border-[rgba(221,227,234,0.06)]">
        <nav aria-label="Where you are" className={`${domain ? 'flex' : 'hidden lg:flex'} items-center gap-2 min-w-0`}>
          <button type="button" data-testid="breadcrumb-all" onClick={() => home()} className={crumb}>Universe</button>
          {domain && (
            <>
              <span className="text-[#848e9b]">/</span>
              <button type="button" onClick={() => openDomain(domain)} className={`${crumb} truncate`}>{labels.domains[domain]}</button>
            </>
          )}
          {selected && (
            <>
              <span className="text-[#848e9b]">/</span>
              <span className="text-[12.5px] text-[#eef2f7] truncate">{signalName(labels.get(selected))}</span>
            </>
          )}
          {!domain && (
            <span className="hidden sm:inline text-[12px] text-[#848e9b] truncate">
              {nodes.length.toLocaleString()} signals · {links.length.toLocaleString()} links · {domains.length} clusters
            </span>
          )}
        </nav>
        <div className="flex items-center gap-2">
          <Search graph={graph} onPick={openStar} />
          <div className="flex shrink-0 border border-[rgba(221,227,234,0.10)] uppercase tracking-[0.06em]">
            <button type="button" data-testid="signal-mode-2d" onClick={showMap} className={toggle(mode === '2d')}>Map · 2D</button>
            <button type="button" data-testid="signal-mode-3d" onClick={() => setMode('3d')} className={toggle(mode === '3d')}>Explorer · 3D</button>
          </div>
        </div>
      </div>

      {mode === '3d' ? (
        <div className="flex-1 min-h-0 relative">
          <SourceCredit className="absolute top-8 left-4 z-10" />
          <Explorer3D graph={graph} selected={selected} onSelect={select3d} narrow={narrow} />
        </div>
      ) : (
        <>
          <div ref={chips} className="shrink-0 flex gap-1.5 overflow-x-auto px-3 lg:px-5 py-2 border-b border-[rgba(221,227,234,0.06)]">
            {domains.map((d) => (
              <button
                key={d.id}
                type="button"
                data-testid={`domain-chip-${d.id}`}
                aria-pressed={domain === d.id}
                onClick={() => (domain === d.id ? home() : openDomain(d.id))}
                className={`shrink-0 flex items-center gap-1.5 h-7 max-lg:h-11 px-2.5 text-[11.5px] border ${domain === d.id ? 'border-[#9ab4ce] text-[#eef2f7] bg-[#161b22]' : 'border-[rgba(221,227,234,0.08)] text-[#a9b2be] hover:text-[#eef2f7]'}`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: STAR_COLORS[d.id] }} />
                {SHORT[d.id]}
              </button>
            ))}
          </div>
          <div className="flex-1 min-h-0 flex relative">
            <div className="flex-1 min-w-0 relative">
              <SourceCredit className="absolute top-2 left-3 z-10" />
              <StarMap
                universe={universe}
                labels={labels}
                selected={selected}
                near={near}
                domain={domain}
                request={request}
                onStar={openStar}
                onDomain={openDomain}
                onClear={home}
                compact={narrow}
                covered={narrow && selected ? 0.46 : 0}
              />
              {narrow && !showPanel && (
                <button
                  type="button"
                  data-testid="open-inspector"
                  onClick={() => setPanelOpen(true)}
                  className="absolute bottom-3 right-3 z-20 h-11 px-4 text-[13px] text-[#dde3ea] bg-[#10141a] border border-[rgba(221,227,234,0.14)]"
                >
                  Details
                </button>
              )}
            </div>
            {showPanel && (
              <NetworkPanel
                universe={universe}
                labels={labels}
                selected={selected}
                near={near}
                domain={domain}
                onDomain={openDomain}
                onStar={openStar}
                onClear={() => setSelected(null)}
                onClose={narrow ? () => { setSelected(null); setPanelOpen(false); } : undefined}
                className={narrow
                  ? 'absolute inset-x-0 bottom-0 z-30 max-h-[46%] border-t rounded-t-xl px-4 pt-3 pb-6'
                  : 'w-[290px] xl:w-[330px] shrink-0 border-l px-5 py-5'}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function SignalNetwork() {
  const state = useResource('network', { maxAgeMs: API_URL ? 5 * 60 * 1000 : Infinity });
  return (
    <DataGate state={state}>
      {(data) => (data.nodes.length ? <Network data={data} /> : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 px-6 text-center" data-testid="signal-network-view">
          <p className="text-[14px] text-[#dde3ea]">No links collected yet.</p>
          <p className="text-[12.5px] text-[#848e9b] max-w-sm">A link appears once at least two articles mention the same two things.</p>
        </div>
      ))}
    </DataGate>
  );
}
