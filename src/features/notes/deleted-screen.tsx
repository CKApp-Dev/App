// 最近刪除: deleted notes, kept for TRASH_DAYS so one can be put back.
import { Alert } from 'react-native';

import { icons } from '@/components/icons';
import { useNow } from '@/features/home/use-now';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { ButtonRow, EmptyState, ListScreen, Row, Section } from '@/ui';

import { deleteNoteFiles } from './files';
import { TRASH_DAYS, trashDaysLeft, type Note } from './model';
import { coverUri, NoteCovers } from './note-covers';
import { useSubjects } from './use-subjects';

function confirmForget(title: string, message: string, notes: readonly Note[]) {
  Alert.alert(title, message, [
    { text: '取消', style: 'cancel' },
    {
      text: '永久刪除',
      style: 'destructive',
      onPress: () => {
        useNotesStore.getState().forget(notes.map((note) => note.id));
        notes.forEach((note) => deleteNoteFiles(note.id));
      },
    },
  ]);
}

export default function DeletedNotesScreen() {
  const { scheme } = usePalette();
  const subjects = useSubjects(scheme);
  const now = useNow(60_000).getTime();
  const all = useNotesStore((state) => state.notes);
  const setDeleted = useNotesStore((state) => state.setDeleted);
  const deleted = all.filter((note) => note.deletedAt !== null).sort((a, b) => b.deletedAt! - a.deletedAt!);

  if (!deleted.length) {
    return (
      <ListScreen>
        <Section plain>
          <EmptyState icon={icons.delete} title="沒有刪除的筆記" description={`刪除的筆記會在這裡保留 ${TRASH_DAYS} 天。`} />
        </Section>
      </ListScreen>
    );
  }
  return (
    <>
      <ListScreen>
        <Section footer={`超過 ${TRASH_DAYS} 天會永久刪除。`}>
          {deleted.map((note) => {
            const restore = () => setDeleted(note.id, null);
            return (
              <Row
                key={note.id}
                title={note.title}
                subtitle={`${note.pages.length} 頁 · 還有 ${trashDaysLeft(note.deletedAt!, now)} 天`}
                image={coverUri(note)}
                mark={subjects.mark(note.subject)}
                onPress={() =>
                  Alert.alert('復原筆記？', `「${note.title}」會放回筆記。`, [
                    { text: '取消', style: 'cancel' },
                    { text: '復原', onPress: restore },
                  ])
                }
                actions={[
                  { key: 'restore', label: '復原', icon: icons.restore, onPress: restore },
                  {
                    key: 'forget',
                    label: '永久刪除',
                    icon: icons.delete,
                    destructive: true,
                    onPress: () => confirmForget('永久刪除？', `「${note.title}」會永久刪除，無法復原。`, [note]),
                  },
                ]}
              />
            );
          })}
        </Section>
        <Section>
          <ButtonRow
            label="全部永久刪除"
            role="destructive"
            onPress={() => confirmForget('全部永久刪除？', `${deleted.length} 本筆記會永久刪除，無法復原。`, deleted)}
          />
        </Section>
      </ListScreen>
      <NoteCovers />
    </>
  );
}
