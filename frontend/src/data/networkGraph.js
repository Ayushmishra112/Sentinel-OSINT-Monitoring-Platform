// Sentinel — Signal Network mock graph — dense intelligence topology.
// Cool palette. ~60 nodes with rich cross-connections.

const TYPE_COLOR = {
  region: '#c47866',     // muted coral — region anchors
  satellite: '#9ab4ce',  // steel blue
  aircraft: '#a8b8c9',   // cool dust
  naval: '#8aa3bb',      // deeper steel
  media: '#b8c2cf',      // cool stone
  cyber: '#8a90b5',      // cool indigo
  economic: '#7c9b8e',   // cool sage
};

const node = (id, name, type, val) => ({ id, name, type, val, color: TYPE_COLOR[type] });

export const GRAPH_NODES = [
  // ─── Region anchors (5)
  node('r-taiwan', 'Taiwan Strait', 'region', 24),
  node('r-scs', 'South China Sea', 'region', 20),
  node('r-ukr', 'Ukraine Corridor', 'region', 26),
  node('r-red', 'Red Sea', 'region', 22),
  node('r-arc', 'Arctic Zone', 'region', 18),

  // ─── ISR / Satellites (8)
  node('s-leo-1', 'LEO Constellation Δ-9', 'satellite', 11),
  node('s-leo-2', 'LEO Sensor Tier-B', 'satellite', 10),
  node('s-geo-1', 'GEO Sensor Ring-3', 'satellite', 12),
  node('s-geo-2', 'GEO Imaging Belt-2', 'satellite', 11),
  node('s-radar', 'SAR Revisit Cluster', 'satellite', 12),
  node('s-elint', 'ELINT Listening Mesh', 'satellite', 10),
  node('s-meo', 'MEO Relay Network', 'satellite', 9),
  node('s-thermal', 'Thermal-Band Pass', 'satellite', 9),

  // ─── Aircraft activity (8)
  node('a-pat', 'Patrol Aviation Track', 'aircraft', 10),
  node('a-uav', 'UAV Launch Signatures', 'aircraft', 13),
  node('a-aew', 'AEW Loiter Pattern', 'aircraft', 9),
  node('a-tank', 'Refuelling Tracks', 'aircraft', 8),
  node('a-civ', 'Civil Aviation Reroute', 'aircraft', 8),
  node('a-rec', 'Recon Sortie Cadence', 'aircraft', 10),
  node('a-helo', 'Rotary Asset Movement', 'aircraft', 7),
  node('a-strat', 'Strategic Bomber Track', 'aircraft', 11),

  // ─── Naval (8)
  node('n-carrier', 'Carrier Group Movement', 'naval', 14),
  node('n-sub', 'Sub-Surface Acoustics', 'naval', 11),
  node('n-ais', 'AIS Transponder Gaps', 'naval', 12),
  node('n-merch', 'Commercial Deviation', 'naval', 9),
  node('n-escort', 'Escort Formation Shift', 'naval', 9),
  node('n-port', 'Port Cluster Throughput', 'naval', 10),
  node('n-amph', 'Amphibious Exercise Trace', 'naval', 10),
  node('n-mine', 'Mine-Counter Activity', 'naval', 8),

  // ─── Media velocity (7)
  node('m-vel', 'Media Velocity Spike', 'media', 15),
  node('m-osint', 'OSINT Clustering', 'media', 13),
  node('m-tg', 'Telegram Surge Index', 'media', 10),
  node('m-state', 'State-Media Tonal Shift', 'media', 11),
  node('m-wire', 'Wire-Service Cadence', 'media', 9),
  node('m-geo', 'Geolocation Volume', 'media', 12),
  node('m-rumor', 'Rumour-Lane Probability', 'media', 8),

  // ─── Cyber / Comms (8)
  node('c-grid', 'Grid Anomaly Pattern', 'cyber', 11),
  node('c-comm', 'Communication Surge', 'cyber', 13),
  node('c-ew', 'EW Jamming Footprint', 'cyber', 10),
  node('c-dns', 'DNS Resolution Anomaly', 'cyber', 8),
  node('c-tor', 'Anonymising Traffic', 'cyber', 8),
  node('c-bgp', 'BGP Path Volatility', 'cyber', 9),
  node('c-cert', 'Certificate Anomaly', 'cyber', 7),
  node('c-ot', 'OT/SCADA Probe Pattern', 'cyber', 10),

  // ─── Economic (8)
  node('e-ins', 'Insurance Premium Δ', 'economic', 10),
  node('e-log', 'Rail / Shipping Throughput', 'economic', 11),
  node('e-fx', 'FX Volatility Cluster', 'economic', 9),
  node('e-oil', 'Energy Futures Skew', 'economic', 10),
  node('e-grain', 'Commodity Flow Shift', 'economic', 8),
  node('e-cds', 'Sovereign CDS Move', 'economic', 9),
  node('e-equity', 'Defence Equity Volume', 'economic', 8),
  node('e-cargo', 'Cargo Rate Δ', 'economic', 9),
];

