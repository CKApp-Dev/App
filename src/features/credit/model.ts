// 學分保衛計算機: the lowest 第三次定期考 score that still brings the semester
// grade to 及格, from the other three grades; when no score can, whether the
// best grade left still gets a 補考 (40 and up) or means 重補修. Scores are handled as whole
// hundredths of a point, so 85.5 and 77.25 add up exactly, and every rounding
// leans the safe way: the score asked for is rounded up, what is already
// earned is rounded down.

/** Each grade's share of the semester grade, in percent. */
export const WEIGHTS = { first: 20, second: 20, regular: 40, third: 20 } as const;

/** The semester grade that passes (及格). */
export const PASSING = 60;

/** The lowest failing semester grade that still gets a 補考; under it, 重補修. */
export const MAKE_UP = 40;

/** The highest score a grade can have. */
export const MAX_SCORE = 100;

/** A typed score, in hundredths of a point (85.5 → 8550). */
export type ParsedScore = { kind: 'empty' } | { kind: 'invalid' } | { kind: 'score'; hundredths: number };

/** Up to three digits, then optionally a point and up to two decimals ("85." while typing). */
const SCORE = /^(\d{0,3})(?:\.(\d{0,2}))?$/;

/**
 * Reads a score field: blank is `empty`; anything but 0–100 with at most two
 * decimals is `invalid`. A comma counts as the decimal point (keyboards in
 * some locales offer only that).
 */
export function parseScore(text: string): ParsedScore {
  const trimmed = text.trim().replace(',', '.');
  if (!trimmed) return { kind: 'empty' };
  const match = SCORE.exec(trimmed);
  if (!match || (!match[1] && !match[2])) return { kind: 'invalid' };
  const hundredths = Number(match[1] || '0') * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return hundredths <= MAX_SCORE * 100 ? { kind: 'score', hundredths } : { kind: 'invalid' };
}

/** The three grades so far, in hundredths of a point. */
export interface KnownGrades {
  first: number;
  second: number;
  regular: number;
}

/** Semester points so far and the outcome; every value in hundredths of a point. */
export type Verdict =
  /** Passes even with 0 on the 第三次定期考. */
  | { kind: 'safe'; earned: number }
  /** Passes with at least `needed` on the 第三次定期考. */
  | { kind: 'needed'; earned: number; needed: number }
  /**
   * Even 100 on the 第三次定期考 leaves the semester grade at `best`, under
   * 及格 but at least 40: 補考, as long as the 第三次定期考 is at least
   * `makeUpNeeded`. (Out of reach means under 40 earned so far, so it is
   * never 0.)
   */
  | { kind: 'make-up'; earned: number; best: number; makeUpNeeded: number }
  /** Even 100 on the 第三次定期考 leaves the semester grade at `best`, under 40: 重補修. */
  | { kind: 'retake'; earned: number; best: number };

export function thirdExamVerdict({ first, second, regular }: KnownGrades): Verdict {
  // Semester points in ten-thousandths: hundredths of a point × percent.
  const earnedExact = first * WEIGHTS.first + second * WEIGHTS.second + regular * WEIGHTS.regular;
  const earned = Math.floor(earnedExact / 100);
  // The lowest 第三次定期考 score (hundredths) that brings the semester grade to `grade`.
  const neededFor = (grade: number) => Math.ceil((grade * 100 * 100 - earnedExact) / WEIGHTS.third);

  const needed = neededFor(PASSING);
  if (needed <= 0) return { kind: 'safe', earned };
  if (needed <= MAX_SCORE * 100) return { kind: 'needed', earned, needed };
  const best = Math.floor((earnedExact + MAX_SCORE * 100 * WEIGHTS.third) / 100);
  const makeUpNeeded = neededFor(MAKE_UP);
  if (makeUpNeeded <= MAX_SCORE * 100) return { kind: 'make-up', earned, best, makeUpNeeded };
  return { kind: 'retake', earned, best };
}

/** Hundredths of a point as the score students write: 5740 → "57.4", 6000 → "60". */
export function formatScore(hundredths: number): string {
  const whole = Math.floor(hundredths / 100);
  const decimals = String(hundredths % 100).padStart(2, '0').replace(/0+$/, '');
  return decimals ? `${whole}.${decimals}` : String(whole);
}
