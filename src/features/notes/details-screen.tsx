// /note-editor (modal): a new note's name, subject and paper, or an existing
// note's. Without `id` it makes the note and opens it.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { doneHeader, formHeader } from '@/features/todo/editor-header';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { EmptyState, ListScreen, PickerRow, Section, TextFieldRow } from '@/ui';

import { cleanSubject, defaultTitle, libraryNotes, MAX_FOLDER, MAX_TITLE, TONES, uniqueTitle, type Note } from './model';
import { PaperPicker, PaperPictures } from './paper-picker';
import { WriterGate } from './student-gate';
import { TYPED, useSubjectOptions, useSubjects } from './use-subjects';

const TONE_OPTIONS = TONES.map(({ id, label }) => ({ value: id, label }));

const PAPER_HINTS: Partial<Record<Note['paper'], string>> = {
  cornell: '左邊寫關鍵字，右邊寫筆記，下面寫總結，適合考前複習。',
  mistakes: '抄下題目、你的答案和正確解法，記下為什麼錯。',
  vocab: '單字、詞性、意思和例句，搭配遮字膠帶就能自己考自己。',
  essay: '學測國寫答題卷的格式：直式，每行 22 字，一頁 38 行。第一張寫第一大題，加一頁寫第二大題。',
};

const close = () => router.back();

export default function NoteDetailsScreen() {
  return <WriterGate><NoteDetails /></WriterGate>;
}

function NoteDetails() {
  const params = useLocalSearchParams<{ id?: string; subject?: string }>();
  const note = useNotesStore((state) => state.notes.find((item) => item.id === params.id));
  if (params.id && !note) {
    return (
      <>
        <Stack.Screen options={{ title: '名稱與科目' }} />
        <HeaderActions {...doneHeader(close)} />
        <ListScreen>
          <Section plain>
            <EmptyState icon={icons.help} title="找不到這本筆記" />
          </Section>
        </ListScreen>
      </>
    );
  }
  return <DetailsForm note={note} subject={params.subject ?? ''} />;
}

function DetailsForm({ note, subject: startSubject }: { note?: Note; subject: string }) {
  const { scheme } = usePalette();
  const subjects = useSubjects(scheme);
  const [openedAt] = useState(() => new Date());
  const [draft, setDraft] = useState(() => {
    const { lastPaper } = useNotesStore.getState();
    return note
      ? { title: note.title, subject: note.subject, paper: note.paper, tone: note.tone }
      : { title: '', subject: startSubject, paper: lastPaper.paper, tone: lastPaper.tone };
  });
  const edit = (changes: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...changes }));

  // A new note left without a name takes the subject and the date.
  const subject = cleanSubject(draft.subject);
  const suggested = defaultTitle(subject, openedAt);
  const title = draft.title.trim() || (note ? '' : suggested);
  const [typing, setTyping] = useState(false);
  const options = useSubjectOptions(subjects.names, ...(typing ? [] : [draft.subject]));

  function chooseSubject(value: string) {
    setTyping(value === TYPED);
    edit({ subject: value === TYPED ? '' : value });
  }

  function save() {
    const { notes, addNote, updateDetails } = useNotesStore.getState();
    if (note) {
      updateDetails(note.id, { ...draft, subject, title });
      close();
      return;
    }
    const id = addNote({ ...draft, subject, title: draft.title.trim() ? title : uniqueTitle(suggested, libraryNotes(notes)) });
    // Close the sheet, then show the note over the list.
    router.back();
    router.push({ pathname: '/note', params: { id } });
  }

  return (
    <>
      <Stack.Screen options={{ title: note ? '名稱與科目' : '新筆記' }} />
      <HeaderActions {...formHeader(close, save, title !== '', note ? '儲存' : '建立')} />
      <ListScreen>
        <Section>
          <TextFieldRow
            label="名稱"
            value={draft.title}
            onChangeText={(value) => edit({ title: value })}
            placeholder={note ? '名稱' : suggested}
            maxLength={MAX_TITLE}
          />
          <PickerRow
            label="科目"
            value={typing ? TYPED : draft.subject}
            options={options}
            onChange={chooseSubject}
          />
          {typing ? (
            <TextFieldRow
              label="科目名稱"
              value={draft.subject}
              onChangeText={(value) => edit({ subject: value })}
              placeholder="例如 多元選修"
              maxLength={MAX_FOLDER}
              autoFocus
            />
          ) : null}
        </Section>
        <Section title="紙張" footer={PAPER_HINTS[draft.paper] ?? (note ? '只影響之後新增的頁面。' : '之後可以每一頁換不同的紙張。')}>
          <PaperPicker value={draft.paper} tone={draft.tone} onChange={(paper) => edit({ paper })} />
          <PickerRow label="顏色" value={draft.tone} options={TONE_OPTIONS} onChange={(tone) => edit({ tone })} />
        </Section>
      </ListScreen>
      <PaperPictures tone={draft.tone} />
    </>
  );
}
