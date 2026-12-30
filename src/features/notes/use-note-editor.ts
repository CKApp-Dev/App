// What an open note does: keeps its pages (session.ts), answers the canvas,
// and carries out the header's and the toolbar's actions.
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useIsFocused } from 'expo-router';
import * as Sharing from 'expo-sharing';
import type { File } from 'expo-file-system';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, Alert, AppState, BackHandler } from 'react-native';

import { useNotesStore, type Toolbox } from '@/store/notes';

import type { ActiveTool, EngineState, EngineTheme, FromEngine, SelectionAction, ToEngine } from './engine/protocol';
import { deletePageFile, exportFile, pageStorage, readImage, savePhoto } from './files';
import { exportFileName, newId, newPage, type Note, type NotePage } from './model';
import { NoteSession } from './session';
import type { WebPageHandle } from './web-page';

const THEMES: Record<'light' | 'dark', EngineTheme> = {
  light: { background: '#E4E7EE', tint: '#03328D' },
  dark: { background: '#0B0C0F', tint: '#8EAEFF' },
};

/** How long closing waits for typed text to be handed over. */
const FLUSH_TIMEOUT_MS = 500;
/** How long a change to what a finger does is explained. */
const HINT_MS = 2500;

export function activeTool(toolbox: Toolbox): ActiveTool {
  switch (toolbox.tool) {
    case 'pen':
      return { id: 'pen', ...toolbox.pen };
    case 'highlighter':
      return { id: 'highlighter', ...toolbox.highlighter };
    case 'eraser':
      return { id: 'eraser', ...toolbox.eraser };
    case 'text':
      return { id: 'text', ...toolbox.text };
    case 'tape':
      return { id: 'tape', ...toolbox.tape };
    case 'select':
      return { id: 'select' };
  }
}

const START: EngineState = { canUndo: false, canRedo: false, page: '', selection: null, hasTape: false };

