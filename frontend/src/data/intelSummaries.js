// Prewritten sample text for the five sample hotspots. It is made up, and says
// only what the sample data says: no statistics, past events or comparisons.

export const INTEL_SUMMARIES = {
  'taiwan-strait': {
    headline:
      'Unusual clustering of surveillance-related signals detected near Taiwan Strait in the sample data.',
    body: [
      'Optical-band satellite revisits and unscheduled vessel formations appear together.',
      'A communications surge coincides with rerouted civil aviation corridors.',
      'Media attention is rising alongside the observed activity.',
    ],
    rationale: [
      'Synchronized ISR + naval activity in narrow geographic envelope',
      'Satellite, naval and communications signals are all listed',
      'Sample assessment for layout, not checked against any source',
    ],
  },
  'south-china-sea': {
    headline:
      'Persistent AIS transponder gaps and reef-construction signatures indicate a steady, structured presence shift.',
    body: [
      'Patrol aviation loiter time has expanded into adjacent flight information regions, with surface assets showing coordinated repositioning.',
      'Construction-grade signatures observed on three previously dormant features — moderate confidence of dual-use intent.',
      'Regional press is returning to territorial claims after the observed activity.',
    ],
    rationale: [
      'AIS dropout pattern matches deliberate masking signature',
      'Cross-source agreement (SAR + ELINT + OSINT)',
      'Sample assessment for layout, not checked against any source',
    ],
  },
  ukraine: {
    headline:
      'Composite anomaly index rising sharply — multi-domain pressure signals consistent with escalation envelope.',
    body: [
      'Long-range UAV launch signatures concentrated at three sites, alongside expanding EW jamming footprint to the east.',
      'Power-grid load anomalies across 7 oblasts appear alongside higher rail throughput.',
      'Open-source geolocation posts are rising along the front line.',
    ],
    rationale: [
      'Five signal types are listed as rising together',
      'Satellite revisit data overlaps the other signals',
      'Sample assessment for layout, not checked against any source',
    ],
  },
  'red-sea': {
    headline:
      'Maritime corridor stress signature emerging — shipping deviations and economic indicators decouple from baseline.',
    body: [
      'Vessel deviations along Bab-el-Mandeb +31% over 24h, with carrier-group telemetry suggesting counter-strike posture.',
      'Insurance premiums in maritime futures are rising sharply.',
      'Drone interception telemetry across 4 corridors indicates active engagement environment.',
    ],
    rationale: [
      'Shipping, economic and air signals are all listed',
      'Several actors are present in a narrow sea lane',
      'Sample assessment for layout, not checked against any source',
    ],
  },
  'arctic-zone': {
    headline:
      'Quiet but structured High-North activity — early-stage signal pattern, low-amplitude, high-persistence.',
    body: [
      'Acoustic readings from 3 hydrophone arrays appear with sensor airdrops over Svalbard.',
      'Northern sea route vessel registrations +22% month-over-month, suggesting infrastructure positioning.',
      'Strategic aviation patrols have become more regular.',
    ],
    rationale: [
      'Few signals, each at a low level',
      'Naval, shipping and air signals are listed',
      'Sample assessment for layout, not checked against any source',
    ],
  },
};

export const SYSTEM_ALERTS = [
  { id: 'a1', tier: 'CRITICAL', text: 'Sample: Ukraine corridor attention score is 95.' },
  { id: 'a2', tier: 'ELEVATED', text: 'Sample: Taiwan Strait media attention is rising.' },
  { id: 'a3', tier: 'ELEVATED', text: 'Sample: Red Sea insurance futures are rising.' },
  { id: 'a4', tier: 'GUARDED', text: 'Sample: Arctic acoustic activity is higher.' },
  { id: 'a5', tier: 'ELEVATED', text: 'Sample: ship transponder gaps persist near the Spratly Islands.' },
  { id: 'a6', tier: 'INFO', text: 'Every alert, score and event in this prototype is made-up sample data.' },
];
