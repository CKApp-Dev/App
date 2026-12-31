// What 筆記 shows until the phone belongs to a verified 建中 student: the
// account of 建中卷王 and 約開會, so a student verifies once for all of them.
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { startStudentSession, useStudentSession } from '@/features/study/session';
import { EmptyState, ListScreen, Loading, Notice, Row, Section } from '@/ui';

import { useOpenNoteWriter } from './writer';

export const openVerify = () => router.push('/verify-student');

/** Finds out whether the phone is a student's; only for who opens something that needs it. */
export function useStartSession() {
  useEffect(() => {
    void startStudentSession();
  }, []);
}

function VerifyRow() {
  return <Row title="驗證建中學生身分" subtitle="只要驗證一次" icon={icons.verified} accessory="chevron" onPress={openVerify} />;
}

/** The whole screen for someone not verified, or not known yet. `offline` says what needs the network. */
function Unverified({ title, description, offline }: { title: string; description: string; offline: string }) {
  const status = useStudentSession((session) => session.status);
  useStartSession();
  if (status === 'loading') {
    return <ListScreen><Section plain><Loading label="正在連線…" /></Section></ListScreen>;
  }
  if (status === 'unavailable') {
    return (
      <ListScreen>
        <Section plain>
          <Notice
            tone="error"
            title="無法連線"
            message={offline}
            action={{ label: '重試', onPress: () => void startStudentSession() }}
          />
        </Section>
      </ListScreen>
    );
  }
  return (
    <ListScreen>
      <Section plain>
        <EmptyState icon={icons.verified} title={title} description={description} />
      </Section>
      <Section footer="只限建中學生：和建中卷王、約開會用同一個帳號。用學號驗證，驗證碼會寄到你的學校信箱 ck學號@gl.ck.tp.edu.tw。">
        <VerifyRow />
      </Section>
    </ListScreen>
  );
}

/** For sharing, which needs the server: only while signed in. */
export function StudentGate({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const signedIn = useStudentSession((session) => session.status === 'signedIn');
  if (signedIn) return children;
  return <Unverified title={title} description={description} offline="分享和看同學的筆記要連上網路。" />;
}

/** In place of the library while there are no notes to show. */
export function UnverifiedWriter() {
  return (
    <Unverified
      title="驗證後就能寫筆記"
      description="用手指或觸控筆寫筆記、畫重點，也可以匯入老師的 PDF 講義，直接寫在上面。"
      offline="第一次用筆記要連上網路驗證身分，之後沒有網路也能寫。"
    />
  );
}

/** For the modals that make or change notes, subjects and covers. */
export function WriterGate({ children }: { children: ReactNode }) {
  const writer = useOpenNoteWriter();
  if (writer) return children;
  return (
    <>
      <HeaderActions left={[{ kind: 'icon', key: 'cancel', label: '取消', icon: icons.close, onPress: () => router.back() }]} />
      <UnverifiedWriter />
    </>
  );
}

/** Over the notes of a student who signed out or deleted the account. */
export function ReadOnlySection() {
  useStartSession();
  return (
    <Section footer="寫筆記只限建中學生。重新驗證前，手機上的筆記還是可以看、匯出 PDF 或刪除。">
      <VerifyRow />
    </Section>
  );
}
