// Sentinel — Dense Signal Topology
// Procedurally generates a large, clustered knowledge-map style graph
// (~1500 nodes) across 12 geopolitical THREAT DOMAINS.
// Muted multi-hue palette per the user's locked aesthetic (1B).

// ─── 12 Threat Domains ────────────────────────────────────────────────────
// Color values are desaturated / cool-shifted to feel intelligence-grade.
export const DOMAINS = [
  { id: 'cyber',     label: 'Cyber Operations',        color: '#8a90b5', accent: '#a4a9c6' },
  { id: 'military',  label: 'Military Posture',        color: '#7c8a9c', accent: '#98a3b3' },
  { id: 'economic',  label: 'Economic Pressure',       color: '#7c9b8e', accent: '#9ab4a9' },
  { id: 'political', label: 'Political Instability',   color: '#a08aa8', accent: '#bba3c2' },
  { id: 'energy',    label: 'Energy Security',         color: '#a89478', accent: '#c4b294' },
  { id: 'health',    label: 'Biosecurity & Health',    color: '#8aaa9e', accent: '#a8c4ba' },
  { id: 'climate',   label: 'Climate & Environment',   color: '#6b96a3', accent: '#8eb4c0' },
  { id: 'infowar',   label: 'Information Warfare',     color: '#b09096', accent: '#c8aab0' },
  { id: 'maritime',  label: 'Maritime Activity',       color: '#6a88ae', accent: '#8aa6c8' },
  { id: 'space',     label: 'Space & ISR',             color: '#b8c2cf', accent: '#d4dce6' },
  { id: 'diplomat',  label: 'Diplomatic Channels',     color: '#a89aa6', accent: '#c2b6c0' },
  { id: 'critinf',   label: 'Critical Infrastructure', color: '#9aa28a', accent: '#b8bea8' },
];

// Color lookup
export const DOMAIN_COLORS = DOMAINS.reduce((acc, d) => {
  acc[d.id] = d.color;
  acc[`${d.id}_accent`] = d.accent;
  return acc;
}, {});

