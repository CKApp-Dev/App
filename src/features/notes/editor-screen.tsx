// /note (full screen): one note. The pages are a canvas in a WebView
// (engine/), the header and the tools are native. Layout per
// docs/design/native-ui.md, "筆記 (Notes)".
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderActions, type HeaderMenuEntry } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { doneHeader } from '@/features/todo/editor-header';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';
import { EmptyState, ListScreen, Section } from '@/ui';

import { closeFigureBox, toggleFigureBox, useFigureBox } from './choose-figure';
import { TONE_COLORS } from './engine/paper';
import type { FromEngine, ToEngine } from './engine/protocol';
import { FigureBox } from './figure-box';
import type { Note } from './model';
import { PencilArea } from './pencil-area';
import { openVerify, useStartSession } from './student-gate';
import { NoteToolbar, ShowToolbar } from './toolbar';
import { useNoteEditor } from './use-note-editor';
import { WebPage, type WebPageHandle } from './web-page';
import { useOpenNoteWriter } from './writer';

const EDITOR_PAGE = require('@/assets/notes/editor.html') as number;

/** From this width the tools sit under the header, out of the writing hand's way. */
const TABLET_WIDTH = 700;

export default function NoteScreen() {
  const { id, export: exports } = useLocalSearchParams<{ id: string; export?: string }>();
  const note = useNotesStore((state) => state.notes.find((item) => item.id === id));
  const writer = useOpenNoteWriter();
  const [openedAsWriter] = useState(writer);
  if (!note) {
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
  // Verifying from an open note opens it again to write in, but does not export it again.
  return (
    <NoteEditor
      key={`${note.id} ${writer}`}
      note={note}
      readOnly={!writer}
      exportOnOpen={exports === '1' && writer === openedAsWriter}
    />
  );
}

/** In place of the tools, for someone who may only read the note. */
function ReadOnlyBar({ bottomInset }: { bottomInset: number }) {
  const palette = usePalette();
  useStartSession();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={openVerify}
      style={[styles.readOnly, { backgroundColor: palette.surface, paddingBottom: bottomInset + 12 }]}>
      <Text style={[styles.readOnlyText, { color: palette.textSecondary }]}>
        寫筆記只限建中學生。<Text style={{ color: palette.tint }}>驗證身分</Text>
      </Text>
    </Pressable>
  );
}

