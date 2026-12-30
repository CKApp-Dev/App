// /note-share (modal): a note's share code. Layout per
// docs/design/native-ui.md, "筆記 (Notes)".
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Alert, Share } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { useNow } from '@/features/home/use-now';
import { doneHeader } from '@/features/todo/editor-header';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { ButtonRow, EmptyState, ListScreen, Notice, Row, Section } from '@/ui';

import { liveShare, shareDaysLeft, shareText, type Note } from './model';
import { coverUri } from './note-covers';
import { shareNote, shareProblem, stopSharing } from './share';
import { StudentGate } from './student-gate';

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const note = useNotesStore((state) => state.notes.find((item) => item.id === id));
  return (
    <>
      <HeaderActions {...doneHeader(() => router.back())} />
      {note ? (
        <StudentGate title="和同學分享筆記" description="產生一組代碼傳給同學，他們輸入後就會拿到這本筆記的副本。">
          <ShareForm note={note} />
        </StudentGate>
      ) : (
        <ListScreen>
          <Section plain>
            <EmptyState icon={icons.help} title="找不到這本筆記" />
          </Section>
        </ListScreen>
      )}
    </>
  );
}

function ShareForm({ note }: { note: Note }) {
  const palette = usePalette();
  const now = useNow(60_000).getTime();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const share = liveShare(note, now);

  async function attempt(label: string, work: () => Promise<unknown>) {
    setBusy(label);
    setError('');
    try {
      await work();
    } catch (failure) {
      setError(shareProblem(failure));
    } finally {
      setBusy(null);
    }
  }

  const upload = () =>
    void attempt('準備中…', async () => {
      const { code } = await shareNote(note, (done, total) => setBusy(`上傳中 ${Math.round((done / total) * 100)}%`));
      AccessibilityInfo.announceForAccessibility(`分享代碼 ${code.split('').join(' ')}`);
    });

  function confirmStop() {
    Alert.alert('停止分享？', '這組代碼會失效。同學已經加入的副本不會消失。', [
      { text: '取消', style: 'cancel' },
      { text: '停止分享', style: 'destructive', onPress: () => void attempt('停止中…', () => stopSharing(note)) },
    ]);
  }

  function confirmReplace() {
    Alert.alert('用最新內容重新分享？', '會產生新的代碼，原本的代碼會失效。', [
      { text: '取消', style: 'cancel' },
      { text: '重新分享', onPress: upload },
    ]);
  }

  return (
    <ListScreen>
      <Section>
        <Row title={note.title} subtitle={`${note.pages.length} 頁`} image={coverUri(note)} icon={icons.notebook} />
      </Section>
      {share ? (
        <>
          <Section title="分享代碼" footer={`還有 ${shareDaysLeft(share, now)} 天有效。同學在「筆記」右上角的 ＋ 選「輸入分享代碼」，就會拿到自己的副本。`}>
            <Row
              title={share.code}
              icon={icons.hashtag}
              iconColor={palette.tint as string}
              strong
              accessibilityLabel={`分享代碼 ${share.code.split('').join(' ')}`}
              actions={[
                {
                  key: 'copy',
                  label: '複製',
                  icon: icons.copy,
                  onPress: () => {
                    void Clipboard.setStringAsync(share.code);
                    AccessibilityInfo.announceForAccessibility('已複製分享代碼');
                  },
                },
              ]}
            />
            <ButtonRow label="傳給同學" icon={icons.share} prominent onPress={() => void Share.share({ message: shareText(note.title, share.code) })} />
          </Section>
          <Section footer="分享的是產生代碼時的內容，之後的修改不會傳過去。">
            <ButtonRow label={busy ?? '用最新內容重新分享'} icon={icons.refresh} disabled={busy !== null} onPress={confirmReplace} />
            <ButtonRow label="停止分享" role="destructive" disabled={busy !== null} onPress={confirmStop} />
          </Section>
        </>
      ) : (
        <Section
          footer="只有驗證過的建中學生能用代碼打開，對方會拿到一份自己的副本。代碼 30 天內有效，隨時可以停止分享。">
          <ButtonRow label={busy ?? '產生分享代碼'} icon={icons.hashtag} prominent disabled={busy !== null} onPress={upload} />
        </Section>
      )}
      {error ? (
        <Section plain>
          <Notice tone="error" title={error} />
        </Section>
      ) : null}
    </ListScreen>
  );
}
