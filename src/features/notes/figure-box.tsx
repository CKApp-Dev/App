// Every 圖形 in a large box that drops from the toolbar over the page: three
// pictures to a line with their names, one school subject at a time, or found
// by name. A tap takes one to draw with; holding one shows it large
// (/note-figure). React Native views, as the toolbar and the page are.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { BackHandler, FlatList, Image, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type ViewToken } from 'react-native';

import { PlatformSymbol } from '@/components/symbol';
import { useNotesStore } from '@/store/notes';
import { usePalette, type Palette } from '@/theme/palette';

import { chooseFigure, closeFigureBox } from './choose-figure';
import { FIGURE_SUBJECTS, type FigureGroup, type FigureId } from './engine/figure-catalog';
import { figureName, shownFigures, subjectOf } from './engine/figures';
import { TONE_COLORS } from './engine/paper';
import { figurePictureJob, figurePictureKey } from './figure-picture';
import type { Tone } from './model';
import { Pictures, usePicture } from './picture-grid';

/** To a line, or fewer with very large text. */
const COLUMNS = 3;
const LARGE_TEXT = 1.6;
const MAX_TEXT = 1.8;
/**
 * A long name shrinks a little on iOS. Android would shrink any name to 4 pt when
 * its box is rounded a pixel short, so there a long one takes a second line.
 */
const SHRINKS = Platform.OS === 'ios';

/** A line of the list: a group's title, or the next of its figures. */
type Line = { key: string; title: string; figures?: undefined } | { key: string; figures: readonly FigureId[] };

function linesOf(groups: readonly FigureGroup[], columns: number): Line[] {
  return groups.flatMap(({ title, figures }) => [
    { key: title, title },
    ...Array.from({ length: Math.ceil(figures.length / columns) }, (_, i) => {
      const line = figures.slice(i * columns, (i + 1) * columns);
      return { key: line[0], figures: line };
    }),
  ]);
}

