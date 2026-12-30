// The whole sample dataset. The backend serves a copy of it (see sample.test.js).
// The app imports the three parts separately, so that each view loads only its own.
export { sampleDashboard } from './sampleDashboard';
export { sampleTemporal, SOURCE_NAMES } from './sampleTemporal';
export { sampleNetwork } from './sampleNetwork';
