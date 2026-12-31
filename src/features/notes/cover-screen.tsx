// /note-cover?id (modal): what a note looks like in the lists: its first page,
// a design with its name on it, or a photo. Kept on 儲存.
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { doneHeader, formHeader } from '@/features/todo/editor-header';
import { useNotesStore } from '@/store/notes';
import { ButtonRow, EmptyState, ListScreen, PickerRow, Section } from '@/ui';
import type { HexColor } from '@/ui/types';

import { TONE_COLORS } from './engine/paper';
import { deleteJpeg, savePhoto } from './files';
import { COVER_PATTERNS, coverKey, type CoverPattern, type CoverStyle, type Note } from './model';
import { coverJob } from './note-covers';
import { COVER_COLORS } from './palette';
import { PictureGrid, Pictures } from './picture-grid';
import { WriterGate } from './student-gate';

const COLOR_OPTIONS = COVER_COLORS.map(({ label, value }) => ({ label, value, dot: value as HexColor }));

export default function CoverScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const note = useNotesStore((state) => state.notes.find((item) => item.id === id));
  if (note) return <WriterGate><CoverForm note={note} /></WriterGate>;
  return (
    <>
      <HeaderActions {...doneHeader(() => router.back())} />
      <ListScreen>
        <Section plain>
          <EmptyState icon={icons.help} title="找不到這本筆記" />
        </Section>
      </ListScreen>
    </>
  );
}

type Choice = 'page' | 'photo' | CoverPattern;

function CoverForm({ note }: { note: Note }) {
  const saved = note.coverStyle;
  const [choice, setChoice] = useState<Choice>(!saved ? 'page' : saved.kind === 'photo' ? 'photo' : saved.pattern);
  const [color, setColor] = useState(saved?.kind === 'design' ? saved.color : COVER_COLORS[0].value);
  const [photo, setPhoto] = useState(saved?.kind === 'photo' ? saved.asset : null);
  const [picking, setPicking] = useState(false);
  /** Photos copied into the note's folder here; those not kept are deleted when this closes. */
  const picked = useRef<string[]>([]);
  useEffect(() => () => {
    const kept = useNotesStore.getState().notes.find((item) => item.id === note.id)?.coverStyle;
    for (const asset of picked.current) if (kept?.kind !== 'photo' || kept.asset !== asset) deleteJpeg(note.id, asset);
  }, [note.id]);

  const styleOf = (value: Choice): CoverStyle | undefined => {
    if (value === 'page') return undefined;
    if (value === 'photo') return photo ? { kind: 'photo', asset: photo } : undefined;
    return { kind: 'design', pattern: value, color };
  };
  const choices: { value: Choice; label: string }[] = [
    { value: 'page', label: '第一頁' },
    ...COVER_PATTERNS.map(({ id, label }) => ({ value: id, label })),
    ...(photo ? [{ value: 'photo' as const, label: '照片' }] : []),
  ];
  const looks = choices.map((item) => ({ ...item, note: { ...note, coverStyle: styleOf(item.value) } }));
  const paper = TONE_COLORS[note.tone];

  async function pickPhoto() {
    setPicking(true);
    try {
      const { assets } = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
      const chosen = assets?.[0];
      if (!chosen) return;
      const { asset } = await savePhoto(note.id, chosen.uri, chosen.width, chosen.height);
      picked.current.push(asset);
      setPhoto(asset);
      setChoice('photo');
    } catch (error) {
      console.warn('[notes] cover photo:', error);
      Alert.alert('無法加入照片', '請再試一次。');
    } finally {
      setPicking(false);
    }
  }

  function save() {
    const style = styleOf(choice);
    useNotesStore.getState().setCoverStyle(note.id, style);
    // The photo it had is only the cover's.
    if (saved?.kind === 'photo' && (style?.kind !== 'photo' || style.asset !== saved.asset)) deleteJpeg(note.id, saved.asset);
    router.back();
  }

  return (
    <>
      <HeaderActions {...formHeader(() => router.back(), save, !picking)} />
      <ListScreen>
        <Section footer={choice === 'page' ? '封面會跟著第一頁的內容更新。' : '封面只會顯示在筆記列表，不會加進頁面或匯出的 PDF。'}>
          <PictureGrid
            label="封面"
            options={looks.map((look) => ({
              value: look.value,
              label: look.label,
              picture: coverKey(look.note),
              fill: COVER_PATTERNS.some(({ id }) => id === look.value) ? color : paper.paper,
              edge: paper.border,
            }))}
            value={choice}
            onChange={setChoice}
          />
          {choice !== 'page' && choice !== 'photo' ? (
            <PickerRow label="顏色" icon={icons.palette} value={color} options={COLOR_OPTIONS} onChange={setColor} />
          ) : null}
        </Section>
        <Section>
          <ButtonRow label={photo ? '換一張照片' : '用照片當封面'} icon={icons.photo} disabled={picking} onPress={() => void pickPhoto()} />
        </Section>
      </ListScreen>
      <Pictures jobs={looks.map((look) => coverJob(look.note))} />
    </>
  );
}
