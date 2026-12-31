import { nowState } from '@/features/home/now';
import { classTimetable } from '@/features/schedule/schedule-view';
import { hueSwatch, subjectDot, subjectNames, subjectPalette } from '@/features/schedule/subject-colors';
import { useTimetables } from '@/features/schedule/use-timetables';
import { gradeOfClass } from '@/features/todo/school-days';
import { useSchoolEvents } from '@/features/todo/use-school-events';
import { useScheduleStore } from '@/store/schedule';
import { useNotesStore } from '@/store/notes';
import type { ChoiceOption, HexColor, RowMark } from '@/ui/types';

import { NO_SUBJECT_LABEL, subjectChoices } from './model';

/** The timetable's subjects, and the badge each has in its 課表 colour. */
export function useSubjects(scheme: 'light' | 'dark') {
  const rows = useScheduleStore((state) => state.rows);
  const userClass = useScheduleStore((state) => state.userClass);
  const timetable = useTimetables();
  const palette = subjectPalette(rows, classTimetable(timetable.data, userClass));
  return {
    names: subjectNames(rows),
    /** A strong colour for the subject, or undefined for one the timetable does not have. */
    color(subject: string): HexColor | undefined {
      const hue = palette.get(subject);
      return hue && (subjectDot(hue, scheme) as HexColor);
    },
    /** The subject's first character, on the colour it has in 課表. */
    mark(subject: string): RowMark {
      const hue = palette.get(subject);
      return { kind: 'period', lines: [[...subject][0] ?? '筆'], ...(hue ? hueSwatch(hue, scheme) : {}) };
    },
  };
}

/** The choice that lets the student type a subject. */
export const TYPED = 'typed:';

/** Every subject a note can be put in: the timetable's, the student's own, any in use, common ones, and typing another. */
export function useSubjectOptions(timetable: readonly string[], ...others: readonly string[]): ChoiceOption[] {
  const notes = useNotesStore((state) => state.notes);
  const made = useNotesStore((state) => state.folders);
  return [
    { label: '自己輸入…', value: TYPED },
    ...subjectChoices(timetable, made, notes.map((note) => note.subject), others).map((name) => ({ label: name, value: name })),
    { label: NO_SUBJECT_LABEL, value: '' },
  ];
}

/** The subject being taught at `now`, or '' outside a lesson. */
export function useCurrentSubject(now: Date): string {
  const rows = useScheduleStore((state) => state.rows);
  const userClass = useScheduleStore((state) => state.userClass);
  const { data } = useTimetables();
  const school = useSchoolEvents();
  if (!data) return '';
  const state = nowState({
    now,
    rows,
    userClass,
    periods: data.periods,
    semesterStart: data.semesterStart,
    events: school.events,
    term: school.term,
    grade: gradeOfClass(userClass),
  });
  return state.kind === 'class' ? state.slot.subject : '';
}
