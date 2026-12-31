// 筆記 (校園 → 筆記): the subjects, then every note, with search. During a lesson the
// first row starts a note for it in one tap. Layout per
// docs/design/native-ui.md, "筆記 (Notes)".
import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { Alert } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { useNow } from '@/features/home/use-now';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { EmptyState, ListScreen, Row, Section, TextBlock, type RowAction } from '@/ui';

import { deleteNoteFiles } from './files';
import { NOTE_ACTIONS_HINT } from './guide-screen';
import {
  defaultTitle,
  expiredNotes,
  libraryNotes,
  NO_SUBJECT_LABEL,
  noteFolders,
  searchNotes,
  uniqueTitle,
  type NoteFolder,
} from './model';
import { coverUri, NoteCovers } from './note-covers';
import { newNote, NoteRow, openNote, pickPdf } from './note-row';
import { ReadOnlySection, UnverifiedWriter } from './student-gate';
import { useCurrentSubject, useSubjects } from './use-subjects';
import { useNoteWriter } from './writer';

const ANDROID = process.env.EXPO_OS === 'android';
/** Pictures of a folder's latest notes on its row. */
const FOLDER_PICTURES = 2;

const openGuide = () => router.push('/note-guide');

type SearchTextHandler = NonNullable<ComponentProps<typeof Stack.SearchBar>['onChangeText']>;

function confirmRemove({ name, notes }: NoteFolder) {
  Alert.alert('刪除科目', notes.length ? `「${name}」裡的 ${notes.length} 本筆記不會刪除，會移到「${NO_SUBJECT_LABEL}」。` : `「${name}」是空的。`, [
    { text: '取消', style: 'cancel' },
    { text: '刪除科目', style: 'destructive', onPress: () => useNotesStore.getState().removeFolder(name) },
  ]);
}

/** Any subject can be renamed or removed, the timetable's too: only its notes change, not 課表. */
function folderActions(folder: NoteFolder): RowAction[] | undefined {
  const { name } = folder;
  if (!name) return undefined;
  return [
    { key: 'rename', label: '重新命名', icon: icons.edit, onPress: () => router.push({ pathname: '/note-folder', params: { name } }) },
    { key: 'remove', label: '刪除科目', icon: icons.delete, destructive: true, onPress: () => confirmRemove(folder) },
  ];
}

export default function NotesScreen() {
  const palette = usePalette();
  const now = useNow(30_000);
  const all = useNotesStore((state) => state.notes);
  const made = useNotesStore((state) => state.folders);
  const subjects = useSubjects(palette.scheme);
  const current = useCurrentSubject(now);
  const [search, setSearch] = useState('');
  const writer = useNoteWriter();
  const guideSeen = useNotesStore((state) => state.guideSeen);

  // 最近刪除 is emptied of what has been there too long whenever 筆記 opens.
  useEffect(() => {
    const expired = expiredNotes(useNotesStore.getState().notes, Date.now()).map((note) => note.id);
    if (!expired.length) return;
    useNotesStore.getState().forget(expired);
    expired.forEach(deleteNoteFiles);
  }, []);

  const notes = libraryNotes(all);
  const folders = noteFolders(notes, subjects.names, made);
  const shown = searchNotes(notes, search);
  const deleted = all.length - notes.length;

  // Stable, as Stack.SearchBar registers its options again whenever one changes.
  const onSearchText = useCallback<SearchTextHandler>((event) => setSearch(event.nativeEvent.text), []);
  const clearSearch = useCallback(() => setSearch(''), []);

  const create = () => newNote(current);

  function startLessonNote() {
    const { addNote, lastPaper } = useNotesStore.getState();
    openNote(addNote({ title: uniqueTitle(defaultTitle(current, new Date()), notes), subject: current, ...lastPaper }));
  }

  const guide = { kind: 'icon', key: 'guide', label: '使用教學', icon: icons.help, onPress: openGuide } as const;
  // Deleted notes count: they can still be put back.
  if (!writer && !all.length) {
    return (
      <>
        <HeaderActions right={[guide]} />
        <UnverifiedWriter />
      </>
    );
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
        right={writer ? [
          guide,
          {
            kind: 'menu',
            key: 'add',
            label: '新增',
            icon: icons.add,
            actions: [
              { key: 'note', label: '新筆記', icon: icons.newNote, onPress: create },
              { key: 'pdf', label: '匯入 PDF 講義', icon: icons.pdf, onPress: () => void pickPdf(current) },
              { key: 'folder', label: '新增科目', icon: icons.newFolder, onPress: () => router.push('/note-folder') },
              { key: 'code', label: '輸入分享代碼', icon: icons.hashtag, onPress: () => router.push('/note-receive') },
            ],
          },
        ] : [guide]}
      />
      <ListScreen fab={writer ? { label: '新筆記', icon: icons.add, onPress: create } : undefined}>
        {writer || search ? null : <ReadOnlySection />}

        {!guideSeen && !search ? (
          <Section>
            <Row title="第一次用筆記？" subtitle="看看每個工具和功能怎麼用" icon={icons.help} accessory="chevron" onPress={openGuide} />
          </Section>
        ) : null}

        {writer && current && !search ? (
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

        {!search ? (
          <Section>
            <Row
              title="同學的公開筆記"
              subtitle="看建中同學公開的筆記"
              icon={icons.group}
              accessory="chevron"
              onPress={() => router.push('/(tabs)/campus/notes/public')}
            />
          </Section>
        ) : null}

        {folders.some((folder) => folder.name) && !search ? (
          <Section title="科目">
            {folders.map((folder) => (
              <Row
                key={folder.name}
                title={folder.name || NO_SUBJECT_LABEL}
                detail={String(folder.notes.length)}
                accessibilityLabel={`${folder.name || NO_SUBJECT_LABEL}，${folder.notes.length} 本筆記`}
                icon={icons.folder}
                iconColor={subjects.color(folder.name)}
                trailingImages={folder.notes.flatMap((note) => coverUri(note) ?? []).slice(0, FOLDER_PICTURES)}
                accessory="chevron"
                onPress={() => router.push({ pathname: '/(tabs)/campus/notes/folder', params: { name: folder.name } })}
                actions={writer ? folderActions(folder) : undefined}
              />
            ))}
          </Section>
        ) : null}

        {notes.length === 0 ? (
          <Section plain>
            <EmptyState
              icon={icons.notebook}
              title="還沒有筆記"
              description="用手指或觸控筆寫筆記、畫重點，也可以匯入老師的 PDF 講義，直接寫在上面。"
              action={writer ? { label: '新筆記', onPress: create } : undefined}
              secondaryAction={writer ? { label: '匯入 PDF 講義', onPress: () => void pickPdf(current) } : undefined}
            />
          </Section>
        ) : (
          <Section title={`${shown.length} 本筆記`} footer={shown.length ? `${NOTE_ACTIONS_HINT}，可以${writer ? '改名稱與科目、換封面、分享或刪除' : '匯出 PDF 或刪除'}。` : undefined}>
            {shown.length === 0 ? <TextBlock text={`找不到「${search.trim()}」。`} secondary /> : null}
            {shown.map((note) => (
              <NoteRow key={note.id} note={note} now={now} mark={subjects.mark(note.subject)} showFolder />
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
      <NoteCovers />
    </>
  );
}
