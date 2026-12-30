// 筆記 (校園 → 筆記): every note, by subject, with search. During a lesson the
// first row starts a note for it in one tap. Layout per
// docs/design/native-ui.md, "筆記 (Notes)".
import { router, Stack } from 'expo-router';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Alert } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { useNow } from '@/features/home/use-now';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { EmptyState, FilterChips, ListScreen, Row, Section, TextBlock } from '@/ui';

import { deleteNoteFiles } from './files';
import { requestImport } from './import-request';
import {
  defaultTitle,
  expiredNotes,
  formatEdited,
  libraryNotes,
  liveShare,
  NO_SUBJECT_LABEL,
  searchNotes,
  subjectsInUse,
  TRASH_DAYS,
  uniqueTitle,
  type Note,
} from './model';
import { stopSharing } from './share';
import { useCurrentSubject, useSubjects } from './use-subjects';

const ANDROID = process.env.EXPO_OS === 'android';
/** The chip for every subject; no subject has this name. */
const ALL = '\u0000all';

type SearchTextHandler = NonNullable<ComponentProps<typeof Stack.SearchBar>['onChangeText']>;

const openNote = (id: string) => router.push({ pathname: '/note', params: { id } });

function deleteNote(note: Note) {
  useNotesStore.getState().setDeleted(note.id, Date.now());
  // Its code should stop too; offline, it stops when it expires.
  if (liveShare(note, Date.now())) stopSharing(note).catch(() => {});
}

function confirmDelete(note: Note) {
  Alert.alert('刪除筆記', `「${note.title}」會移到「最近刪除」，${TRASH_DAYS} 天內可以復原。`, [
    { text: '取消', style: 'cancel' },
    { text: '刪除', style: 'destructive', onPress: () => deleteNote(note) },
  ]);
}

async function pickPdf(subject: string) {
  try {
    const picked = await File.pickFileAsync({ mimeTypes: 'application/pdf' });
    if (picked.canceled) return;
    requestImport({ file: picked.result, subject });
    router.push('/note-import');
  } catch {
    Alert.alert('無法開啟檔案', '請再試一次。');
  }
}

