// /note-share (modal): who else can see a note: every student, or whoever has
// its code. Layout per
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
import { ButtonRow, EmptyState, ListScreen, Notice, Row, Section, ToggleRow } from '@/ui';

import { canPublish, canShare, creditLine, livePublic, liveShare, NOTE_LICENSE, shareDaysLeft, shareText, type Note } from './model';
import { coverUri, NoteCovers } from './note-covers';
import { confirmUnpublish, openLicense } from './public-actions';
import { refreshPublicNotes, usePublicNotes } from './public-notes';
import { publishNote, shareNote, shareProblem, stopSharing } from './share';
import { StudentGate } from './student-gate';

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const note = useNotesStore((state) => state.notes.find((item) => item.id === id));
  return (
    <>
      <HeaderActions {...doneHeader(() => router.back())} />
      {note ? (
        <StudentGate title="和同學分享筆記" description="公開給所有建中學生，或產生一組代碼，只傳給你選的同學。">
          {canShare(note) ? <ShareForm note={note} /> : <Credit note={note} />}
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

/** A copy of a public note: its licence does not let a changed version be passed on. */
function Credit({ note }: { note: Note }) {
  return (
    <ListScreen>
      <Section footer="這是別人公開的筆記，你存的是可以自己寫的副本。授權不允許分享改過的版本，所以不能再公開或用代碼分享；可以請同學自己到「同學的公開筆記」看。">
        <Row title={note.title} subtitle={creditLine(note.origin)} image={coverUri(note)} icon={icons.notebook} />
        <Row title="授權條款" detail={note.origin?.license} icon={icons.license} accessory="external" onPress={openLicense} />
      </Section>
    </ListScreen>
  );
}

function ShareForm({ note }: { note: Note }) {
  const palette = usePalette();
  const now = useNow(60_000).getTime();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const share = liveShare(note, now);
  const open = livePublic(note, now);
  // What the server has: the note may have been taken down or hidden since.
  const mine = usePublicNotes({ kind: 'mine' }, open !== null);
  const hidden = mine.data?.pages.some((page) => page.notes.some((item) => item.shareId === open?.id && item.hidden)) ?? false;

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

  const publish = () =>
    void attempt('準備中…', async () => {
      await publishNote(note, (done, total) => setBusy(`上傳中 ${Math.round((done / total) * 100)}%`));
      void refreshPublicNotes();
      AccessibilityInfo.announceForAccessibility('已公開');
    });

  function confirmPublish() {
    const imported = note.pages.some((page) => page.background);
    Alert.alert('公開給所有建中學生？', [
      '驗證過的建中學生都能看到這本筆記、資料夾名稱，以及你的暱稱和年級。',
      `筆記會以 ${NOTE_LICENSE} 授權：別人可以分享，但要標示作者，不能用在商業用途，也不能分享改過的版本。取消公開後，已經存下的副本仍適用這個授權。`,
      `${imported ? '這本筆記有匯入的 PDF。' : ''}請只公開自己寫的內容；老師的講義、課本或參考書，要先得到作者同意。`,
    ].join('\n\n'), [
      { text: '取消', style: 'cancel' },
      { text: '同意並公開', onPress: publish },
    ]);
  }

  function setPublic(value: boolean) {
    if (value) confirmPublish();
    else if (open) confirmUnpublish({ shareId: open.id, title: note.title });
  }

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
    <>
      <ListScreen>
        <Section>
          <Row title={note.title} subtitle={`${note.pages.length} 頁`} image={coverUri(note)} icon={icons.notebook} />
        </Section>
        {canPublish(note) ? (
          <Section
            title="公開"
            footer={open
              ? `所有驗證過的建中學生都能在「同學的公開筆記」看到，還有 ${shareDaysLeft(open, now)} 天。之後的修改要按「用最新內容更新」才會公開。`
              : `打開後，所有驗證過的建中學生都能看到這本筆記和你的暱稱、年級，以 ${NOTE_LICENSE} 授權。隨時可以關掉。`}
            footerAction={{ label: '授權條款', onPress: openLicense }}>
            <ToggleRow
              label="公開給所有建中學生"
              subtitle={open ? NOTE_LICENSE : undefined}
              icon={icons.group}
              value={open !== null}
              onValueChange={setPublic}
              disabled={busy !== null}
            />
            {open ? <ButtonRow label={busy ?? '用最新內容更新'} icon={icons.refresh} disabled={busy !== null} onPress={publish} /> : null}
            {!open && busy ? <ButtonRow label={busy} disabled onPress={publish} /> : null}
          </Section>
        ) : (
          <Section footer={`這是${note.origin?.author || '同學'}分享給你的筆記，只有自己寫的筆記才能公開。`}>
            <Row title="不能公開" icon={icons.group} disabled />
          </Section>
        )}
        {open && hidden ? (
          <Section plain>
            <Notice tone="error" title="這本筆記已被隱藏" message="有多位同學檢舉，目前只有你看得到，管理員確認後才會恢復。" />
          </Section>
        ) : null}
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
            title="只給有代碼的同學"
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
      {/* A public note is listed with its cover. */}
      <NoteCovers />
    </>
  );
}
