// A note in 筆記 and in a folder: its first page, its name and what can be
// done with it.
import { router } from 'expo-router';
import { File } from 'expo-file-system';
import { Alert } from 'react-native';

import { icons } from '@/components/icons';
import { useNotesStore } from '@/store/notes';
import { Row } from '@/ui';
import type { RowMark } from '@/ui/types';

import { requestImport } from './import-request';
import { creditLine, formatEdited, livePublic, liveShare, TRASH_DAYS, type Note } from './model';
import { coverUri } from './note-covers';
import { refreshPublicNotes } from './public-notes';
import { stopSharing, unpublish } from './share';
import { useNoteWriter } from './writer';

export const openNote = (id: string) => router.push({ pathname: '/note', params: { id } });

export const newNote = (folder: string) => router.push({ pathname: '/note-editor', params: { subject: folder } });

export async function pickPdf(folder: string) {
  try {
    const picked = await File.pickFileAsync({ mimeTypes: 'application/pdf' });
    if (picked.canceled) return;
    requestImport({ file: picked.result, subject: folder });
    router.push('/note-import');
  } catch {
    Alert.alert('無法開啟檔案', '請再試一次。');
  }
}

function deleteNote(note: Note) {
  useNotesStore.getState().setDeleted(note.id, Date.now());
  // Its code should stop too; offline, it stops when it expires.
  if (liveShare(note, Date.now())) stopSharing(note).catch(() => {});
  const open = livePublic(note, Date.now());
  // A public copy would stay up for months, so say when it did not come down.
  if (open) {
    unpublish(open.id).then(refreshPublicNotes, () => {
      Alert.alert('這本筆記還是公開的', `「${note.title}」已從手機刪除，但無法連線取消公開。請稍後到「同學的公開筆記」的「我公開的」取消。`);
    });
  }
}

function confirmDelete(note: Note) {
  Alert.alert('刪除筆記', `「${note.title}」會移到「最近刪除」，${TRASH_DAYS} 天內可以復原。${livePublic(note, Date.now()) ? '也會取消公開。' : ''}`, [
    { text: '取消', style: 'cancel' },
    { text: '刪除', style: 'destructive', onPress: () => deleteNote(note) },
  ]);
}

export function NoteRow({ note, now, mark, showFolder = false }: {
  note: Note;
  now: Date;
  /** Stands in until the note's picture is drawn. */
  mark: RowMark;
  /** Names its folder, in a list of notes from several. */
  showFolder?: boolean;
}) {
  const writer = useNoteWriter();
  const facts = [
    creditLine(note.origin),
    showFolder ? note.subject : '',
    `${note.pages.length} 頁`,
    formatEdited(note.updatedAt, now),
    livePublic(note, now.getTime()) ? '公開中' : '',
    liveShare(note, now.getTime()) ? '分享中' : '',
  ].filter(Boolean);
  return (
    <Row
      title={note.title}
      subtitle={facts.join(' · ')}
      image={coverUri(note)}
      mark={mark}
      accessibilityLabel={[note.title, ...facts, ...(note.pinned ? ['已釘選'] : [])].join('，')}
      onPress={() => openNote(note.id)}
      toggle={{
        label: note.pinned ? '取消釘選' : '釘選',
        icon: icons.pin,
        activeIcon: icons.pinFilled,
        active: note.pinned,
        onPress: () => useNotesStore.getState().setPinned(note.id, !note.pinned),
      }}
      actions={[
        ...(writer
          ? [
              {
                key: 'details',
                label: '名稱與科目',
                icon: icons.edit,
                onPress: () => router.push({ pathname: '/note-editor', params: { id: note.id } }),
              },
              {
                key: 'cover',
                label: '封面',
                icon: icons.photo,
                onPress: () => router.push({ pathname: '/note-cover', params: { id: note.id } }),
              },
            ]
          : []),
        {
          key: 'pdf',
          label: '匯出 PDF',
          icon: icons.exportPdf,
          onPress: () => router.push({ pathname: '/note', params: { id: note.id, export: '1' } }),
        },
        {
          key: 'code',
          label: '分享給同學',
          icon: icons.group,
          onPress: () => router.push({ pathname: '/note-share', params: { id: note.id } }),
        },
        { key: 'delete', label: '刪除', icon: icons.delete, destructive: true, onPress: () => confirmDelete(note) },
      ]}
    />
  );
}
