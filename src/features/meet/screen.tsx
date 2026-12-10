// 約開會 (校園 → 約開會): find a time and a place for a group to meet. A
// meeting is shared by a 6-character invite code; members mark the hours
// they are free and anyone in it chooses the time. It uses the 建中 student
// account of 建中卷王, so everyone is a verified 建中 student and appears
// by their nickname.
import { router } from 'expo-router';
import { useEffect } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { startStudentSession, useStudentSession } from '@/features/study/session';
import { useTicker } from '@/features/study/use-study-data';
import { EmptyState, ListScreen, Loading, Notice, Row, Section } from '@/ui';

import { isPast, MAX_MEETINGS, planSummary, rangeLabel, type Meeting } from './model';
import { useMyMeetings } from './use-meet-data';

function openMeeting(meeting: Meeting) {
  router.push({ pathname: '/(tabs)/campus/meet/meeting', params: { id: meeting.id } });
}

function MeetingRow({ meeting }: { meeting: Meeting }) {
  const decided = meeting.decision ? rangeLabel(meeting.decision) : null;
  return (
    <Row
      title={meeting.title}
      subtitle={decided ? `${decided}${meeting.place ? ` · ${meeting.place}` : ''}` : `還沒決定 · ${planSummary(meeting)}`}
      subtitleDotColor={decided ? 'positive' : 'neutral'}
      detail={`${meeting.memberIds.length} 人`}
      icon={icons.meeting}
      accessory="chevron"
      onPress={() => openMeeting(meeting)}
    />
  );
}

export default function MeetScreen() {
  const session = useStudentSession();
  useEffect(() => {
    void startStudentSession();
  }, []);
  const studentId = session.status === 'signedIn' ? session.studentId : null;
  const meetings = useMyMeetings(studentId);
  const now = useTicker(false);
  const upcoming = meetings.data?.filter((meeting) => !isPast(meeting, now)) ?? [];
  const past = meetings.data?.filter((meeting) => isPast(meeting, now)) ?? [];
  const add = () => router.push('/(tabs)/campus/meet/join');

  if (session.status === 'loading') {
    return <ListScreen><Section plain><Loading label="正在連線…" /></Section></ListScreen>;
  }
  if (session.status === 'unavailable') {
    return (
      <ListScreen>
        <Section plain>
          <Notice
            tone="error"
            title="無法連線"
            message="約開會要連上網路才能用。"
            action={{ label: '重試', onPress: () => void startStudentSession() }}
          />
        </Section>
      </ListScreen>
    );
  }
  if (session.status === 'signedOut') {
    return (
      <ListScreen>
        <Section plain>
          <EmptyState
            icon={icons.meeting}
            title="和同學約時間"
            description="建立會議、把邀請碼傳給同學，每個人標出自己有空的時間，就能看出大家什麼時候都可以。"
          />
        </Section>
        <Section footer="只限建中學生：和建中卷王用同一個帳號。用學號驗證，驗證碼會寄到你的學校信箱 ck學號@gl.ck.tp.edu.tw。">
          <Row
            title="驗證建中學生身分"
            subtitle="驗證後就能建立或加入會議"
            icon={icons.verified}
            accessory="chevron"
            onPress={() => router.push('/(tabs)/campus/study/verify')}
          />
        </Section>
      </ListScreen>
    );
  }

  return (
    <>
      <HeaderActions right={[{ kind: 'icon', key: 'add', label: '加入或建立會議', icon: icons.add, onPress: add }]} />
      <ListScreen fab={{ label: '加入或建立', icon: icons.add, onPress: add }}>
        {meetings.error && !meetings.data ? (
          <Section plain>
            <Notice tone="error" title="會議暫時無法讀取" message="請確認網路後再試一次。" />
          </Section>
        ) : null}
        {meetings.data === null && !meetings.error ? (
          <Section plain><Loading label="正在載入會議…" /></Section>
        ) : null}
        {meetings.data?.length === 0 ? (
          <Section plain>
            <EmptyState
              icon={icons.meeting}
              title="還沒有會議"
              description="建立一個會議，把邀請碼傳給同學；或輸入同學給你的邀請碼加入。"
              action={{ label: '加入或建立會議', onPress: add }}
            />
          </Section>
        ) : null}
        {upcoming.length > 0 ? (
          <Section title="會議" footer={`最多可以加入 ${MAX_MEETINGS} 個會議，結束的可以離開。`}>
            {upcoming.map((meeting) => <MeetingRow key={meeting.id} meeting={meeting} />)}
          </Section>
        ) : null}
        {past.length > 0 ? (
          <Section title="已經過去">
            {past.map((meeting) => <MeetingRow key={meeting.id} meeting={meeting} />)}
          </Section>
        ) : null}
      </ListScreen>
    </>
  );
}