export default function NotesScreen() {
  const palette = usePalette();
  const now = useNow(30_000);
  const all = useNotesStore((state) => state.notes);
  const setPinned = useNotesStore((state) => state.setPinned);
  const subjects = useSubjects(palette.scheme);
  const current = useCurrentSubject(now);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(ALL);

  // 最近刪除 is emptied of what has been there too long whenever 筆記 opens.
  useEffect(() => {
    const expired = expiredNotes(useNotesStore.getState().notes, Date.now()).map((note) => note.id);
    if (!expired.length) return;
    useNotesStore.getState().forget(expired);
    expired.forEach(deleteNoteFiles);
  }, []);

  const notes = libraryNotes(all);
  const used = subjectsInUse(notes, subjects.names);
  // A subject whose last note was deleted falls back to all of them.
  const subject = used.includes(filter) ? filter : ALL;
  const shown = searchNotes(subject === ALL ? notes : notes.filter((note) => note.subject === subject), search);
  const deleted = all.length - notes.length;
  const newSubject = subject === ALL ? current : subject;

  // Stable, as Stack.SearchBar registers its options again whenever one changes.
  const onSearchText = useCallback<SearchTextHandler>((event) => setSearch(event.nativeEvent.text), []);
  const clearSearch = useCallback(() => setSearch(''), []);

  const create = () => router.push({ pathname: '/note-editor', params: { subject: newSubject } });

  function startLessonNote() {
    const { addNote, lastPaper } = useNotesStore.getState();
    openNote(addNote({ title: uniqueTitle(defaultTitle(current, new Date()), notes), subject: current, ...lastPaper }));
  }

  return (
    <>
      <Stack.SearchBar
        placeholder="搜尋標題、科目與打字內容"
        hideWhenScrolling={false}
        obscureBackground={false}
        onChangeText={onSearchText}
        onCancelButtonPress={clearSearch}
        onClose={clearSearch}
        {...(ANDROID
          ? { textColor: palette.text, hintTextColor: palette.textSecondary, headerIconColor: palette.textSecondary }
          : null)}
      />
      <HeaderActions
        right={[
          {
            kind: 'menu',
            key: 'add',
            label: '新增',
            icon: icons.add,
            actions: [
              { key: 'note', label: '新筆記', icon: icons.newNote, onPress: create },
              { key: 'pdf', label: '匯入 PDF 講義', icon: icons.pdf, onPress: () => void pickPdf(newSubject) },
              { key: 'code', label: '輸入分享代碼', icon: icons.hashtag, onPress: () => router.push('/note-receive') },
            ],
          },
        ]}
      />
      <ListScreen fab={{ label: '新筆記', icon: icons.add, onPress: create }}>
        {current && !search ? (
          <Section title="現在這節課">
            <Row
              title={`開始記${current}筆記`}
              subtitle={defaultTitle(current, now)}
              mark={subjects.mark(current)}
              accessory="chevron"
              onPress={startLessonNote}
            />
          </Section>
        ) : null}

        {used.length > 1 ? (
          <Section plain>
            <FilterChips
              options={[
                { key: ALL, label: '全部', selected: subject === ALL },
                ...used.map((name) => ({ key: name, label: name || NO_SUBJECT_LABEL, selected: subject === name })),
              ]}
              onToggle={setFilter}
            />
          </Section>
        ) : null}

        {notes.length === 0 ? (
          <Section plain>
            <EmptyState
              icon={icons.notebook}
              title="還沒有筆記"
              description="用手指或觸控筆寫筆記、畫重點，也可以匯入老師的 PDF 講義，直接寫在上面。"
              action={{ label: '新筆記', onPress: create }}
              secondaryAction={{ label: '匯入 PDF 講義', onPress: () => void pickPdf(newSubject) }}
            />
          </Section>
        ) : (
          <Section title={`${shown.length} 本筆記`}>
            {shown.length === 0 ? <TextBlock text={`找不到「${search.trim()}」。`} secondary /> : null}
            {shown.map((note) => (
              <Row
                key={note.id}
                title={note.title}
                subtitle={[note.subject, `${note.pages.length} 頁`, formatEdited(note.updatedAt, now), liveShare(note, now.getTime()) ? '分享中' : ''].filter(Boolean).join(' · ')}
                mark={subjects.mark(note.subject)}
                accessibilityLabel={[note.title, note.subject, `${note.pages.length} 頁`, formatEdited(note.updatedAt, now), note.pinned ? '已釘選' : '']
                  .filter(Boolean)
                  .join('，')}
                onPress={() => openNote(note.id)}
                toggle={{
                  label: note.pinned ? '取消釘選' : '釘選',
                  icon: icons.pin,
                  activeIcon: icons.pinFilled,
                  active: note.pinned,
                  onPress: () => setPinned(note.id, !note.pinned),
                }}
                actions={[
                  {
                    key: 'details',
                    label: '名稱與科目',
                    icon: icons.edit,
                    onPress: () => router.push({ pathname: '/note-editor', params: { id: note.id } }),
                  },
                  {
                    key: 'pdf',
                    label: '匯出 PDF',
                    icon: icons.exportPdf,
                    onPress: () => router.push({ pathname: '/note', params: { id: note.id, export: '1' } }),
                  },
                  {
                    key: 'code',
                    label: '用代碼分享',
                    icon: icons.hashtag,
                    onPress: () => router.push({ pathname: '/note-share', params: { id: note.id } }),
                  },
                  { key: 'delete', label: '刪除', icon: icons.delete, destructive: true, onPress: () => confirmDelete(note) },
                ]}
              />
            ))}
          </Section>
        )}

        {deleted > 0 ? (
          <Section>
            <Row
              title="最近刪除"
              detail={String(deleted)}
              icon={icons.delete}
              accessory="chevron"
              onPress={() => router.push('/(tabs)/campus/notes/deleted')}
            />
          </Section>
        ) : null}
      </ListScreen>
    </>
  );
}