export function FigureBox({ tone, top }: {
  /** The colour of the note's paper. */
  tone: Tone;
  /** The toolbar is above, as on a tablet, instead of below. */
  top: boolean;
}) {
  const palette = usePalette();
  const { fontScale } = useWindowDimensions();
  const current = useNotesStore((state) => state.toolbox.shape.figure);
  const [subject, setSubject] = useState(() => subjectOf(current));
  const [query, setQuery] = useState('');
  const [seen, setSeen] = useState<readonly FigureId[]>([]);
  const keyboard = useKeyboardHeight();
  const subjects = useRef<ScrollView>(null);

  const columns = fontScale > LARGE_TEXT ? COLUMNS - 1 : COLUMNS;
  const searching = query.trim() !== '';
  const groups = shownFigures(subject, query);
  const lines = linesOf(groups, columns);
  const listed = groups.flatMap(({ figures }) => figures);
  // What is on screen is drawn first: a subject has over a hundred.
  const drawn = [...seen.filter((id) => listed.includes(id)), ...listed];

  // FlatList takes only one for its whole life.
  const onSeen = useCallback(({ viewableItems }: { viewableItems: ViewToken<Line>[] }) => setSeen(viewableItems.flatMap(({ item }) => item.figures ?? [])), []);

  // Android's back closes the box, unless the large picture is over it.
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        closeFigureBox();
        return true;
      });
      return () => back.remove();
    }, []),
  );

  return (
    <View style={[styles.over, { justifyContent: top ? 'flex-start' : 'flex-end' }]} onAccessibilityEscape={closeFigureBox}>
      <Pressable style={[StyleSheet.absoluteFill, styles.shade]} accessible={false} onPress={closeFigureBox} />
      <View accessibilityViewIsModal style={[styles.box, { backgroundColor: palette.surface, borderColor: palette.separator }]}>
        <View style={styles.head}>
          <View style={[styles.search, { backgroundColor: palette.background }]}>
            <PlatformSymbol ios="magnifyingglass" android="search" size={18} color={palette.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="搜尋圖形，例如 干涉"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="搜尋圖形"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              maxFontSizeMultiplier={MAX_TEXT}
              style={[styles.input, { color: palette.text }]}
            />
            {query ? <RoundButton label="清除搜尋" ios="xmark.circle.fill" android="cancel" color={palette.textSecondary} onPress={() => setQuery('')} /> : null}
          </View>
          <RoundButton label="關閉圖形" ios="xmark" android="close" color={palette.tint} onPress={closeFigureBox} />
        </View>
        {searching ? null : (
          <ScrollView
            ref={subjects}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.subjects}
            contentContainerStyle={styles.subjectsContent}>
            {FIGURE_SUBJECTS.map(({ id, label }) => {
              const selected = id === subject;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  // As the row opens, the chosen one may be off its edge.
                  onLayout={selected ? ({ nativeEvent: { layout } }) => subjects.current?.scrollTo({ x: Math.max(0, layout.x - 60), animated: false }) : undefined}
                  onPress={() => setSubject(id)}
                  style={({ pressed }) => [styles.subject, { backgroundColor: selected ? palette.tintContainer : palette.background }, pressed ? styles.pressed : null]}>
                  <Text maxFontSizeMultiplier={MAX_TEXT} style={[styles.subjectText, { color: selected ? palette.onTintContainer : palette.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        <FlatList
          // Another subject or search starts again from the top.
          key={`${columns} ${searching ? query : subject}`}
          data={lines}
          keyExtractor={({ key }) => key}
          onViewableItemsChanged={onSeen}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.list, { paddingBottom: 16 + keyboard }]}
          ListEmptyComponent={<Text style={[styles.none, { color: palette.textSecondary }]}>沒有這個圖形，換個名稱找找看。</Text>}
          renderItem={({ item }) =>
            item.figures ? (
              <View style={styles.line}>
                {item.figures.map((id) => <Tile key={id} figure={id} tone={tone} selected={id === current} palette={palette} />)}
                {/* Keeps the last line's pictures as wide as the others. */}
                {Array.from({ length: columns - item.figures.length }, (_, i) => <View key={i} style={styles.tile} />)}
              </View>
            ) : (
              <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_TEXT} style={[styles.title, { color: palette.textSecondary }]}>{item.title}</Text>
            )
          }
        />
      </View>
      <Pictures jobs={drawn.map((id) => figurePictureJob(id, tone, 'tile'))} />
    </View>
  );
}

function Tile({ figure, tone, selected, palette }: { figure: FigureId; tone: Tone; selected: boolean; palette: Palette }) {
  const picture = usePicture(figurePictureKey(figure, tone, 'tile'));
  const name = figureName(figure);
  const preview = () => {
    Keyboard.dismiss();
    router.push({ pathname: '/note-figure', params: { id: figure, tone } });
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      accessibilityActions={[{ name: 'preview', label: '放大看' }]}
      onAccessibilityAction={preview}
      onPress={() => chooseFigure(figure)}
      onLongPress={preview}
      style={({ pressed }) => [styles.tile, pressed ? styles.pressed : null]}>
      <View style={[styles.paper, { backgroundColor: TONE_COLORS[tone].paper, borderColor: selected ? palette.tint : palette.separator }]}>
        {picture ? <Image source={{ uri: picture }} style={styles.picture} accessible={false} /> : null}
      </View>
      <Text
        numberOfLines={SHRINKS ? 1 : 2}
        adjustsFontSizeToFit={SHRINKS}
        minimumFontScale={0.75}
        maxFontSizeMultiplier={MAX_TEXT}
        style={[styles.name, { color: selected ? palette.tint : palette.text }, selected ? styles.selected : null]}>
        {name}
      </Text>
    </Pressable>
  );
}

function RoundButton({ label, ios, android, color, onPress }: Pick<ComponentProps<typeof PlatformSymbol>, 'ios' | 'android' | 'color'> & { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.round, pressed ? styles.pressed : null]}>
      <PlatformSymbol ios={ios} android={android} size={20} color={color} />
    </Pressable>
  );
}

/** Room left under the list, so its end can be scrolled clear of the keyboard. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const listeners = [
      Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => setHeight(endCoordinates.height)),
      Keyboard.addListener('keyboardDidHide', () => setHeight(0)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return height;
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', padding: 8 },
  shade: { backgroundColor: 'rgba(0,0,0,0.3)' },
  box: { flex: 1, width: '100%', maxWidth: 640, maxHeight: 960, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 4, paddingTop: 8 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 12, paddingLeft: 12 },
  input: { flex: 1, fontSize: 16, minHeight: 44, paddingVertical: 0 },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  subjects: { flexGrow: 0, flexShrink: 0 },
  subjectsContent: { gap: 8, paddingHorizontal: 12, paddingTop: 8 },
  subject: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
  subjectText: { fontSize: 15 },
  list: { paddingHorizontal: 12 },
  title: { fontSize: 15, fontWeight: '600', paddingTop: 16, paddingBottom: 8 },
  line: { flexDirection: 'row', gap: 10, paddingBottom: 12 },
  tile: { flex: 1 },
  paper: { aspectRatio: 1, borderRadius: 12, borderWidth: 2, overflow: 'hidden' },
  // A little over the edge, which cuts off the line the canvas draws around a page.
  picture: { position: 'absolute', top: -4, left: -4, right: -4, bottom: -4 },
  name: { fontSize: 15, lineHeight: 20, marginTop: 4, textAlign: 'center' },
  selected: { fontWeight: '600' },
  none: { fontSize: 15, textAlign: 'center', paddingVertical: 40 },
  pressed: { opacity: 0.6 },
});
