// /note-public?id (full screen): someone's public note, to read. It is shown on
// the editor's canvas without its tools: a finger scrolls and zooms, and a tap
// lifts a tape. 存到我的筆記 makes a copy to write on.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { usePalette } from '@/theme/palette';

import type { EngineState, FromEngine, ToEngine } from './engine/protocol';
import { ENGINE_THEMES } from './palette';
import { openLicense, publicActions } from './public-actions';
import { usePublicNote, type OpenPublicNote } from './public-notes';
import { saveCopy, shareProblem } from './share';
import { WebPage, type WebPageHandle } from './web-page';

const EDITOR_PAGE = require('@/assets/notes/editor.html') as number;

export default function PublicNoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const palette = usePalette();
  const [progress, setProgress] = useState(0);
  const note = usePublicNote(id, (done, total) => setProgress(done / total));
  const [failed, setFailed] = useState(false);

  function save(open: OpenPublicNote) {
    try {
      const copy = saveCopy(open.shared, { author: open.info.ownerName, license: open.info.license });
      router.back();
      router.push({ pathname: '/note', params: { id: copy } });
    } catch (error) {
      Alert.alert('無法存到我的筆記', shareProblem(error));
    }
  }

  const open = note.data;
  const problem = failed ? '無法顯示這本筆記，請關閉後再試一次。' : note.isError ? shareProblem(note.error) : null;
  return (
    <>
      <Stack.Screen options={{ title: open?.info.title ?? '筆記' }} />
      <HeaderActions
        left={[{ kind: 'icon', key: 'close', label: '關閉', icon: icons.close, onPress: () => router.back() }]}
        right={open ? [
          ...(open.info.mine ? [] : [{ kind: 'icon' as const, key: 'save', label: '存到我的筆記', icon: icons.save, onPress: () => save(open) }]),
          { kind: 'menu', key: 'more', label: '更多', icon: icons.more, actions: publicActions(open.info, () => router.back()) },
        ] : []}
      />
      <View style={[styles.screen, { backgroundColor: palette.background }]}>
        {open && !failed ? <Reader note={open} onFail={() => setFailed(true)} /> : (
          <View style={styles.status}>
            {problem ? null : <ActivityIndicator color={palette.tint} />}
            <Text accessibilityLiveRegion="polite" style={[styles.statusText, { color: palette.text }]}>
              {problem ?? `正在開啟筆記… ${Math.round(progress * 100)}%`}
            </Text>
          </View>
        )}
      </View>
    </>
  );
}

function Reader({ note, onFail }: { note: OpenPublicNote; onFail: () => void }) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const canvas = useRef<WebPageHandle<ToEngine>>(null);
  const [state, setState] = useState<EngineState | null>(null);
  const { info, shared, pages, items } = note;
  const send = (message: ToEngine) => canvas.current?.send(message);
  const at = Math.max(0, pages.findIndex((page) => page.id === state?.page));

  function onMessage(message: FromEngine) {
    switch (message.type) {
      case 'ready':
        send({
          type: 'init', pages, tone: shared.tone, theme: ENGINE_THEMES[palette.scheme], tool: { id: 'select' }, stylusOnly: true, readOnly: true, page: state?.page,
        });
        break;
      case 'needPage':
        send({ type: 'page', id: message.id, items: items.get(message.id) ?? [] });
        break;
      case 'needAsset': {
        const data = shared.assets[message.id];
        send({ type: 'asset', id: message.id, uri: data ? `data:image/jpeg;base64,${data}` : null });
        break;
      }
      case 'state':
        setState(message.state);
        break;
      case 'error':
        console.warn('[notes] reader:', message.message);
        break;
    }
  }

  return (
    <>
      <View style={styles.screen}>
        <WebPage<ToEngine, FromEngine> ref={canvas} page={EDITOR_PAGE} onMessage={onMessage} onError={onFail} />
        <View pointerEvents="none" style={[styles.counter, { backgroundColor: palette.surface }]}>
          <Text
            maxFontSizeMultiplier={1.6}
            accessibilityLabel={`第 ${at + 1} 頁，共 ${pages.length} 頁`}
            style={[styles.counterText, { color: palette.textSecondary }]}>
            {at + 1} / {pages.length}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`作者 ${info.ownerName}，以 ${info.license} 授權`}
        accessibilityHint="打開授權條款"
        onPress={openLicense}
        style={[styles.credit, { backgroundColor: palette.surface, paddingBottom: insets.bottom + 10 }]}>
        <Text style={[styles.creditText, { color: palette.textSecondary }]}>
          作者：{info.ownerName} · <Text style={{ color: palette.tint }}>{info.license}</Text>
        </Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  statusText: { fontSize: 16, textAlign: 'center', fontVariant: ['tabular-nums'] },
  counter: { position: 'absolute', top: 10, right: 10, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, opacity: 0.92 },
  counterText: { fontSize: 13, fontVariant: ['tabular-nums'] },
  credit: { minHeight: 44, paddingTop: 12, paddingHorizontal: 16, alignItems: 'center' },
  creditText: { fontSize: 14, textAlign: 'center' },
});
