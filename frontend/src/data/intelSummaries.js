// Sentinel — Static intelligence-grade mock summaries.
// Believable, concise, slightly mysterious. Anomaly framing only.

export const INTEL_SUMMARIES = {
  'taiwan-strait': {
    headline:
      'Unusual clustering of surveillance-related signals detected near Taiwan Strait within the last 12 hours.',
    body: [
      'Cross-domain correlation between optical-band revisit cadence and unscheduled vessel formations exceeds baseline by 3.4σ.',
      'Communications surge across monitored channels coincides with rerouted civil aviation corridors — pattern matches prior posture-shift episodes.',
      'Media velocity index now leads observable signals by an estimated 90 minutes, suggesting elevated public-attention sensitivity.',
    ],
    rationale: [
      'Synchronized ISR + naval activity in narrow geographic envelope',
      'Independent confirmation across 3 collection disciplines',
      'Historical analog: 7 of last 9 similar clusters preceded posture changes',
    ],
  },
  'south-china-sea': {
    headline:
      'Persistent AIS transponder gaps and reef-construction signatures indicate a steady, structured presence shift.',
    body: [
      'Patrol aviation loiter time has expanded into adjacent flight information regions, with surface assets showing coordinated repositioning.',
      'Construction-grade signatures observed on three previously dormant features — moderate confidence of dual-use intent.',
      'Regional press cycle re-engages on territorial framing, lagging observable activity by ~6 hours.',
    ],
    rationale: [
      'AIS dropout pattern matches deliberate masking signature',
      'Cross-source agreement (SAR + ELINT + OSINT)',
      'Sustained, not transient, behavior across 72h window',
    ],
  },
  ukraine: {
    headline:
      'Composite anomaly index rising sharply — multi-domain pressure signals consistent with escalation envelope.',
    body: [
      'Long-range UAV launch signatures concentrated at three sites, alongside expanding EW jamming footprint to the east.',
      'Power-grid load anomalies across 7 oblasts correlate with rail throughput +44% above 36-hour baseline.',
      'OSINT geolocation velocity is the highest observed in the current monitoring window — confidence: HIGH.',
    ],
    rationale: [
      'Five independent disciplines moving in the same direction',
      'Logistics and EW posture changes typically precede kinetic windows',
      'Confidence supported by overlapping satellite revisit data',
    ],
  },
  'red-sea': {
    headline:
      'Maritime corridor stress signature emerging — shipping deviations and economic indicators decouple from baseline.',
    body: [
      'Vessel deviations along Bab-el-Mandeb +31% over 24h, with carrier-group telemetry suggesting counter-strike posture.',
      'Insurance premium futures show abnormal kurtosis — financial markets pricing in tail risk faster than newsflow.',
      'Drone interception telemetry across 4 corridors indicates active engagement environment.',
    ],
    rationale: [
      'Economic signals leading kinetic indicators (rare pattern)',
      'Multi-actor presence in compressed maritime envelope',
      'Persistent, not episodic, deviations',
    ],
  },
  'arctic-zone': {
    headline:
      'Quiet but structured High-North activity — early-stage signal pattern, low-amplitude, high-persistence.',
    body: [
      'Sub-surface acoustic anomalies across 3 hydrophone arrays align with sensor-airdrop pattern over Svalbard sector.',
      'Northern sea route vessel registrations +22% month-over-month, suggesting infrastructure positioning.',
      'Strategic aviation patrol cadence has shifted from probabilistic to schedule-driven — confidence: MODERATE.',
    ],
    rationale: [
      'Behavior is structural, not reactive',
      'Cross-domain coherence over a 30-day window',
      'Historically a precursor signature in 4 of 6 analogs',
    ],
  },
};

export const SYSTEM_ALERTS = [
  { id: 'a1', tier: 'CRITICAL', text: 'Ukraine corridor anomaly index crosses 95 — multi-discipline confluence.' },
  { id: 'a2', tier: 'ELEVATED', text: 'Taiwan Strait media velocity leads observable signals by ~90m.' },
  { id: 'a3', tier: 'ELEVATED', text: 'Red Sea insurance futures decouple from baseline volatility.' },
  { id: 'a4', tier: 'GUARDED', text: 'Arctic sub-surface acoustic envelope expanded over 72h.' },
  { id: 'a5', tier: 'INFO', text: 'Sentinel grid health nominal — 1,284 sensors online.' },
  { id: 'a6', tier: 'ELEVATED', text: 'SCS AIS transponder gap clusters persist across Spratly corridor.' },
  { id: 'a7', tier: 'INFO', text: 'OSINT collection cadence increased to 14s mean refresh.' },
];
