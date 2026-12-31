// /note-import (modal): turns a PDF into a note, one page of it per page, to
// write on. The pages are read in a WebView (engine/import.ts), which shows
// each one as it goes.
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { useNotesStore } from '@/store/notes';
import { usePalette } from '@/theme/palette';

import type { FromImporter, ToImporter } from './engine/protocol';
import { deleteNoteFiles, saveJpeg } from './files';
import { importRequest } from './import-request';
import { libraryNotes, newId, PAGE_WIDTH, pdfTitle, uniqueTitle, type NotePage } from './model';
import { WriterGate } from './student-gate';
import { WebPage, type WebPageHandle } from './web-page';

const IMPORT_PAGE = require('@/assets/notes/pdf-import.html') as number;

const MAX_PAGES = 100;
const MAX_BYTES = 60 * 1024 * 1024;
/** Base64 characters per message; a multiple of four, so each piece decodes alone. */
const CHUNK = 1_000_000;

const FAILURES: Record<Extract<FromImporter, { type: 'failed' }>['reason'], string> = {
  password: '這份 PDF 有密碼保護，無法匯入。',
  invalid: '這個檔案不是 PDF，或已經損壞。',
  other: '無法讀取這份 PDF，請再試一次。',
};

export default function ImportScreen() {
  return <WriterGate><Import /></WriterGate>;
}

function Import() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [request] = useState(importRequest);
  const web = useRef<WebPageHandle<ToImporter>>(null);
  const [noteId] = useState(newId);
  const pages = useRef<NotePage[]>([]);
  const finished = useRef(false);
  const [progress, setProgress] = useState<{ done: number; total: number; all: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  // Closed or failed before the end: nothing of it stays.
  useEffect(() => () => {
    if (!finished.current) deleteNoteFiles(noteId);
  }, [noteId]);

  async function start() {
    if (!request) {
      setFailure(FAILURES.other);
      return;
    }
    try {
      const { file } = request;
      if (file.size > MAX_BYTES) {
        setFailure('這份 PDF 超過 60 MB，請先分成幾個檔案。');
        return;
      }
      const data = await file.base64();
      for (let i = 0; i < data.length; i += CHUNK) web.current?.send({ type: 'chunk', data: data.slice(i, i + CHUNK) });
      web.current?.send({ type: 'open', maxPages: MAX_PAGES });
    } catch (error) {
      console.warn('[notes] import:', error);
      setFailure(FAILURES.other);
    }
  }

  function finish() {
    finished.current = true;
    const { notes, addNote, lastPaper } = useNotesStore.getState();
    // Added pages are plain paper; dark paper would not match the PDF's.
    addNote(
      { title: uniqueTitle(pdfTitle(request?.file.name ?? ''), libraryNotes(notes)), subject: request?.subject ?? '', paper: lastPaper.paper, tone: 'white' },
      pages.current,
      noteId,
    );
    router.back();
    router.push({ pathname: '/note', params: { id: noteId } });
  }

  function onMessage(message: FromImporter) {
    switch (message.type) {
      case 'ready':
        pages.current = [];
        void start();
        break;
      case 'opened':
        setProgress({ done: 0, total: Math.min(message.pages, MAX_PAGES), all: message.pages });
        break;
      case 'page':
        try {
          const background = saveJpeg(noteId, message.data);
          pages.current.push({ id: newId(), paper: 'blank', w: PAGE_WIDTH, h: Math.round(PAGE_WIDTH / message.ratio), background });
          setProgress((current) => current && { ...current, done: message.index + 1 });
          web.current?.send({ type: 'next' });
        } catch (error) {
          console.warn('[notes] import:', error);
          setFailure('手機空間不足，無法匯入。');
        }
        break;
      case 'done':
        finish();
        break;
      case 'failed':
        console.warn('[notes] import:', message.message);
        setFailure(FAILURES[message.reason]);
        break;
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: '匯入 PDF' }} />
      <HeaderActions left={[{ kind: 'icon', key: 'cancel', label: '取消', icon: icons.close, onPress: () => router.back() }]} />
      <View style={[styles.screen, { backgroundColor: palette.background, paddingBottom: insets.bottom + 24 }]}>
        {failure ? null : (
          <View style={styles.preview} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <WebPage<ToImporter, FromImporter> ref={web} page={IMPORT_PAGE} onMessage={onMessage} onError={() => setFailure(FAILURES.other)} />
          </View>
        )}
        <Text accessibilityLiveRegion="polite" style={[styles.title, { color: palette.text }]}>
          {failure ?? (progress ? `正在匯入 ${progress.done} / ${progress.total} 頁` : '正在讀取 PDF…')}
        </Text>
        {!failure && progress && progress.all > progress.total ? (
          <Text style={[styles.detail, { color: palette.textSecondary }]}>
            這份 PDF 有 {progress.all} 頁，只會匯入前 {progress.total} 頁。
          </Text>
        ) : null}
        {failure ? (
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.button}>
            <Text style={[styles.buttonText, { color: palette.tint }]}>返回</Text>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 12 },
  preview: { flex: 1, width: '100%' },
  title: { fontSize: 17, fontWeight: '600', textAlign: 'center', fontVariant: ['tabular-nums'] },
  detail: { fontSize: 15, textAlign: 'center' },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 17 },
});
