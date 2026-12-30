import { nowState } from '@/features/home/now';
import { classTimetable } from '@/features/schedule/schedule-view';
import { hueSwatch, subjectDot, subjectNames, subjectPalette } from '@/features/schedule/subject-colors';
import { useTimetables } from '@/features/schedule/use-timetables';
import { gradeOfClass } from '@/features/todo/school-days';
import { useSchoolEvents } from '@/features/todo/use-school-events';
import { useScheduleStore } from '@/store/schedule';
import type { HexColor, RowMark } from '@/ui/types';

/** The user's subjects for sorting notes, and the badge each has in its 課表 colour. */
export function useSubjects(scheme: 'light' | 'dark') {
  const rows = useScheduleStore((state) => state.rows);
  const userClass = useScheduleStore((state) => state.userClass);
  const timetable = useTimetables();
  const palette = subjectPalette(rows, classTimetable(timetable.data, userClass));
  return {
    names: subjectNames(rows),
    /** A strong colour for the subject's folder, or undefined for one the student made. */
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
