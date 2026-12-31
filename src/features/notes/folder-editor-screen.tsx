// /note-folder (modal): a new subject's name, or with `name` a subject's new one.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { formHeader } from '@/features/todo/editor-header';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { ListScreen, Notice, Section, TextFieldRow } from '@/ui';

import { folderProblem, libraryNotes, MAX_FOLDER, noteFolders } from './model';
import { WriterGate } from './student-gate';
import { useSubjects } from './use-subjects';

export default function FolderEditorScreen() {
  return <WriterGate><FolderForm /></WriterGate>;
}

function FolderForm() {
  const { name: before } = useLocalSearchParams<{ name?: string }>();
  const { scheme } = usePalette();
  const subjects = useSubjects(scheme);
  const notes = useNotesStore((state) => state.notes);
  const made = useNotesStore((state) => state.folders);
  const [name, setName] = useState(before ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  function save() {
    const next = name.replace(/\s+/g, ' ').trim();
    const others = noteFolders(libraryNotes(notes), subjects.names, made).filter((folder) => folder.name !== before);
    const found = folderProblem(next, others);
    if (found) {
      setProblem(found);
      return;
    }
    const store = useNotesStore.getState();
    if (!before) store.addFolder(next);
    else if (next !== before) store.renameFolder(before, next);
    router.back();
  }

  return (
    <>
      <Stack.Screen options={{ title: before ? '重新命名科目' : '新增科目' }} />
      <HeaderActions {...formHeader(() => router.back(), save, name.trim() !== '', before ? '儲存' : '建立')} />
      <ListScreen>
        <Section footer={before ? undefined : '可以輸入任何名稱，例如「多元選修」、「段考複習」或「社團」。課表的科目寫了筆記就會自動出現。'}>
          <TextFieldRow
            label="名稱"
            value={name}
            onChangeText={(value) => {
              setName(value);
              setProblem(null);
            }}
            maxLength={MAX_FOLDER}
            autoFocus
          />
        </Section>
        {problem ? (
          <Section plain>
            <Notice tone="error" title={problem} />
          </Section>
        ) : null}
      </ListScreen>
    </>
  );
}
