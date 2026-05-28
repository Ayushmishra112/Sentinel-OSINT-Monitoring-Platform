// Sentinel — Global system metrics shown in left panel + splash.

export const SYSTEM_METRICS = {
  activeAnomalies: 47,
  monitoredRegions: 128,
  sensorsOnline: 1284,
  collectionLatencyMs: 42,
  attentionIndex: 73.4,
  threatLevel: 'ELEVATED',
  systemStatus: 'NOMINAL',
  uplinkLatency: 18,
  grid: 'GLOBAL-INTEL-GRID v3.1.7',
};

export const STARTUP_SEQUENCE = [
  { label: 'Bootstrapping kernel modules', ms: 600 },
  { label: 'Authenticating ISR uplinks', ms: 700 },
  { label: 'Synchronizing satellite constellations', ms: 800 },
  { label: 'Calibrating attention-flow models', ms: 700 },
  { label: 'Indexing global media velocity', ms: 600 },
  { label: 'Activating anomaly detection grid', ms: 700 },
  { label: 'Sentinel online — handshake nominal', ms: 700 },
];
