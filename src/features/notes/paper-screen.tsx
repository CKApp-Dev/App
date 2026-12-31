// /note-paper?id&page (modal): the paper of one page of a note, chosen from
// pictures. A tap applies it and goes back to the page.
import { router, useLocalSearchParams } from 'expo-router';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { useNotesStore } from '@/store/notes';
import { ListScreen, Section } from '@/ui';

import { pageStorage } from './files';
import { changePaper, type PaperId } from './model';
import { PaperPicker, PaperPictures } from './paper-picker';
import { WriterGate } from './student-gate';

export default function PaperScreen() {
  return <WriterGate><PaperChoice /></WriterGate>;
}

function PaperChoice() {
  const { id, page: pageId } = useLocalSearchParams<{ id: string; page: string }>();
  const note = useNotesStore((state) => state.notes.find((item) => item.id === id));
  const page = note?.pages.find((item) => item.id === pageId);

  function choose(paper: PaperId) {
    if (note && page && page.paper !== paper) {
      const changed = changePaper(page, paper, pageStorage(note.id).read(page.id));
      useNotesStore.getState().setPages(note.id, note.pages.map((item) => (item.id === page.id ? changed : item)));
    }
    router.back();
  }

  return (
    <>
      <HeaderActions left={[{ kind: 'icon', key: 'cancel', label: '取消', icon: icons.close, onPress: () => router.back() }]} />
      <ListScreen>
        {note && page ? (
          <Section footer="只換這一頁的紙張，寫好的內容不會變。">
            <PaperPicker value={page.paper} tone={note.tone} onChange={choose} />
          </Section>
        ) : null}
      </ListScreen>
      {note && page ? <PaperPictures tone={note.tone} /> : null}
    </>
  );
}
