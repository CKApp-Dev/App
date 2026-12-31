import { describe, expect, test } from '@jest/globals';

import { canWriteNotes } from './access';

describe('who may write notes', () => {
  test('a verified student, and nobody signed out', () => {
    expect(canWriteNotes('signedIn', '1130524')).toBe(true);
    expect(canWriteNotes('signedOut', '')).toBe(false);
    // The server said so, whoever it was before.
    expect(canWriteNotes('signedOut', '1130524')).toBe(false);
  });

  test('without a connection, only a phone that was a student\'s', () => {
    for (const status of ['loading', 'unavailable'] as const) {
      expect(canWriteNotes(status, '1130524')).toBe(true);
      expect(canWriteNotes(status, '')).toBe(false);
    }
  });
});