const link = (s, t) => ({ source: s, target: t });

export const GRAPH_LINKS = [
  // Taiwan cluster
  link('r-taiwan', 's-leo-1'),
  link('r-taiwan', 's-radar'),
  link('r-taiwan', 's-elint'),
  link('r-taiwan', 'a-pat'),
  link('r-taiwan', 'a-aew'),
  link('r-taiwan', 'n-carrier'),
  link('r-taiwan', 'n-escort'),
  link('r-taiwan', 'n-port'),
  link('r-taiwan', 'm-vel'),
  link('r-taiwan', 'm-state'),
  link('r-taiwan', 'c-comm'),
  link('r-taiwan', 'a-civ'),

  // SCS cluster
  link('r-scs', 'n-ais'),
  link('r-scs', 'n-merch'),
  link('r-scs', 'a-pat'),
  link('r-scs', 's-radar'),
  link('r-scs', 's-thermal'),
  link('r-scs', 'm-osint'),
  link('r-scs', 'a-rec'),
  link('r-scs', 'n-amph'),

  // Ukraine cluster
  link('r-ukr', 'a-uav'),
  link('r-ukr', 'a-strat'),
  link('r-ukr', 'a-tank'),
  link('r-ukr', 'c-grid'),
  link('r-ukr', 'c-ew'),
  link('r-ukr', 'c-ot'),
  link('r-ukr', 'm-vel'),
  link('r-ukr', 'm-geo'),
  link('r-ukr', 'm-tg'),
  link('r-ukr', 's-leo-1'),
  link('r-ukr', 's-leo-2'),
  link('r-ukr', 'e-log'),
  link('r-ukr', 'e-grain'),
  link('r-ukr', 'e-cds'),

  // Red Sea cluster
  link('r-red', 'n-carrier'),
  link('r-red', 'n-merch'),
  link('r-red', 'a-uav'),
  link('r-red', 'a-helo'),
  link('r-red', 'e-ins'),
  link('r-red', 'e-oil'),
  link('r-red', 'e-cargo'),
  link('r-red', 'm-osint'),
  link('r-red', 's-geo-1'),
  link('r-red', 's-geo-2'),

  // Arctic cluster
  link('r-arc', 'n-sub'),
  link('r-arc', 'n-mine'),
  link('r-arc', 's-geo-2'),
  link('r-arc', 's-meo'),
  link('r-arc', 'a-pat'),
  link('r-arc', 'a-strat'),
  link('r-arc', 'e-log'),
  link('r-arc', 'e-cargo'),

  // ─── Cross-signal correlations (the web)
  link('s-leo-1', 's-leo-2'),
  link('s-leo-1', 'a-uav'),
  link('s-geo-1', 's-geo-2'),
  link('s-geo-1', 'a-rec'),
  link('s-radar', 'n-ais'),
  link('s-elint', 'c-comm'),
  link('s-elint', 'c-ew'),
  link('s-thermal', 'a-strat'),
  link('s-meo', 'c-comm'),
  link('a-pat', 'a-aew'),
  link('a-tank', 'a-strat'),
  link('a-uav', 'a-helo'),
  link('a-rec', 'a-pat'),
  link('n-carrier', 'a-pat'),
  link('n-carrier', 'a-aew'),
  link('n-escort', 'n-carrier'),
  link('n-port', 'n-merch'),
  link('n-amph', 'n-escort'),
  link('n-sub', 'n-mine'),
  link('c-grid', 'e-log'),
  link('c-comm', 'm-vel'),
  link('c-comm', 'm-tg'),
  link('c-ot', 'c-grid'),
  link('c-bgp', 'c-dns'),
  link('c-dns', 'c-tor'),
  link('c-cert', 'c-dns'),
  link('m-osint', 'c-comm'),
  link('m-osint', 'm-geo'),
  link('m-state', 'm-wire'),
  link('m-vel', 'm-wire'),
  link('m-rumor', 'm-tg'),
  link('m-geo', 'm-osint'),
  link('e-ins', 'e-cargo'),
  link('e-oil', 'e-fx'),
  link('e-fx', 'e-cds'),
  link('e-equity', 'e-cds'),
  link('e-grain', 'e-log'),
  link('e-cargo', 'n-merch'),
  link('e-oil', 'r-red'),
  link('e-cds', 'r-ukr'),
];