export function useNoteEditor(note: Note, scheme: 'light' | 'dark', canvas: RefObject<WebPageHandle<ToEngine> | null>, exportOnOpen: boolean) {
  const { id } = note;
  const toolbox = useNotesStore((state) => state.toolbox);
  const setToolbox = useNotesStore((state) => state.setToolbox);
  const [state, setState] = useState(START);
  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState<{ done: number; total: number } | null>(null);
  /** The page to scroll to once the canvas knows of it. */
  const show = useRef<string | undefined>(undefined);
  const pdf = useRef<File | null>(null);
  /** Opened by 匯出 PDF in the library: exports once, when the canvas is up. */
  const exportNext = useRef(exportOnOpen);
  const flushes = useRef(new Map<number, () => void>());
  const [session] = useState(() => {
    let told = false;
    return new NoteSession(pageStorage(id), {
      onSaved: (page, text) => useNotesStore.getState().pageSaved(id, page, text),
      onError: (error) => {
        console.warn('[notes] could not save:', error);
        if (told) return;
        told = true;
        Alert.alert('筆記沒有存好', '手機空間可能不足。先不要關掉這本筆記，清出空間後再寫一筆就會重新儲存。');
      },
    });
  });
  const send = (message: ToEngine) => canvas.current?.send(message);
  const tool = activeTool(toolbox);
  const stylusOnly = toolbox.stylusOnly ?? false;
  const theme = THEMES[scheme];

  // Each part goes to the canvas when it changes; `init` carries them all at first.
  const toolKey = JSON.stringify(tool);
  useEffect(() => {
    if (ready) canvas.current?.send({ type: 'tool', tool: JSON.parse(toolKey) as ActiveTool });
  }, [canvas, ready, toolKey]);
  useEffect(() => {
    if (ready) canvas.current?.send({ type: 'stylusOnly', value: stylusOnly });
  }, [canvas, ready, stylusOnly]);
  useEffect(() => {
    if (ready) canvas.current?.send({ type: 'look', tone: note.tone, theme: THEMES[scheme] });
  }, [canvas, ready, note.tone, scheme]);
  useEffect(() => {
    if (!ready) return;
    canvas.current?.send({ type: 'pages', pages: note.pages, show: show.current });
    show.current = undefined;
  }, [canvas, ready, note.pages]);

  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(null), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);
  /** Whether a finger writes, or scrolls and leaves writing to a stylus. */
  function setFinger(writes: boolean) {
    setToolbox({ stylusOnly: !writes });
    const text = writes ? '手指可以寫字，用兩指捲動' : '只有觸控筆能寫字，手指用來捲動';
    setHint(text);
    // Android reads it out as it appears.
    if (process.env.EXPO_OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
  }

  /** Has the canvas hand over typed text still being edited, then writes everything. */
  async function flush() {
    if (ready) {
      const token = Date.now() + Math.random();
      await new Promise<void>((resolve) => {
        flushes.current.set(token, resolve);
        setTimeout(resolve, FLUSH_TIMEOUT_MS);
        send({ type: 'flush', token });
      });
      flushes.current.delete(token);
    }
    session.flush();
  }

  const closing = useRef(false);
  async function close() {
    if (closing.current) return;
    closing.current = true;
    await flush();
    router.back();
  }

  // Handlers for events outside React, always the latest ones.
  const latest = useRef({ flush, close });
  useEffect(() => {
    latest.current = { flush, close };
  });
  useEffect(() => {
    const app = AppState.addEventListener('change', (next) => {
      if (next === 'active') return;
      // At once, as the app may be suspended before the canvas answers.
      session.flush();
      void latest.current.flush();
    });
    return () => {
      app.remove();
      session.flush();
    };
  }, [session]);
  // Android's back closes the note as 關閉 does; over it, 名稱與資料夾 has its own.
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      void latest.current.close();
      return true;
    });
    return () => back.remove();
  }, [focused]);

  function onMessage(message: FromEngine) {
    switch (message.type) {
      case 'ready':
        setState(START);
        setReady(true);
        send({ type: 'init', pages: note.pages, tone: note.tone, theme, tool, stylusOnly, page: state.page || undefined });
        if (exportNext.current) {
          exportNext.current = false;
          sendExport();
        }
        break;
      case 'needPage':
        send({ type: 'page', id: message.id, items: session.items(message.id) });
        break;
      case 'needAsset':
        void readImage(id, message.id).then((uri) => send({ type: 'asset', id: message.id, uri }));
        break;
      case 'patch':
        session.apply(message.page, message.patch);
        break;
      case 'state':
        setState(message.state);
        break;
      case 'stylus':
        if (toolbox.stylusOnly === null) setFinger(false);
        break;
      case 'addPage':
        addPage(note.pages[note.pages.length - 1]?.id);
        break;
      case 'flushed':
        flushes.current.get(message.token)?.();
        break;
      case 'exportProgress':
        setExporting({ done: message.done, total: message.total });
        break;
      case 'exportChunk':
        void receivePdf(message);
        break;
      case 'exportFailed':
        exportFailed(message.message);
        break;
      case 'error':
        console.warn('[notes] canvas:', message.message);
        break;
      case 'snapped':
        void Haptics.selectionAsync();
        break;
    }
  }

  // ---------------------------------------------------------------- pages

  const pageIndex = Math.max(0, note.pages.findIndex((page) => page.id === state.page));
  const page: NotePage | undefined = note.pages[pageIndex];

  /** Reads the pages now, not at the last render: two taps can come before the next one. */
  function changePages(change: (pages: NotePage[]) => NotePage[]) {
    const store = useNotesStore.getState();
    const current = store.notes.find((item) => item.id === id);
    if (current) store.setPages(id, change([...current.pages]));
  }

  function addPage(after: string | undefined, added = newPage(note.paper)) {
    show.current = added.id;
    changePages((pages) => {
      const at = pages.findIndex((item) => item.id === after);
      pages.splice(at < 0 ? pages.length : at + 1, 0, added);
      return pages;
    });
  }

  function copyPage() {
    if (!page) return;
    const copy = { ...page, id: newId() };
    session.put(copy.id, session.items(page.id).map((item) => ({ ...item, id: newId() })));
    addPage(page.id, copy);
  }

  function movePage(by: -1 | 1) {
    if (!page) return;
    show.current = page.id;
    changePages((pages) => {
      const at = pages.findIndex((item) => item.id === page.id);
      const to = at + by;
      if (at < 0 || to < 0 || to >= pages.length) return pages;
      [pages[at], pages[to]] = [pages[to], pages[at]];
      return pages;
    });
  }

  function deletePage() {
    if (!page || note.pages.length < 2) return;
    Alert.alert('刪除這一頁？', `第 ${pageIndex + 1} 頁和上面寫的內容會刪除，無法復原。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '刪除',
        style: 'destructive',
        onPress: () => {
          session.drop(page.id);
          changePages((pages) => pages.filter((item) => item.id !== page.id));
          deletePageFile(id, page.id);
        },
      },
    ]);
  }

  // --------------------------------------------------------------- photos

  async function addPhoto(from: 'camera' | 'library') {
    try {
      if (from === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('無法使用相機', '請在系統設定允許 CK APP 使用相機。');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 1 };
      const picked = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      const photo = picked.assets?.[0];
      if (!photo) return;
      const saved = await savePhoto(id, photo.uri, photo.width, photo.height);
      // The photo comes in selected, ready to be moved and sized.
      setToolbox({ tool: 'select' });
      canvas.current?.send({ type: 'tool', tool: { id: 'select' } });
      send({ type: 'image', ...saved });
    } catch (error) {
      console.warn('[notes] photo:', error);
      Alert.alert('無法加入照片', '請再試一次。');
    }
  }

  function choosePhoto() {
    Alert.alert('加入照片', undefined, [
      { text: '拍照', onPress: () => void addPhoto('camera') },
      { text: '從相簿選', onPress: () => void addPhoto('library') },
      { text: '取消', style: 'cancel' },
    ]);
  }

  // --------------------------------------------------------------- export

  function exportFailed(reason: unknown) {
    console.warn('[notes] export:', reason);
    setExporting(null);
    Alert.alert('無法匯出 PDF', '手機空間可能不足，請再試一次。');
  }

  function startExport() {
    if (ready && !exporting) sendExport();
  }

  function sendExport() {
    setExporting({ done: 0, total: note.pages.length });
    send({ type: 'export', title: note.title });
  }

  /** The code shares what is saved, so what is being written is saved first. */
  async function shareByCode() {
    await flush();
    router.push({ pathname: '/note-share', params: { id } });
  }

  /** The cover may show the first page, so what is being written is saved first. */
  async function openCover() {
    await flush();
    router.push({ pathname: '/note-cover', params: { id } });
  }

  async function receivePdf(chunk: Extract<FromEngine, { type: 'exportChunk' }>) {
    try {
      if (chunk.first) pdf.current = exportFile(exportFileName(note.title));
      const file = pdf.current;
      if (!file) return;
      file.write(chunk.data, { encoding: 'base64', append: !chunk.first });
      if (!chunk.last) return;
      pdf.current = null;
      setExporting(null);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: note.title });
    } catch (error) {
      pdf.current = null;
      exportFailed(error);
    }
  }

  return {
    onMessage,
    ready,
    state,
    toolbox,
    setToolbox,
    setFinger,
    hint,
    exporting,
    page,
    pageIndex,
    close,
    undo: () => send({ type: 'undo' }),
    redo: () => send({ type: 'redo' }),
    showTapes: (open: boolean) => send({ type: 'tapes', open }),
    act: (action: SelectionAction) => send({ type: 'selection', action }),
    addPage: () => addPage(page?.id),
    copyPage,
    movePage,
    deletePage,
    choosePhoto,
    startExport,
    shareByCode,
    openCover,
  };
}
