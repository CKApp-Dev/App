// 會議 (meet/meeting?id=): when and where, then the candidate days by hour.
// 大家的時間 ranks the best times and shows how many members are free in each
// hour (tap one to see who, and to choose it); 我的時間 marks the student's
// own free hours, saved as they tap. Five days a page, so each cell keeps a
// comfortable width; at the accessibility text sizes the grid becomes a list,
// as 課表's does. Then who has answered, the invite code, and leaving.
import { FirebaseError } from 'firebase/app';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, Share } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { errorMessage } from '@/features/study/api';
import { classLabel, type StudyProfile } from '@/features/study/model';
import { useStudentSession } from '@/features/study/session';
import { useTicker } from '@/features/study/use-study-data';
import { useTodoStore } from '@/store/todo';
import { usePalette } from '@/theme/palette';
import { useIncreasedContrast } from '@/theme/use-increased-contrast';
import {
  ButtonRow, CheckRow, EmptyState, ListScreen, Loading, Notice, PickerRow, Row, Section, TimetableGrid, useAccessibilityTextSize,
} from '@/ui';
import type { TimetableGridCell } from '@/ui/types';

import { meetApi, saveSlots } from './api';
import {
  bestTimes, dayColumn, dayPages, freeAt, gridHours, hasAnswered, heatColor, hourLabel, inDecision, isDecision, isFree, pageLabel,
  rangeLabel, setHours, shortDay, taipeiDay, toggleHour, type Availability, type Decision, type Meeting, type Slots,
} from './model';
import { useMeeting } from './use-meet-data';

type View = 'everyone' | 'mine';
const VIEWS = [
  { label: '大家的時間', value: 'everyone' as const },
  { label: '我的時間', value: 'mine' as const },
];

/** Where a failed action is reported: next to what was tapped. */
type Where = 'when' | 'best' | 'selected' | 'slots' | 'leave';
interface Failure {
  where: Where;
  title: string;
  message: string;
}

interface Slot {
  date: string;
  hour: number;
}

function inviteText(meeting: Meeting) {
  return `一起約時間！在 CK APP 打開「校園 → 約開會 → 加入或建立」，輸入邀請碼 ${meeting.inviteCode}，加入「${meeting.title}」，標出你有空的時間。`;
}

function names(ids: readonly string[], members: readonly StudyProfile[]) {
  return ids.map((id) => members.find((member) => member.id === id)?.nickname ?? '同學');
}

/** The 行事曆 entry for the chosen time. */
function calendarTitle(meeting: Meeting, decision: Decision) {
  return `${meeting.title} ${hourLabel(decision.start)}–${hourLabel(decision.end)}${meeting.place ? ` @${meeting.place}` : ''}`;
}

function hourRange(hour: number) {
  return `${hourLabel(hour)}–${hourLabel(hour + 1)}`;
}

/** Why the student's own hours were not saved, and what to do. */
function slotsMessage(error: unknown) {
  return error instanceof FirebaseError && error.code === 'permission-denied'
    ? '你可能已經不在這個會議裡，請返回再進來一次。'
    : '請確認網路後再點一次。';
}