// ─── Topic vocabularies per domain ────────────────────────────────────────
// These produce believable node names; we mix prefix + base + suffix.
const VOCAB = {
  cyber: {
    base: ['APT-Cluster','Zero-Day Vector','Ransomware Wave','Credential Drop','Botnet Pulse','Supply-Chain Implant','DNS Anomaly','TLS Fingerprint','C2 Beacon','Exfil Channel','Side-Channel Echo','Firmware Drift','Cred-Stuffing Spike','Phishing Surge','Lateral Trace'],
    suffix: ['Bravo','Sigma','Delta','Echo','Kilo','Omega','Praetor','Lyra','Castor','Aegis','Nyx','Pyxis','Vega','Atlas','Ursa']
  },
  military: {
    base: ['Brigade Reposition','Armor Concentration','SAM Activation','Airbase Loiter','Force Posture','Mobilization Order','Joint Exercise','Reserve Call-Up','Logistic Convoy','Rotor Loiter','Carrier Group','Forward Deploy','Garrison Shift','Range Activation','Fire-Control Lock'],
    suffix: ['North','South','East','West','Theatre','Sector 4','Sector 7','Arc','Belt','Ridge','Flank','Wing','Corps','Group','Axis']
  },
  economic: {
    base: ['Sanctions Vector','Capital Flight','Commodity Squeeze','Trade Re-route','Currency Pressure','SWIFT Anomaly','Bond Spread','Export Halt','Supply Hedge','Reserve Movement','Tariff Pulse','Sovereign Risk','Equity Drawdown','FX Volatility','Insurance Premium'],
    suffix: ['Tier-1','Tier-2','Tier-3','Region A','Region B','Cluster K','Bloc-7','Bloc-9','Lane','Channel','Window','Quarter','Cycle','Ledger','Notional']
  },
  political: {
    base: ['Cabinet Reshuffle','Protest Cluster','Coalition Fracture','Election Tension','Civil Unrest','Faction Split','Parliament Walkout','Strike Wave','Referendum Push','Power Vacuum','Judiciary Friction','Constitution Edit','Mandate Challenge','Succession Risk','Provincial Revolt'],
    suffix: ['Phase-I','Phase-II','Phase-III','Wave','Surge','Latent','Acute','Persistent','Episodic','Chronic','Spiking','Dormant','Reactivated','Crested','Cooling']
  },
  energy: {
    base: ['LNG Spike','Pipeline Drift','Refinery Halt','Grid Imbalance','Reactor Status','Drilling Permit','Storage Drawdown','Strategic Release','Capacity Cut','Sanction-Bypass Flow','Tanker Diversion','OPEC Signal','Spot-Price Surge','Hub Anomaly','Coal Dispatch'],
    suffix: ['Brent','WTI','Urals','Henry','Dutch','Asia-Pac','EMEA','LatAm','MENA','Caspian','Norse','Gulf','Atlantic','Pacific','Indo']
  },
  health: {
    base: ['Outbreak Cluster','Pathogen Variant','Vaccine Stockpile','Border Health Brief','Hospital Saturation','Surveillance Lapse','Lab Leak Signal','Wastewater Spike','Zoonotic Cross','Mortality Drift','Antiviral Stock','PPE Reserve','Cold-Chain Break','Genomic Sequence','Reagent Shortage'],
    suffix: ['Alpha','Beta','Gamma','Delta','Epsilon','Zeta','Iota','Kappa','Lambda','Mu','Nu','Xi','Omicron','Pi','Rho']
  },
  climate: {
    base: ['Drought Index','Flood Pulse','Cyclone Track','Heat Anomaly','Ice-Sheet Drift','Wildfire Plume','Crop Failure','Glacier Retreat','Sea-Level Bench','Air-Quality Spike','Aquifer Drop','Storm Surge','Monsoon Shift','Permafrost Melt','Coral Stress'],
    suffix: ['Q1','Q2','Q3','Q4','Belt','Basin','Plateau','Range','Delta','Gulf','Sea','Bay','Strait','Plain','Highland']
  },
  infowar: {
    base: ['Narrative Injection','Deepfake Burst','Bot Amplification','Astroturf Cluster','Doxxing Wave','Disinfo Cascade','Coordinated Posting','Influence Op','Persona Network','State-Backed Outlet','Algorithmic Boost','Image Hash Match','Trend Hijack','Channel Takeover','Forgery Drop'],
    suffix: ['EN','RU','ZH','FA','AR','ES','FR','PT','TR','UR','HI','KO','VI','ID','SW']
  },
  maritime: {
    base: ['AIS Blackout','Hull Profile','Loiter Pattern','Convoy Density','Tanker Cluster','Naval Picket','Submarine Echo','Choke-Point Pressure','Port Closure','Insurance Premium','Carrier Loiter','Boarding Incident','Smuggling Route','Fisheries Anomaly','Buoy Drift'],
    suffix: ['Hormuz','Malacca','Bab','Suez','Bosphorus','Gibraltar','Magellan','Bering','Sunda','Lombok','Kerch','Taiwan','Java','Denmark','Ormoc']
  },
  space: {
    base: ['LEO Pass','GEO Dwell','SAR Revisit','ELINT Listen','Constellation Drift','Orbit Maneuver','Reentry Forecast','Anti-Sat Test','Conjunction Risk','Ground-Station Lapse','Telemetry Gap','Plume Detection','Optical Flash','RF Bloom','Imaging Tasking'],
    suffix: ['Δ-1','Δ-3','Δ-7','Δ-9','Ω-2','Ω-5','Σ-1','Σ-4','Λ-2','Λ-6','Γ-1','Γ-3','Π-2','Π-5','Φ-1']
  },
  diplomat: {
    base: ['Demarche Issued','Envoy Recall','Backchannel Open','Summit Scheduled','Treaty Suspension','UN Veto Signal','Bilateral Cooling','Mediation Track','Embassy Withdrawal','Joint Statement','Aid Suspension','Cultural Pause','Visa Restriction','Delegation Visit','Communiqué Draft'],
    suffix: ['G7','G20','UNSC','OECD','BRICS','SCO','ASEAN','EU','AU','OAS','GCC','NATO','OSCE','APEC','CSTO']
  },
  critinf: {
    base: ['Substation Trip','Water-System Probe','Rail Switch Anomaly','Port SCADA Ping','Telecom Outage','DNS Root Probe','Subsea Cable','GPS Spoofing','Power Curtailment','Refinery SCADA','Hospital Network','Banking Gateway','Cloud Region','Data-Center Cooling','5G Core Anomaly'],
    suffix: ['Region-N','Region-S','Region-E','Region-W','Block-A','Block-B','Tier-1','Tier-2','Backbone','Edge','Core','Spine','Leaf','Ring','Star']
  },
};

