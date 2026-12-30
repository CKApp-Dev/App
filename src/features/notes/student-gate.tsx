// What sharing shows until the phone belongs to a verified 建中 student: the
// account of 建中卷王 and 約開會, so a student verifies once for all of them.
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';

import { icons } from '@/components/icons';
import { startStudentSession, useStudentSession } from '@/features/study/session';
import { EmptyState, ListScreen, Loading, Notice, Row, Section } from '@/ui';

export function StudentGate({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const status = useStudentSession((session) => session.status);
  useEffect(() => {
    void startStudentSession();
  }, []);
  if (status === 'signedIn') return children;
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
            message="分享和看同學的筆記要連上網路。"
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
        <Row
          title="驗證建中學生身分"
          subtitle="只要驗證一次"
          icon={icons.verified}
          accessory="chevron"
          onPress={() => router.push('/verify-student')}
        />
      </Section>
    </ListScreen>
  );
}
