// Apart from model.ts, which is bundled into the canvas.

/**
 * Whether a phone may write notes: a verified 建中 student's. `signedInAs` is who
 * it was last signed in as, which counts while the account cannot be checked, so a
 * student without a connection can still write in class.
 */
export function canWriteNotes(status: 'loading' | 'unavailable' | 'signedOut' | 'signedIn', signedInAs: string): boolean {
  return status === 'signedIn' || (status !== 'signedOut' && signedInAs !== '');
}
