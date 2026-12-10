// 你是哪一班？: the onboarding's second step. The class decides 今天's card and
// 課表, so it is asked early, by grade; it can be skipped and changed later
// from 今天 (the class button opens 設定). Layout per
// docs/design/native-ui.md, "Onboarding".
import { useState } from 'react';

import { useTimetables } from '@/features/schedule/use-timetables';
import { GRADE_LABELS, gradeOfClass, type Grade } from '@/features/todo/school-days';
import { useScheduleStore } from '@/store/schedule';
import { useSettingsStore } from '@/store/settings';
import { ButtonRow, ChoiceGrid, ListScreen, Loading, Notice, PickerRow, Section, TextBlock } from '@/ui';

import { SkipTourButton, useOnboardingStep } from './onboarding';

const GRADE_OPTIONS = ([1, 2, 3] as const).map((grade) => ({ label: GRADE_LABELS[grade], value: String(grade) }));

export default function ClassStep() {
  const { progress, next, finish } = useOnboardingStep('class');
  const timetable = useTimetables();
  const current = useScheduleStore((state) => state.userClass);
  const [grade, setGrade] = useState<Grade>(() => gradeOfClass(current) ?? 1);
  // Back from a later step, the class picked here is still the one chosen.
  const [chosen, setChosen] = useState<string | null>(() => current || null);

  const classes = timetable.data?.classIds.filter((id) => gradeOfClass(id) === grade) ?? [];

  function choose() {
    const rows = chosen ? timetable.data?.byClass[chosen] : undefined;
    if (!chosen || !rows) return;
    // The import landed with the previous app's class just now: the tour is
    // leaving (onboarding.tsx), and its timetable stands over the bundled one.
    if (useSettingsStore.getState().welcomed) return finish();
    // Picked again after coming back: nothing to reload.
    if (useScheduleStore.getState().userClass !== chosen) useScheduleStore.getState().setClass(chosen, rows);
    next();
  }

  return (
    <>
      <SkipTourButton onPress={finish} />
      <ListScreen subtitle={progress}>
        <Section plain>
          <TextBlock text="你是哪一班？" size="title" />
          <TextBlock text="選好班級，「今天」和「課表」就會顯示你的課。之後可以點「今天」右上角的班級按鈕更改。班級只存在這支手機上。" size="small" secondary />
        </Section>
        <Section plain>
          <PickerRow
            variant="segmented"
            label="年級"
            value={String(grade)}
            options={GRADE_OPTIONS}
            onChange={(value) => {
              setGrade(Number(value) as Grade);
              setChosen(null);
            }}
          />
        </Section>
        <Section plain>
          {timetable.data ? (
            <ChoiceGrid
              options={classes.map((id) => ({ label: id, value: id }))}
              value={chosen}
              onChange={setChosen}
              accessibilityLabel="班級"
            />
          ) : timetable.isError ? (
            <Notice
              tone="error"
              title="無法載入班級列表"
              message="請連線後重試，或先跳過，之後再選。"
              action={{ label: '重試', onPress: () => void timetable.refetch() }}
            />
          ) : (
            <Loading label="正在載入班級…" />
          )}
        </Section>
        <Section plain>
          <ButtonRow label="下一步" prominent disabled={!chosen} onPress={choose} />
          <ButtonRow label="先跳過，之後再選" onPress={next} />
        </Section>
      </ListScreen>
    </>
  );
}
