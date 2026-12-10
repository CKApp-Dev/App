// /meet-editor (modal; ?id= to edit): 建立會議 or 編輯會議. The name, where to
// meet, a note, and which days and hours to ask everyone about. An iOS page
// sheet with 取消 and 儲存 in the navigation bar, an Android full-screen modal
// with a close icon, like the other editors (docs/design/native-ui.md,
// "Navigation chrome"). Any member may edit; moving the days or hours away
// from a chosen time undoes the choice.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { errorMessage } from '@/features/study/api';
import { doneHeader, formHeader } from '@/features/todo/editor-header';
import { DateRow, ListScreen, Loading, Notice, PickerRow, Section, TextFieldRow } from '@/ui';

import { meetApi } from './api';
import {
  consecutiveDays, defaultPlan, hourLabel, MAX_MEETING_DATES, MAX_NOTE, MAX_PLACE, MAX_TITLE, planOf, planPayload, planProblem, shortDay,
  taipeiDay, type Meeting, type PlanForm,
} from './model';
import { useMeeting } from './use-meet-data';

const DAY_OPTIONS = Array.from({ length: MAX_MEETING_DATES }, (_, index) => ({ label: `${index + 1} 天`, value: String(index + 1) }));
const START_OPTIONS = Array.from({ length: 24 }, (_, hour) => ({ label: hourLabel(hour), value: String(hour) }));
const END_OPTIONS = Array.from({ length: 24 }, (_, index) => ({ label: hourLabel(index + 1), value: String(index + 1) }));

const close = () => router.back();

export default function EditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const meetingId = typeof id === 'string' && id ? id : null;
  const live = useMeeting(meetingId);

  if (!meetingId) return <PlanEditor meeting={null} />;
  if (live.error && !live.data) {
    return (
      <>
        <Stack.Screen options={{ title: '編輯會議' }} />
        <HeaderActions {...doneHeader(close)} />
        <ListScreen>
          <Section plain>
            <Notice tone="error" title="無法讀取這個會議" message="你可能已經不在會議裡，或網路暫時中斷。" />
          </Section>
        </ListScreen>
      </>
    );
  }
  if (!live.data?.meeting) {
    return (
      <>
        <Stack.Screen options={{ title: '編輯會議' }} />
        <HeaderActions {...formHeader(close, () => {}, false)} />
        <ListScreen><Section plain><Loading label="正在載入…" /></Section></ListScreen>
      </>
    );
  }
  // Keyed so a meeting that loads late still fills the form.
  return <PlanEditor key={live.data.meeting.id} meeting={live.data.meeting} />;
}

function PlanEditor({ meeting }: { meeting: Meeting | null }) {
  const [form, setForm] = useState<PlanForm>(() => (meeting ? planOf(meeting) : defaultPlan(Date.now())));
  const [today] = useState(() => taipeiDay(Date.now()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const problem = planProblem(form);
  const days = consecutiveDays(form.start, form.days);
  const update = (changes: Partial<PlanForm>) => {
    setForm((current) => ({ ...current, ...changes }));
    setError('');
  };

  async function save() {
    if (busy || problem) return;
    setBusy(true);
    setError('');
    try {
      if (meeting) {
        await meetApi.update(meeting.id, planPayload(form));
        router.back();
      } else {
        const { meetingId } = await meetApi.create(planPayload(form));
        // Close the sheet, then show the new meeting in place of 加入或建立會議.
        router.back();
        router.replace({ pathname: '/(tabs)/campus/meet/meeting', params: { id: meetingId } });
      }
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: meeting ? '編輯會議' : '建立會議' }} />
      <HeaderActions {...formHeader(close, () => void save(), !busy && problem === null)} />
      <ListScreen>
        {error ? (
          <Section plain>
            <Notice tone="error" title={meeting ? '會議沒有儲存' : '會議沒有建立'} message={error} />
          </Section>
        ) : null}
        <Section title="會議" footer={form.title.trim() && problem ? problem : undefined}>
          <TextFieldRow
            label="名稱"
            value={form.title}
            onChangeText={(title) => update({ title })}
            maxLength={MAX_TITLE}
            placeholder="例如 專題第三次討論"
            autoFocus={!meeting}
          />
          <TextFieldRow label="地點" value={form.place} onChangeText={(place) => update({ place })} maxLength={MAX_PLACE} placeholder="還沒決定可以先留空" />
          <TextFieldRow label="備註" value={form.note} onChangeText={(note) => update({ note })} maxLength={MAX_NOTE} placeholder="例如 記得帶筆電" multiline />
        </Section>

        <Section
          title="要問大家的時間"
          footer={`問 ${days.length === 1 ? shortDay(days[0]) : `${shortDay(days[0])} 到 ${shortDay(days[days.length - 1])}`}，每天 ${hourLabel(form.startHour)}–${hourLabel(form.endHour)}，每格一小時。`}>
          <DateRow
            label="從"
            value={form.start}
            minimumDate={meeting && meeting.dates[0] < today ? meeting.dates[0] : today}
            onChange={(start) => update({ start })}
          />
          <PickerRow label="天數" value={String(form.days)} options={DAY_OPTIONS} onChange={(value) => update({ days: Number(value) })} />
          <PickerRow
            label="每天從"
            value={String(form.startHour)}
            options={START_OPTIONS}
            onChange={(value) => {
              const startHour = Number(value);
              update({ startHour, endHour: Math.max(form.endHour, startHour + 1) });
            }}
          />
          <PickerRow
            label="到"
            value={String(form.endHour)}
            options={END_OPTIONS}
            onChange={(value) => {
              const endHour = Number(value);
              update({ endHour, startHour: Math.min(form.startHour, endHour - 1) });
            }}
          />
        </Section>
      </ListScreen>
    </>
  );
}
