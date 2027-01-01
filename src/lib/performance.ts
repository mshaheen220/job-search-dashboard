/** Timings shown in the performance panel. */
const MAX_SAMPLES = 100;
const timings = new Map<string, number[]>();

export function measure<T>(operation: string, fn: () => T): T {
    const start = performance.now();
    const result = fn();
    const samples = timings.get(operation) ?? [];
    samples.push(performance.now() - start);
    if (samples.length > MAX_SAMPLES) samples.shift();
    timings.set(operation, samples);
    return result;
}

export const getTimings = () => [...timings].map(([operation, samples]) => ({
    operation,
    calls: samples.length,
    avg: samples.reduce((a, b) => a + b, 0) / samples.length,
    min: Math.min(...samples),
    max: Math.max(...samples),
}));
