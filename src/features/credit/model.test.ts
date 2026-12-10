import { describe, expect, test } from '@jest/globals';

import { formatScore, parseScore, thirdExamVerdict } from './model';

describe('parseScore', () => {
  test('blank (or only spaces) is empty, not an error', () => {
    expect(parseScore('')).toEqual({ kind: 'empty' });
    expect(parseScore('  ')).toEqual({ kind: 'empty' });
  });

  test('whole and decimal scores, in hundredths', () => {
    expect(parseScore('0')).toEqual({ kind: 'score', hundredths: 0 });
    expect(parseScore('85')).toEqual({ kind: 'score', hundredths: 8500 });
    expect(parseScore('85.5')).toEqual({ kind: 'score', hundredths: 8550 });
    expect(parseScore('77.25')).toEqual({ kind: 'score', hundredths: 7725 });
    expect(parseScore('.5')).toEqual({ kind: 'score', hundredths: 50 });
    expect(parseScore('100')).toEqual({ kind: 'score', hundredths: 10000 });
  });

  test('a trailing point while typing reads as the whole score', () => {
    expect(parseScore('85.')).toEqual({ kind: 'score', hundredths: 8500 });
  });

  test('a decimal comma counts as the point', () => {
    expect(parseScore('85,5')).toEqual({ kind: 'score', hundredths: 8550 });
  });

  test('over 100, three decimals, signs or letters are invalid', () => {
    for (const text of ['100.01', '101', '1000', '85.333', '-5', 'abc', '.', '8 5']) {
      expect(parseScore(text)).toEqual({ kind: 'invalid' });
    }
  });
});

describe('thirdExamVerdict', () => {
  const grades = (first: number, second: number, regular: number) => ({
    first: first * 100,
    second: second * 100,
    regular: regular * 100,
  });

  test('needs 300 − first − second − 2 × regular on the 20% exam', () => {
    // 0.2 × 70 + 0.2 × 65 + 0.4 × 80 = 59 points; 5 × 0.2 makes 60.
    expect(thirdExamVerdict(grades(70, 65, 80))).toEqual({ kind: 'needed', earned: 5900, needed: 500 });
    expect(thirdExamVerdict(grades(50, 40, 60))).toEqual({ kind: 'needed', earned: 4200, needed: 9000 });
  });

  test('exactly 100 is still within reach', () => {
    expect(thirdExamVerdict(grades(50, 50, 50))).toEqual({ kind: 'needed', earned: 4000, needed: 10000 });
  });

  test('60 points already earned passes even with 0', () => {
    expect(thirdExamVerdict(grades(100, 100, 50))).toEqual({ kind: 'safe', earned: 6000 });
    expect(thirdExamVerdict(grades(90, 95, 85))).toEqual({ kind: 'safe', earned: 7100 });
  });

  test('past 100 needed, best 40 to under 60: 補考, with the score that keeps it at 40', () => {
    // 0.2 × 30 + 0.2 × 40 + 0.4 × 50 = 34; + 20 = 54. 40 needs 200 − 30 − 40 − 100 = 30.
    expect(thirdExamVerdict(grades(30, 40, 50))).toEqual({
      kind: 'make-up',
      earned: 3400,
      best: 5400,
      makeUpNeeded: 3000,
    });
  });

  test('a best of exactly 40 still gets a 補考, with 100 on the exam', () => {
    // 0.2 × 20 + 0.2 × 20 + 0.4 × 30 = 20; + 20 = 40.
    expect(thirdExamVerdict(grades(20, 20, 30))).toEqual({
      kind: 'make-up',
      earned: 2000,
      best: 4000,
      makeUpNeeded: 10000,
    });
  });

  test('best under 40: 重補修', () => {
    // 0.2 × 10 + 0.2 × 20 + 0.4 × 20 = 14; + 20 = 34.
    expect(thirdExamVerdict(grades(10, 20, 20))).toEqual({ kind: 'retake', earned: 1400, best: 3400 });
  });

  test('decimal scores add up exactly', () => {
    // 300 − 85.5 − 77.25 − 2 × 68.4 = 0.45; earned 0.2 × 85.5 + 0.2 × 77.25 + 0.4 × 68.4 = 59.91.
    const verdict = thirdExamVerdict({ first: 8550, second: 7725, regular: 6840 });
    expect(verdict).toEqual({ kind: 'needed', earned: 5991, needed: 45 });
  });

  test('earned rounds down, so a grade just under 60 never reads as 60', () => {
    // 0.2 × 0.01 + 0.4 × 99.99 = 39.998 points, shown as 39.99; 100 more on the
    // exam brings 59.998, shown as 59.99 (still short), not 60. 40 needs 0.01.
    const verdict = thirdExamVerdict({ first: 1, second: 0, regular: 9999 });
    expect(verdict).toEqual({ kind: 'make-up', earned: 3999, best: 5999, makeUpNeeded: 1 });
  });

  test('a best just under 40 is 重補修 and never reads as 40', () => {
    // 0.2 × 0.01 + 0.4 × 49.99 = 19.998; + 20 = 39.998, shown as 39.99.
    const verdict = thirdExamVerdict({ first: 1, second: 0, regular: 4999 });
    expect(verdict).toEqual({ kind: 'retake', earned: 1999, best: 3999 });
  });
});

describe('formatScore', () => {
  test('drops trailing zeros and the point', () => {
    expect(formatScore(6000)).toBe('60');
    expect(formatScore(5740)).toBe('57.4');
    expect(formatScore(5745)).toBe('57.45');
    expect(formatScore(5705)).toBe('57.05');
    expect(formatScore(45)).toBe('0.45');
    expect(formatScore(0)).toBe('0');
  });
});