function NoteEditor({ note, readOnly, exportOnOpen }: { note: Note; readOnly: boolean; exportOnOpen: boolean }) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const canvas = useRef<WebPageHandle<ToEngine>>(null);
  const editor = useNoteEditor(note, palette.scheme, canvas, { readOnly, exportOnOpen });
  const [failed, setFailed] = useState(false);
  const { state, page, pageIndex, toolbox, exporting } = editor;
  const busy = !editor.ready || exporting !== null;
  const top = width >= TABLET_WIDTH;
  // Every note opens with its tools: someone new would not know to look for them.
  const [toolsHidden, setToolsHidden] = useState(false);

  const figuresOpen = useFigureBox((state) => state.open);
  useEffect(() => closeFigureBox, []);

  function hideTools() {
    closeFigureBox();
    setToolsHidden(true);
    editor.say(`工具列收起來了，${top ? '右上角' : '右下角'}的「工具」可以再打開`);
  }

  const tapes: HeaderMenuEntry[] = state.hasTape
    ? [
        { key: 'cover', label: '膠帶全部蓋回', icon: icons.cover, onPress: () => editor.showTapes(false) },
        { key: 'reveal', label: '膠帶全部掀開', icon: icons.reveal, onPress: () => editor.showTapes(true) },
      ]
    : [];
  const guide: HeaderMenuEntry = { key: 'guide', label: '使用教學', icon: icons.help, onPress: () => router.push('/note-guide') };
  const menu: HeaderMenuEntry[] = readOnly ? [...tapes, guide] : [
    { key: 'add', label: '加一頁', icon: icons.newNote, onPress: editor.addPage },
    {
      kind: 'submenu',
      key: 'page',
      label: `第 ${pageIndex + 1} 頁`,
      icon: icons.list,
      actions: [
        { key: 'copy', label: '複製這一頁', icon: icons.copy, onPress: editor.copyPage },
        ...(pageIndex > 0 ? [{ key: 'up', label: '往前移', icon: icons.moveUp, onPress: () => editor.movePage(-1) }] : []),
        ...(pageIndex < note.pages.length - 1 ? [{ key: 'down', label: '往後移', icon: icons.moveDown, onPress: () => editor.movePage(1) }] : []),
        ...(note.pages.length > 1
          ? [{ key: 'delete', label: '刪除這一頁', icon: icons.delete, destructive: true, onPress: editor.deletePage }]
          : []),
      ],
    },
    // A PDF page covers its paper.
    ...(page && !page.background
      ? [
          {
            key: 'paper',
            label: '這一頁的紙張',
            icon: icons.paper,
            onPress: () => router.push({ pathname: '/note-paper', params: { id: note.id, page: page.id } }),
          },
        ]
      : []),
    ...tapes,
    {
      key: 'details',
      label: '名稱與科目',
      icon: icons.edit,
      onPress: () => router.push({ pathname: '/note-editor', params: { id: note.id } }),
    },
    { key: 'front', label: '封面', icon: icons.photo, onPress: () => void editor.openCover() },
    guide,
  ];

  const toolbar = readOnly ? <ReadOnlyBar bottomInset={top ? 0 : insets.bottom} /> : toolsHidden ? null : (
    <NoteToolbar
      toolbox={toolbox}
      selection={state.selection}
      ink={TONE_COLORS[note.tone].ink}
      tone={note.tone}
      top={top}
      bottomInset={top ? 0 : insets.bottom}
      figuresOpen={figuresOpen}
      onChange={(changes) => {
        closeFigureBox();
        editor.changeTool(changes);
      }}
      onSelection={editor.act}
      onPhoto={editor.choosePhoto}
      onFigures={toggleFigureBox}
      onFinger={editor.setFinger}
      onHide={hideTools}
    />
  );

  return (
    <>
      <Stack.Screen options={{ title: note.title }} />
      <HeaderActions
        left={[{ kind: 'icon', key: 'close', label: '關閉', icon: icons.close, onPress: () => void editor.close() }]}
        right={[
          ...(readOnly
            ? []
            : [
                { kind: 'icon', key: 'undo', label: '復原', icon: icons.undo, disabled: busy || !state.canUndo, onPress: editor.undo } as const,
                { kind: 'icon', key: 'redo', label: '重做', icon: icons.redo, disabled: busy || !state.canRedo, onPress: editor.redo } as const,
              ]),
          {
            kind: 'menu',
            key: 'share',
            label: '分享',
            icon: icons.share,
            disabled: busy,
            actions: [
              { key: 'pdf', label: '匯出 PDF', icon: icons.exportPdf, onPress: editor.startExport },
              { key: 'code', label: '分享給同學', icon: icons.group, onPress: () => void editor.shareByCode() },
            ],
          },
          { kind: 'menu', key: 'more', label: '更多', icon: icons.more, disabled: busy, actions: menu },
        ]}
      />
      <View style={[styles.screen, { backgroundColor: palette.background }]}>
        {top ? toolbar : null}
        <PencilArea style={styles.pages} onPencilTap={editor.pencilTap}>
          <WebPage<ToEngine, FromEngine> ref={canvas} page={EDITOR_PAGE} onMessage={editor.onMessage} onError={() => setFailed(true)} />
          {editor.ready ? (
            <View pointerEvents="none" style={[styles.counter, toolsHidden && top ? styles.counterAside : null, { backgroundColor: palette.surface }]}>
              <Text
                maxFontSizeMultiplier={1.6}
                accessibilityLabel={`第 ${pageIndex + 1} 頁，共 ${note.pages.length} 頁`}
                style={[styles.counterText, { color: palette.textSecondary }]}>
                {pageIndex + 1} / {note.pages.length}
              </Text>
            </View>
          ) : null}
          {editor.hint && !busy && !failed ? (
            <View pointerEvents="none" style={[styles.hint, toolsHidden ? { bottom: top ? insets.bottom + 16 : insets.bottom + 68 } : null]}>
              <Text
                maxFontSizeMultiplier={1.6}
                accessibilityLiveRegion="polite"
                style={[styles.hintText, { backgroundColor: palette.surface, color: palette.text }]}>
                {editor.hint}
              </Text>
            </View>
          ) : null}
          {toolsHidden && !busy && !failed ? (
            <ShowToolbar
              tool={toolbox.tool}
              style={[styles.show, top ? { top: 10 } : { bottom: insets.bottom + 12 }]}
              onPress={() => setToolsHidden(false)}
            />
          ) : null}
          {figuresOpen && toolbox.tool === 'shape' && !readOnly && !busy && !failed ? <FigureBox tone={note.tone} top={top} /> : null}
          {busy || failed ? (
            <View style={styles.cover}>
              <View style={[styles.status, { backgroundColor: palette.surface }]}>
                {failed ? null : <ActivityIndicator color={palette.tint} />}
                <Text accessibilityLiveRegion="polite" style={[styles.statusText, { color: palette.text }]}>
                  {failed
                    ? '無法開啟筆記，請關閉後再試一次。'
                    : exporting
                      ? `正在匯出 PDF ${exporting.done} / ${exporting.total}`
                      : '正在開啟筆記…'}
                </Text>
              </View>
            </View>
          ) : null}
        </PencilArea>
        {top ? null : toolbar}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pages: { flex: 1 },
  counter: { position: 'absolute', top: 10, right: 10, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, opacity: 0.92 },
  /** Beside 顯示工具列, which takes the corner. */
  counterAside: { top: 18, right: 116 },
  show: { position: 'absolute', right: 12 },
  counterText: { fontSize: 13, fontVariant: ['tabular-nums'] },
  hint: { position: 'absolute', bottom: 16, left: 16, right: 16, alignItems: 'center' },
  hintText: { fontSize: 15, borderRadius: 16, overflow: 'hidden', paddingHorizontal: 16, paddingVertical: 10, textAlign: 'center' },
  cover: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 16, maxWidth: '86%' },
  readOnly: { minHeight: 44, paddingTop: 12, paddingHorizontal: 16, alignItems: 'center' },
  readOnlyText: { fontSize: 15, textAlign: 'center' },
  statusText: { fontSize: 16, flexShrink: 1, fontVariant: ['tabular-nums'] },
});