export default function MeetingScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const meetingId = typeof id === 'string' ? id : null;
  const session = useStudentSession();
  const me = session.status === 'signedIn' ? session.studentId : '';
  const live = useMeeting(meetingId);
  const largeText = useAccessibilityTextSize();
  const events = useTodoStore((state) => state.events);
  const today = taipeiDay(useTicker(false));
  const [view, setView] = useState<View>('everyone');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);

  const meeting = live.data?.meeting ?? null;

  if (live.error && !live.data) {
    return (
      <ListScreen>
        <Section plain>
          <Notice
            tone="error"
            title="無法讀取這個會議"
            message="你可能已經不在會議裡，或網路暫時中斷。"
            action={{ label: '返回', onPress: () => router.back() }}
          />
        </Section>
      </ListScreen>
    );
  }
  if (!live.data) return <ListScreen><Section plain><Loading label="正在載入會議…" /></Section></ListScreen>;
  if (!meeting) {
    return (
      <ListScreen>
        <Section plain>
          <EmptyState icon={icons.meeting} title="會議已不存在" action={{ label: '返回', onPress: () => router.back() }} />
        </Section>
      </ListScreen>
    );
  }

  const { members, availability } = live.data;
  const hours = gridHours(meeting);
  const mine = availability.find((entry) => entry.studentId === me)?.slots ?? {};
  const best = bestTimes(meeting, availability);
  const answered = meeting.memberIds.filter((member) => hasAnswered(meeting, availability.find((entry) => entry.studentId === member)?.slots));
  const pages = dayPages(meeting.dates);
  const pageIndex = Math.min(page, pages.length - 1);
  const shownDates = largeText ? meeting.dates : pages[pageIndex];
  // A selection the meeting's days or hours moved away from is gone.
  const selection = selected && meeting.dates.includes(selected.date) && hours.includes(selected.hour) ? selected : null;
  const decision = meeting.decision;
  const inCalendar = !!decision && events.some((event) => event.startDate === decision.date && event.title === calendarTitle(meeting, decision));

  const share = () => void Share.share({ message: inviteText(meeting) });
  const edit = () => router.push({ pathname: '/meet-editor', params: { id: meeting.id } });
  const notice = (where: Where) =>
    failure?.where === where ? <Notice tone="error" title={failure.title} message={failure.message} /> : null;

  function decide(range: Decision, where: Where) {
    Alert.alert(`定在 ${rangeLabel(range)}？`, '所有成員都會看到這個時間，之後也可以改。', [
      { text: '取消', style: 'cancel' },
      {
        text: '定在這個時間',
        onPress: () => {
          setFailure(null);
          meetApi.update(meeting!.id, { decision: { date: range.date, start: range.start, end: range.end } }).then(
            () => AccessibilityInfo.announceForAccessibility(`已定在 ${rangeLabel(range)}`),
            (error: unknown) => setFailure({ where, title: '時間沒有改', message: errorMessage(error) }),
          );
        },
      },
    ]);
  }

  function clearDecision() {
    setFailure(null);
    meetApi.update(meeting!.id, { decision: null }).catch((error: unknown) =>
      setFailure({ where: 'when', title: '時間沒有改', message: errorMessage(error) }),
    );
  }

  function writeMine(next: Slots) {
    if (!me) return;
    if (failure?.where === 'slots') setFailure(null);
    saveSlots(meeting!.id, me, next).catch((error: unknown) =>
      setFailure({ where: 'slots', title: '時間沒有儲存', message: slotsMessage(error) }),
    );
  }

  function select(slot: Slot) {
    setSelected(slot);
    const count = freeAt(meeting!, availability, slot.date, slot.hour).length;
    AccessibilityInfo.announceForAccessibility(`已選 ${shortDay(slot.date)} ${hourRange(slot.hour)}，${count} 人可以，詳細在下方`);
  }

  function leave() {
    Alert.alert(
      `離開「${meeting!.title}」？`,
      meeting!.memberIds.length === 1 ? '你是最後一位成員，會議會刪除。' : '你標的時間會一起刪除；之後可以用邀請碼再加入。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '離開',
          style: 'destructive',
          onPress: () => {
            setFailure(null);
            meetApi.leave(meeting!.id).then(
              () => router.back(),
              (error: unknown) => setFailure({ where: 'leave', title: '沒有離開會議', message: errorMessage(error) }),
            );
          },
        },
      ],
    );
  }

  function addToCalendar(chosen: Decision) {
    const todo = useTodoStore.getState();
    todo.addEvent({ title: calendarTitle(meeting!, chosen), startDate: chosen.date, endDate: chosen.date, category: todo.eventCategories[0] });
    AccessibilityInfo.announceForAccessibility('已加入行事曆');
  }

  const pagePicker =
    !largeText && pages.length > 1 ? (
      <Section plain>
        <PickerRow
          label="日期"
          variant="segmented"
          value={String(pageIndex)}
          options={pages.map((days, index) => ({ label: pageLabel(days), value: String(index) }))}
          onChange={(value) => setPage(Number(value))}
        />
      </Section>
    ) : null;

  return (
    <>
      <HeaderActions right={[{ kind: 'icon', key: 'edit', label: '編輯會議', icon: icons.edit, onPress: edit }]} />
      <ListScreen subtitle={`${meeting.title} · ${meeting.memberIds.length} 人`}>
        <Section title="時間地點">
          <Row
            title={decision ? rangeLabel(decision) : '還沒決定'}
            overline="時間"
            subtitle={decision ? undefined : '從下面「最適合的時間」挑一個'}
            icon={icons.meeting}
            strong={!!decision}
            actions={decision ? [{ key: 'clear', label: '取消決定', icon: icons.restore, destructive: true, onPress: clearDecision }] : undefined}
          />
          <Row
            title={meeting.place || '還沒決定'}
            overline="地點"
            subtitle={meeting.place ? undefined : '點一下填地點'}
            icon={icons.mapPin}
            strong={!!meeting.place}
            onPress={meeting.place ? undefined : edit}
            accessory={meeting.place ? 'none' : 'chevron'}
          />
          {meeting.note ? <Row title={meeting.note} overline="備註" icon={icons.note} titleLines={6} /> : null}
          {decision ? (
            <ButtonRow
              label={inCalendar ? '已加入行事曆' : '加入行事曆'}
              icon={inCalendar ? icons.check : icons.event}
              disabled={inCalendar}
              onPress={() => addToCalendar(decision)}
            />
          ) : null}
          {notice('when')}
        </Section>

        <Section plain>
          <PickerRow label="顯示" variant="segmented" value={view} options={VIEWS} onChange={setView} />
        </Section>

        {view === 'everyone' ? (
          <>
            <Section
              title="最適合的時間"
              detail={`${answered.length}/${meeting.memberIds.length} 人已填`}
              footer={best.length > 0 ? '點一下定在這個時間。' : undefined}>
              {notice('best')}
              {best.length === 0 ? (
                <EmptyState
                  icon={icons.meeting}
                  title="還沒有人標時間"
                  description="切到「我的時間」，點格子標出你有空的時候。"
                  action={{ label: '標我的時間', onPress: () => setView('mine') }}
                />
              ) : (
                best.map((range, index) => {
                  const all = range.free.length === meeting.memberIds.length;
                  const chosen = isDecision(meeting, range);
                  const label = rangeLabel(range);
                  return (
                    <Row
                      key={`${range.date}-${range.start}`}
                      mark={{ kind: 'index', text: String(index + 1) }}
                      title={label}
                      subtitle={all ? '所有人都可以' : `可以：${names(range.free, members).join('、')}`}
                      subtitleDotColor={all ? 'positive' : undefined}
                      detail={`${range.free.length}/${meeting.memberIds.length}`}
                      detailProminent={all}
                      badge={chosen ? '已決定' : undefined}
                      accessory={chosen ? 'checkmark' : 'none'}
                      accessibilityLabel={`${label}，${meeting.memberIds.length} 人中 ${range.free.length} 人可以${chosen ? '，已決定' : '，點一下定在這個時間'}`}
                      onPress={chosen ? undefined : () => decide(range, 'best')}
                    />
                  );
                })
              )}
            </Section>
            {pagePicker}
            {largeText ? (
              <EveryoneList meeting={meeting} availability={availability} members={members} onSelect={select} />
            ) : (
              <Section title="大家的時間" footer="數字是那一小時有空的人數，越綠越多人可以；「已定」是決定的時間。點格子看誰可以。">
                <AvailabilityGrid
                  meeting={meeting}
                  dates={shownDates}
                  today={today}
                  count={(date, hour) => freeAt(meeting, availability, date, hour).length}
                  onPress={(date, hour) => select({ date, hour })}
                />
              </Section>
            )}
            {selection ? (
              <SelectedSlot
                meeting={meeting}
                slot={selection}
                free={freeAt(meeting, availability, selection.date, selection.hour)}
                answered={answered}
                members={members}
                error={notice('selected')}
                onDecide={(range) => decide(range, 'selected')}
              />
            ) : null}
          </>
        ) : (
          <>
            {failure?.where === 'slots' ? <Section plain>{notice('slots')}</Section> : null}
            {largeText ? (
              <MyList meeting={meeting} mine={mine} onChange={writeMine} />
            ) : (
              <>
                {pagePicker}
                <MyGrid meeting={meeting} dates={shownDates} today={today} mine={mine} onChange={writeMine} />
              </>
            )}
          </>
        )}

        <Section title="成員" detail={`${meeting.memberIds.length} 人`}>
          {meeting.memberIds.map((memberId) => {
            const profile = members.find((member) => member.id === memberId);
            const done = answered.includes(memberId);
            return (
              <Row
                key={memberId}
                title={profile?.nickname ?? '同學'}
                titleAside={profile ? classLabel(profile) : undefined}
                badge={memberId === me ? '我' : memberId === meeting.ownerId ? '建立者' : undefined}
                subtitle={done ? '已填時間' : '還沒填'}
                subtitleDotColor={done ? 'positive' : 'neutral'}
                emphasized={memberId === me}
              />
            );
          })}
        </Section>

        <InviteSection meeting={meeting} onShare={share} />

        <Section plain>
          {notice('leave')}
          <ButtonRow label="離開會議" icon={icons.logout} role="destructive" onPress={leave} />
        </Section>
      </ListScreen>
    </>
  );
}

