// A percentage change with exactly one sign: +18.2%, -5.0%.
export const formatDelta = (value) => `${value < 0 ? '' : '+'}${value.toFixed(1)}%`;
