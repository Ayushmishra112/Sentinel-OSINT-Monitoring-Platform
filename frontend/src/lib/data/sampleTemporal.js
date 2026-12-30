// The sample time series, in the same shape as GET /api/temporal.
import { RANGES } from '../../data/temporalData';

export const SOURCE_NAMES = { satellite: 'Satellite', naval: 'Naval', aircraft: 'Aircraft', media: 'Media', cyber: 'Cyber' };

export const sampleTemporal = {
  ranges: Object.fromEntries(Object.entries(RANGES).map(([id, range]) => [id, { ...range, sourceNames: SOURCE_NAMES }])),
};