/** The hour picked in 大家的時間: who can and cannot make it, and choosing it. */
function SelectedSlot({ meeting, slot, free, answered, members, error, onDecide }: {
  meeting: Meeting;
  slot: Slot;
  free: string[];
  answered: string[];
  members: StudyProfile[];
  error: ReactNode;
  onDecide: (range: Decision) => void;
}) {
  const range = { date: slot.date, start: slot.hour, end: slot.hour + 1 };
  const busy = meeting.memberIds.filter((member) => !free.includes(member) && answered.includes(member));
  const silent = meeting.memberIds.filter((member) => !answered.includes(member));
  const chosen = isDecision(meeting, range);
  return (
    <Section title="選取的時間" detail={rangeLabel(range)}>
      <Row title={free.length ? names(free, members).join('、') : '沒有人'} overline={`可以（${free.length}）`} titleLines={4} />
      {busy.length ? <Row title={names(busy, members).join('、')} overline={`不行（${busy.length}）`} titleLines={4} /> : null}
      {silent.length ? <Row title={names(silent, members).join('、')} overline={`還沒填（${silent.length}）`} titleLines={4} /> : null}
      {error}
      <ButtonRow
        label={chosen ? '已定在這個時間' : '定在這個時間'}
        icon={chosen ? icons.check : icons.editCalendar}
        disabled={chosen || free.length === 0}
        onPress={() => onDecide(range)}
      />
    </Section>
  );
}

