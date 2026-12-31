// /campus/notes/folder?name: the notes in one folder. '' is 其他.
import { Stack, useLocalSearchParams } from 'expo-router';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { useNow } from '@/features/home/use-now';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { EmptyState, ListScreen, Section } from '@/ui';

import { libraryNotes, NO_SUBJECT_LABEL } from './model';
import { NoteCovers } from './note-covers';
import { newNote, NoteRow, pickPdf } from './note-row';
import { ReadOnlySection } from './student-gate';
import { useSubjects } from './use-subjects';
import { useNoteWriter } from './writer';

export default function FolderScreen() {
  const { name = '' } = useLocalSearchParams<{ name?: string }>();
  const { scheme } = usePalette();
  const subjects = useSubjects(scheme);
  const now = useNow(30_000);
  const notes = libraryNotes(useNotesStore((state) => state.notes)).filter((note) => note.subject === name);
  const writer = useNoteWriter();
  const create = () => newNote(name);
  return (
    <>
      <Stack.Screen options={{ title: name || NO_SUBJECT_LABEL }} />
      <HeaderActions
        right={writer ? [
          {
            kind: 'menu',
            key: 'add',
            label: '新增',
            icon: icons.add,
            actions: [
              { key: 'note', label: '新筆記', icon: icons.newNote, onPress: create },
              { key: 'pdf', label: '匯入 PDF 講義', icon: icons.pdf, onPress: () => void pickPdf(name) },
            ],
          },
        ] : []}
      />
      <ListScreen fab={writer ? { label: '新筆記', icon: icons.add, onPress: create } : undefined}>
        {writer ? null : <ReadOnlySection />}
        {notes.length ? (
          <Section title={`${notes.length} 本筆記`}>
            {notes.map((note) => (
              <NoteRow key={note.id} note={note} now={now} mark={subjects.mark(name)} />
            ))}
          </Section>
        ) : (
          <Section plain>
            <EmptyState
              icon={icons.folder}
              title="這個科目還沒有筆記"
              description={writer ? '在這裡新增筆記，或從其他筆記的「名稱與科目」移進來。' : undefined}
              action={writer ? { label: '新筆記', onPress: create } : undefined}
            />
          </Section>
        )}
      </ListScreen>
      <NoteCovers />
    </>
  );
}
