// /campus/notes/public: the notes students made public, for every verified 建中
// student. Layout per docs/design/native-ui.md, "筆記 (Notes)".
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { icons } from '@/components/icons';
import { useNow } from '@/features/home/use-now';
import { GRADE_NAMES } from '@/features/study/model';
import { usePalette } from '@/theme/palette';
import { ButtonRow, EmptyState, FilterChips, ListScreen, Loading, Notice, Row, Section } from '@/ui';

import { formatEdited, NOTE_LICENSE } from './model';
import { openLicense, publicActions } from './public-actions';
import { refreshPublicNotes, showEveryone, usePublicNotes, type PublicFilter, type PublicNote } from './public-notes';
import { shareProblem } from './share';
import { StudentGate } from './student-gate';
import { useSubjects } from './use-subjects';

const ALL = 'all';
const MINE = 'mine';
const SUBJECT = 'subject:';

function filterOf(key: string): PublicFilter {
  if (key === MINE) return { kind: 'mine' };
  return key.startsWith(SUBJECT) ? { kind: 'subject', subject: key.slice(SUBJECT.length) } : { kind: 'all' };
}

export default function PublicNotesScreen() {
  return (
    <StudentGate title="看同學公開的筆記" description="建中同學公開的筆記都在這裡，可以直接看，也可以存一份到自己的筆記。">
      <PublicNotes />
    </StudentGate>
  );
}

function PublicNotes() {
  const { scheme } = usePalette();
  const subjects = useSubjects(scheme);
  const now = useNow(60_000);
  const [chosen, setChosen] = useState(ALL);
  const list = usePublicNotes(filterOf(chosen));
  const pages = list.data?.pages ?? [];
  const notes = pages.flatMap((page) => page.notes);
  const muted = pages[0]?.muted ?? 0;

  const chips = [
    { key: ALL, label: '全部' },
    { key: MINE, label: '我公開的' },
    ...subjects.names.map((name) => ({ key: SUBJECT + name, label: name })),
  ].map((chip) => ({ ...chip, selected: chip.key === chosen }));

  function unmute() {
    showEveryone().then(refreshPublicNotes, (error: unknown) => Alert.alert('無法重新顯示', shareProblem(error)));
  }

  return (
    <ListScreen onRefresh={() => list.refetch()}>
      <Section plain>
        <FilterChips options={chips} onToggle={(key) => setChosen(key === chosen ? ALL : key)} />
      </Section>
      {list.isPending ? (
        <Section plain><Loading label="正在載入筆記…" /></Section>
      ) : list.isError && notes.length === 0 ? (
        <Section plain>
          <Notice tone="error" title="無法載入筆記" message={shareProblem(list.error)} action={{ label: '重試', onPress: () => void list.refetch() }} />
        </Section>
      ) : notes.length === 0 && !list.hasNextPage ? (
        <Section plain>
          <EmptyState
            icon={icons.group}
            title={chosen === MINE ? '你還沒有公開筆記' : '還沒有人公開筆記'}
            description="在自己的筆記選「分享給同學」，打開「公開給所有建中學生」。"
          />
        </Section>
      ) : (
        <Section>
          {notes.map((note) => (
            <PublicRow key={note.shareId} note={note} now={now} mark={subjects.mark(note.subject)} />
          ))}
          {list.hasNextPage ? (
            <ButtonRow
              label={list.isFetchingNextPage ? '載入中…' : list.isFetchNextPageError ? '載入失敗，再試一次' : '載入更多'}
              disabled={list.isFetchingNextPage}
              onPress={() => void list.fetchNextPage()}
            />
          ) : null}
        </Section>
      )}
      {muted > 0 ? <Section plain footer={`已隱藏 ${muted} 位同學的筆記。`} footerAction={{ label: '重新顯示', onPress: unmute }} /> : null}
      <Section footer={`公開的筆記以 ${NOTE_LICENSE} 授權：分享時要標示作者，不能用在商業用途，也不能分享改過的版本。`}>
        <Row title="授權條款" detail={NOTE_LICENSE} icon={icons.license} accessory="external" onPress={openLicense} />
      </Section>
    </ListScreen>
  );
}

function PublicRow({ note, now, mark }: { note: PublicNote; now: Date; mark: ReturnType<ReturnType<typeof useSubjects>['mark']> }) {
  const author = `${note.mine ? '我' : note.ownerName} · ${note.license}`;
  const facts = [GRADE_NAMES[note.ownerGrade], note.subject, `${note.pageCount} 頁`, formatEdited(note.createdAt, now)].filter(Boolean).join(' · ');
  const hidden = note.hidden ? '多位同學檢舉，目前只有你看得到' : '';
  return (
    <Row
      title={note.title}
      subtitle={author}
      note={hidden || facts}
      image={note.cover}
      mark={mark}
      accessibilityLabel={[note.title, author, facts, hidden].filter(Boolean).join('，')}
      onPress={() => router.push({ pathname: '/note-public', params: { id: note.shareId } })}
      actions={publicActions(note)}
    />
  );
}