/** 我的時間 as a grid, and each day as one check: free all day or not. */
function MyGrid({ meeting, dates, today, mine, onChange }: {
  meeting: Meeting;
  dates: string[];
  today: string;
  mine: Slots;
  onChange: (slots: Slots) => void;
}) {
  const hours = gridHours(meeting);
  const count = meeting.dates.reduce((sum, date) => sum + hours.filter((hour) => isFree(mine, date, hour)).length, 0);
  return (
    <>
      <Section
        title="我可以的時間"
        detail={count > 0 ? `共 ${count} 小時` : undefined}
        footer="點格子切換「可以」或「不行」，會自動儲存，其他成員馬上看得到。每格一小時，例如 14 是 14:00–15:00。">
        <AvailabilityGrid
          meeting={meeting}
          dates={dates}
          today={today}
          mine
          count={(date, hour) => (isFree(mine, date, hour) ? 1 : 0)}
          onPress={(date, hour) => {
            const next = toggleHour(mine, meeting.dates, date, hour);
            AccessibilityInfo.announceForAccessibility(isFree(next, date, hour) ? '可以' : '不行');
            onChange(next);
          }}
        />
      </Section>
      <Section title="整天可以" footer="勾選就把那天全部設成可以，取消勾選就全部清掉，再用上面的格子微調。">
        {meeting.dates.map((date) => (
          <WholeDay key={date} meeting={meeting} date={date} mine={mine} onChange={onChange} />
        ))}
      </Section>
    </>
  );
}

function WholeDay({ meeting, date, mine, onChange }: { meeting: Meeting; date: string; mine: Slots; onChange: (slots: Slots) => void }) {
  const hours = gridHours(meeting);
  const free = hours.filter((hour) => isFree(mine, date, hour)).length;
  return (
    <CheckRow
      title={shortDay(date)}
      subtitle={free === hours.length ? '整天可以' : free === 0 ? '都不行' : `${free} 小時可以`}
      checked={free === hours.length}
      onCheckedChange={(checked) => onChange(setHours(mine, meeting.dates, date, hours, checked))}
    />
  );
}

/** 我的時間 at the accessibility text sizes: a Section per day, a check per hour. */
function MyList({ meeting, mine, onChange }: { meeting: Meeting; mine: Slots; onChange: (slots: Slots) => void }) {
  const hours = gridHours(meeting);
  return (
    <>
      {meeting.dates.map((date, index) => (
        <Section
          key={date}
          title={shortDay(date)}
          footer={index === meeting.dates.length - 1 ? '勾選你可以的時間，會自動儲存，其他成員馬上看得到。' : undefined}>
          <WholeDay meeting={meeting} date={date} mine={mine} onChange={onChange} />
          {hours.map((hour) => (
            <CheckRow
              key={hour}
              title={hourRange(hour)}
              subtitle={inDecision(meeting, date, hour) ? '已定的時間' : undefined}
              checked={isFree(mine, date, hour)}
              onCheckedChange={(checked) => onChange(setHours(mine, meeting.dates, date, [hour], checked))}
            />
          ))}
        </Section>
      ))}
    </>
  );
}

