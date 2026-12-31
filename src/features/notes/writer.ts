// Who may write in 筆記: verified 建中 students only. The notes stay on the
// phone, so the app alone checks this; sharing is checked by the server too.
import { useState } from 'react';

import { useStudentSession } from '@/features/study/session';
import { useStudyStore } from '@/store/study';

import { canWriteNotes } from './access';

/** Whether this phone's student may write notes, import PDFs, and change subjects and covers. */
export function useNoteWriter(): boolean {
  const status = useStudentSession((session) => session.status);
  const signedInAs = useStudyStore((state) => state.signedInAs);
  return canWriteNotes(status, signedInAs);
}

/** The same for an open screen: once it may write it stays so until closed, so nothing half written is lost. */
export function useOpenNoteWriter(): boolean {
  const writer = useNoteWriter();
  const [kept, setKept] = useState(writer);
  if (writer && !kept) setKept(true);
  return writer || kept;
}