// ─── Generation ───────────────────────────────────────────────────────────
// Deterministic PRNG so the graph stays stable between renders/reloads.
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(0xC0FFEE);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];

// Per-domain node counts (varied for visual interest — total ~1500)
const NODE_DISTRIBUTION = {
  cyber: 180,
  military: 160,
  economic: 150,
  political: 140,
  energy: 110,
  health: 90,
  climate: 90,
  infowar: 130,
  maritime: 120,
  space: 100,
  diplomat: 80,
  critinf: 150,
};

const NODES = [];
const LINKS = [];

// Build nodes
DOMAINS.forEach((dom) => {
  const count = NODE_DISTRIBUTION[dom.id];
  const v = VOCAB[dom.id];

  // Identify ~6-10 "anchor" nodes per cluster (larger, named more semantically)
  const anchorCount = 6 + Math.floor(rng() * 5);
  for (let i = 0; i < count; i++) {
    const isAnchor = i < anchorCount;
    const base = pick(v.base);
    const suffix = pick(v.suffix);
    const name = `${base} ${suffix}`;
    const val = isAnchor
      ? 6 + Math.floor(rng() * 6)        // anchors: 6-11
      : 1 + Math.floor(rng() * 3);        // regular: 1-3
    NODES.push({
      id: `${dom.id}-${i}`,
      name,
      domain: dom.id,
      isAnchor,
      val,
      color: isAnchor ? dom.accent : dom.color,
    });
  }
});

// Build intra-cluster links (dense within cluster)
DOMAINS.forEach((dom) => {
  const clusterNodes = NODES.filter((n) => n.domain === dom.id);
  const anchors = clusterNodes.filter((n) => n.isAnchor);
  const rest = clusterNodes.filter((n) => !n.isAnchor);

  // Connect every non-anchor to 1-3 anchors (hub-spoke skeleton)
  rest.forEach((node) => {
    const linkCount = 1 + Math.floor(rng() * 3);
    const used = new Set();
    for (let i = 0; i < linkCount; i++) {
      const anchor = anchors[Math.floor(rng() * anchors.length)];
      if (!used.has(anchor.id)) {
        used.add(anchor.id);
        LINKS.push({ source: node.id, target: anchor.id, intra: true });
      }
    }
  });

  // Random sprinkle of peer-to-peer links among non-anchors
  const peerLinkCount = Math.floor(clusterNodes.length * 0.4);
  for (let i = 0; i < peerLinkCount; i++) {
    const a = clusterNodes[Math.floor(rng() * clusterNodes.length)];
    const b = clusterNodes[Math.floor(rng() * clusterNodes.length)];
    if (a.id !== b.id) {
      LINKS.push({ source: a.id, target: b.id, intra: true });
    }
  }

  // Anchor mesh: connect anchors among themselves
  for (let i = 0; i < anchors.length; i++) {
    for (let j = i + 1; j < anchors.length; j++) {
      if (rng() < 0.55) {
        LINKS.push({ source: anchors[i].id, target: anchors[j].id, intra: true });
      }
    }
  }
});

// Build cross-cluster bridges (sparse, mostly anchor-to-anchor across domains)
const allAnchors = NODES.filter((n) => n.isAnchor);
for (let i = 0; i < allAnchors.length; i++) {
  for (let j = i + 1; j < allAnchors.length; j++) {
    const a = allAnchors[i];
    const b = allAnchors[j];
    if (a.domain === b.domain) continue;
    // probability low — keeps clusters visually distinct
    if (rng() < 0.025) {
      LINKS.push({ source: a.id, target: b.id, intra: false });
    }
  }
}

// Also a few non-anchor cross links (information bleed)
const crossBleedCount = 180;
for (let i = 0; i < crossBleedCount; i++) {
  const a = NODES[Math.floor(rng() * NODES.length)];
  const b = NODES[Math.floor(rng() * NODES.length)];
  if (a.id !== b.id && a.domain !== b.domain) {
    LINKS.push({ source: a.id, target: b.id, intra: false });
  }
}

export const GRAPH_NODES_DENSE = NODES;
export const GRAPH_LINKS_DENSE = LINKS;

// Domain summary stats (used by inspector & centroid labels)
export const DOMAIN_STATS = DOMAINS.map((d) => ({
  ...d,
  nodeCount: NODES.filter((n) => n.domain === d.id).length,
  anchorCount: NODES.filter((n) => n.domain === d.id && n.isAnchor).length,
}));