/** 大家的時間 at the accessibility text sizes: per day, the hours someone is free. */
function EveryoneList({ meeting, availability, members, onSelect }: {
  meeting: Meeting;
  availability: Availability[];
  members: StudyProfile[];
  onSelect: (slot: Slot) => void;
}) {
  const hours = gridHours(meeting);
  const total = meeting.memberIds.length;
  return (
    <>
      {meeting.dates.map((date) => {
        const open = hours
          .map((hour) => ({ hour, free: freeAt(meeting, availability, date, hour) }))
          .filter(({ hour, free }) => free.length > 0 || inDecision(meeting, date, hour));
        return (
          <Section key={date} title={shortDay(date)}>
            {open.length === 0 ? <Row title="這天還沒有人有空" /> : null}
            {open.map(({ hour, free }) => (
              <Row
                key={hour}
                title={hourRange(hour)}
                subtitle={free.length === total && total > 1 ? '所有人都可以' : `可以：${free.length ? names(free, members).join('、') : '沒有人'}`}
                subtitleDotColor={free.length === total ? 'positive' : undefined}
                detail={`${free.length}/${total}`}
                badge={inDecision(meeting, date, hour) ? '已定' : undefined}
                accessory="chevron"
                onPress={() => onSelect({ date, hour })}
              />
            ))}
          </Section>
        );
      })}
    </>
  );
}

/** `dates` across, hours down; `count` says how many are free in each hour. */
function AvailabilityGrid({ meeting, dates, today, mine = false, count, onPress }: {
  meeting: Meeting;
  dates: string[];
  today: string;
  mine?: boolean;
  count: (date: string, hour: number) => number;
  onPress: (date: string, hour: number) => void;
}) {
  const palette = usePalette();
  const increasedContrast = useIncreasedContrast();
  const hours = gridHours(meeting);
  const total = mine ? 1 : meeting.memberIds.length;
  const columns = dates.map((date) => ({ key: date, ...dayColumn(date), highlighted: date === today }));
  const rows = hours.map((hour) => ({ key: String(hour), label: String(hour) }));
  const cells = hours.map((hour) =>
    dates.map((date): TimetableGridCell => {
      const free = count(date, hour);
      const fill = heatColor(free, total, palette.scheme, increasedContrast);
      const decided = inDecision(meeting, date, hour);
      const value = mine ? (free ? '可以' : '') : free ? (free === total && total > 1 ? '全員' : String(free)) : '';
      const time = `${shortDay(date)} ${hourRange(hour)}`;
      return {
        key: `${date}-${hour}`,
        // The chosen time says so in words as well as with the ring.
        text: decided ? (value ? `已定\n${value}` : '已定') : value,
        color: fill?.color,
        ink: fill?.ink,
        current: decided,
        accessibilityLabel: mine
          ? `${time}，${free ? '可以' : '不行'}${decided ? '，已定的時間' : ''}，點一下切換`
          : `${time}，${total} 人中 ${free} 人可以${decided ? '，已定的時間' : ''}，點一下看是誰`,
      };
    }),
  );
  return (
    <TimetableGrid columns={columns} rows={rows} cells={cells} onPress={(row, column) => onPress(dates[column], hours[row])} />
  );
}

function InviteSection({ meeting, onShare }: { meeting: Meeting; onShare: () => void }) {
  const palette = usePalette();
  return (
    <Section title="邀請碼" footer="把邀請碼傳給建中同學，他們驗證後就能加入。每個會議最多 30 人。">
      <Row
        title={meeting.inviteCode}
        icon={icons.hashtag}
        iconColor={palette.tint as string}
        strong
        accessibilityLabel={`邀請碼 ${meeting.inviteCode.split('').join(' ')}`}
        actions={[
          {
            key: 'copy',
            label: '複製',
            icon: icons.note,
            onPress: () => {
              void Clipboard.setStringAsync(meeting.inviteCode);
              AccessibilityInfo.announceForAccessibility('已複製邀請碼');
            },
          },
          { key: 'share', label: '分享', icon: icons.share, onPress: onShare },
        ]}
        onPress={onShare}
      />
    </Section>
  );
}
