// Turns the pen's raw samples into a smooth line as it is drawn. Pure, in page
// units, so it is unit-tested.

/** Screen points a sample must move the line by to be kept. */
const SPACING = 0.9;
/** Screen points: shakes well under this are evened out, moves over it are followed exactly. */
const SHAKE = 4;
/** How much of a tiny move is followed at once. */
const STEADY = 0.35;
/** Pressure settles over about this many milliseconds; a stylus reports it in uneven steps. */
const PRESSURE_MS = 15;
/** Screen points the line may be drawn ahead of the pen. */
const MAX_AHEAD = 24;
/** Above this many device pixels to a page unit, points a tenth of a unit apart would show as steps. */
const FINE_SCALE = 3;

export interface InkTrace {
  /** x, y pairs: the line so far, evened out. */
  pts: number[];
  /** One per point, or null without a stylus that reports it. */
  pressures: number[] | null;
  /** Where the evened-out line is, before rounding. */
  smoothX: number;
  smoothY: number;
  /** Where the pen really is; the line always ends here. */
  tipX: number;
  tipY: number;
  pressure: number;
  time: number;
}

export interface InkSample {
  x: number;
  y: number;
  pressure: number;
  /** Milliseconds. */
  time: number;
}

/** Decimals worth keeping at a zoom, in device pixels per page unit. */
export function decimalsAt(scale: number): number {
  return scale > FINE_SCALE ? 2 : 1;
}

function round(value: number, decimals: number): number {
  const unit = 10 ** decimals;
  return Math.round(value * unit) / unit;
}

export function startInk({ x, y, pressure, time }: InkSample, pressed: boolean, decimals: number): InkTrace {
  return {
    pts: [round(x, decimals), round(y, decimals)],
    pressures: pressed ? [round(pressure, 2)] : null,
    smoothX: x,
    smoothY: y,
    tipX: x,
    tipY: y,
    pressure,
    time,
  };
}

/** Adds a sample; `scale` is screen points per page unit. */
export function extendInk(ink: InkTrace, { x, y, pressure, time }: InkSample, scale: number, decimals: number) {
  ink.tipX = x;
  ink.tipY = y;
  ink.pressure += (pressure - ink.pressure) * (1 - Math.exp(-Math.max(1, time - ink.time) / PRESSURE_MS));
  ink.time = time;
  const dx = x - ink.smoothX;
  const dy = y - ink.smoothY;
  // The further the pen is from the line the closer it is followed, so quick
  // strokes and corners stay sharp and only a slow hand's shake goes.
  const follow = Math.min(1, STEADY + ((1 - STEADY) * Math.hypot(dx, dy) * scale) / SHAKE);
  ink.smoothX += dx * follow;
  ink.smoothY += dy * follow;
  const n = ink.pts.length;
  if (Math.hypot(ink.smoothX - ink.pts[n - 2], ink.smoothY - ink.pts[n - 1]) * scale < SPACING) return;
  ink.pts.push(round(ink.smoothX, decimals), round(ink.smoothY, decimals));
  ink.pressures?.push(round(ink.pressure, 2));
}

/** The line up to the pen itself, and through `ahead`: x, y pairs where the pen is expected next. */
export function inkPoints(ink: InkTrace, scale: number, decimals: number, ahead: readonly number[] = []): { pts: number[]; pressures?: number[] } {
  const pts = [...ink.pts];
  const add = (x: number, y: number, apart: number) => {
    const n = pts.length;
    if (Math.hypot(x - pts[n - 2], y - pts[n - 1]) * scale < apart) return;
    pts.push(round(x, decimals), round(y, decimals));
  };
  // A dot stays a dot.
  add(ink.tipX, ink.tipY, pts.length === 2 ? SPACING : 0.2);
  if (pts.length > 2) {
    for (let i = 0; i + 1 < ahead.length; i += 2) {
      if (Math.hypot(ahead[i] - ink.tipX, ahead[i + 1] - ink.tipY) * scale > MAX_AHEAD) break;
      add(ahead[i], ahead[i + 1], SPACING);
    }
  }
  if (!ink.pressures) return { pts };
  const pressures = [...ink.pressures];
  while (pressures.length < pts.length / 2) pressures.push(round(ink.pressure, 2));
  return { pts, pressures };
}
