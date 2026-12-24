export interface MemorySampler {
  /** Stops sampling and returns the highest value seen. */
  stop(): number;
  /** Number of failed samples, for display (sampling failure never stops a scan). */
  failures(): number;
}

/**
 * Samples a memory reader on a timer and tracks the peak (E01-REQ-14).
 * A failed or non-finite sample is counted and ignored.
 */
export function startMemorySampler(
  read: () => Promise<number>,
  initial: number,
  intervalMs = 100,
): MemorySampler {
  let peak = initial;
  let failed = 0;
  const sample = () =>
    read().then(
      v => {
        if (Number.isFinite(v)) {
          peak = Math.max(peak, v);
        } else {
          failed += 1;
        }
      },
      () => {
        failed += 1;
      },
    );
  const id = setInterval(sample, intervalMs);
  return {
    stop: () => {
      clearInterval(id);
      return peak;
    },
    failures: () => failed,
  };
}
