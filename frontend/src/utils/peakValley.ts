export interface PeakValleyMarker {
  time: string;
  price: number;
  prominence: number;
  type: "peak" | "valley";
}

function calcProminence(prices: number[], idx: number, isPeak: boolean): number {
  const val = prices[idx];
  const cmp = isPeak
    ? (a: number, b: number) => a > b   // higher neighbor terminates scan
    : (a: number, b: number) => a < b;  // lower neighbor terminates scan
  const edgeAgg = isPeak ? Math.min : Math.max;

  let leftEdge = val;
  for (let i = idx - 1; i >= 0; i--) {
    if (cmp(prices[i], val)) break;
    leftEdge = edgeAgg(leftEdge, prices[i]);
  }

  let rightEdge = val;
  for (let i = idx + 1; i < prices.length; i++) {
    if (cmp(prices[i], val)) break;
    rightEdge = edgeAgg(rightEdge, prices[i]);
  }

  // prominence = distance from the peak/valley to the closer "escape" level
  const keyCol = isPeak ? Math.max(leftEdge, rightEdge) : Math.min(leftEdge, rightEdge);
  return Math.abs(val - keyCol);
}

/**
 * Find significant peaks and valleys using prominence filtering.
 *
 * @param data      OHLCV-shaped array with time, high, low fields
 * @param maxEach   Maximum number of peaks / valleys to return (top-N by prominence)
 * @param window    Half-window for local extremum detection (bars each side)
 */
export function findPeaksValleys(
  data: { time: string; high: number; low: number }[],
  maxEach = 8,
  window = 4,
): PeakValleyMarker[] {
  if (data.length < window * 2 + 1) return [];

  const highs = data.map((d) => d.high);
  const lows  = data.map((d) => d.low);

  const peaks:   PeakValleyMarker[] = [];
  const valleys: PeakValleyMarker[] = [];

  for (let i = window; i < data.length - window; i++) {
    // Peak: highest high in the window
    const hi = highs[i];
    let isPeak = true;
    for (let j = i - window; j <= i + window; j++) {
      if (j !== i && highs[j] >= hi) { isPeak = false; break; }
    }
    if (isPeak) {
      const prominence = calcProminence(highs, i, true);
      peaks.push({ time: data[i].time.split("T")[0], price: hi, prominence, type: "peak" });
    }

    // Valley: lowest low in the window
    const lo = lows[i];
    let isValley = true;
    for (let j = i - window; j <= i + window; j++) {
      if (j !== i && lows[j] <= lo) { isValley = false; break; }
    }
    if (isValley) {
      const prominence = calcProminence(lows, i, false);
      valleys.push({ time: data[i].time.split("T")[0], price: lo, prominence, type: "valley" });
    }
  }

  const topPeaks   = peaks.sort((a, b) => b.prominence - a.prominence).slice(0, maxEach);
  const topValleys = valleys.sort((a, b) => b.prominence - a.prominence).slice(0, maxEach);

  return [...topPeaks, ...topValleys].sort((a, b) => (a.time < b.time ? -1 : 1));
}

/**
 * Find peaks and valleys in a single value series (for line charts).
 */
export function findLineSeriesPeaksValleys(
  data: { time: string; value: number }[],
  maxEach = 6,
  window = 5,
): { time: string; value: number; type: "peak" | "valley" }[] {
  if (data.length < window * 2 + 1) return [];

  const values = data.map((d) => d.value);
  const peaks:   { time: string; value: number; type: "peak" | "valley" }[] = [];
  const valleys: { time: string; value: number; type: "peak" | "valley" }[] = [];

  for (let i = window; i < data.length - window; i++) {
    const v = values[i];
    let isPeak = true, isValley = true;
    for (let j = i - window; j <= i + window; j++) {
      if (j === i) continue;
      if (values[j] >= v) isPeak = false;
      if (values[j] <= v) isValley = false;
    }
    if (isPeak) {
      const prom = calcProminence(values, i, true);
      peaks.push({ time: data[i].time, value: v, type: "peak", ...(prom as any) });
    }
    if (isValley) {
      const prom = calcProminence(values, i, false);
      valleys.push({ time: data[i].time, value: v, type: "valley", ...(prom as any) });
    }
  }

  // Sort by prominence desc, keep top-N
  const withProm = (arr: typeof peaks, isPeak: boolean) =>
    arr
      .map((p) => ({ ...p, _prom: calcProminence(values, data.findIndex((d) => d.time === p.time), isPeak) }))
      .sort((a, b) => b._prom - a._prom)
      .slice(0, maxEach)
      .map(({ _prom, ...rest }) => rest);

  return [
    ...withProm(peaks, true),
    ...withProm(valleys, false),
  ].sort((a, b) => (a.time < b.time ? -1 : 1));
}
