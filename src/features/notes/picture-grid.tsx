// Small pictures to choose from (the papers, a note's covers), drawn by the
// canvas so they look as the thing chosen will. React Native views inside the
// kit's Embedded.
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { create } from 'zustand';

import { usePalette } from '@/theme/palette';
import { Embedded } from '@/ui';

import { CoverCanvas, type CoverJob } from './cover-canvas';
import { PICTURE_GRID, pictureGrid } from './picture-grid-size';

/** Data URIs by job key; kept while the app runs, as drawing them takes a moment. */
const usePictures = create<{ pictures: Record<string, string> }>(() => ({ pictures: {} }));

/** One picture, once a Pictures has drawn it. */
export const usePicture = (key: string): string | undefined => usePictures((state) => state.pictures[key]);

/** Draws the jobs not drawn yet. Goes after the screen's list, beside its PictureGrid. */
export function Pictures({ jobs }: { jobs: readonly CoverJob[] }) {
  const pictures = usePictures((state) => state.pictures);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const job = jobs.find(({ key }) => !pictures[key] && !failed.includes(key));
  if (!job) return null;
  return (
    <CoverCanvas
      job={job}
      onCover={(key, data) => usePictures.setState((state) => ({ pictures: { ...state.pictures, [key]: `data:image/jpeg;base64,${data}` } }))}
      onFail={(key) => setFailed((keys) => [...keys, key])}
    />
  );
}

export interface PictureOption<T extends string> {
  value: T;
  label: string;
  /** The key of the job that draws it. */
  picture: string;
  /** Shown until it is drawn. */
  fill: string;
  edge: string;
}

export function PictureGrid<T extends string>({ label, options, value, onChange }: {
  /** Spoken name of the whole choice. */
  label: string;
  options: readonly PictureOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const palette = usePalette();
  const window = useWindowDimensions();
  const pictures = usePictures((state) => state.pictures);
  // The card's real width replaces this guess after the first layout.
  const [width, setWidth] = useState(Math.min(window.width, 600) - 32);
  const grid = pictureGrid(width, window.fontScale, options.length);
  return (
    <Embedded height={grid.height}>
      <View
        style={styles.grid}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.width > 0) setWidth((previous) => (Math.abs(previous - layout.width) < 1 ? previous : layout.width));
        }}>
        {options.map((option) => {
          const selected = option.value === value;
          const picture = pictures[option.picture];
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [{ width: grid.tile }, pressed ? styles.pressed : null]}>
              <View style={[styles.frame, { height: grid.picture, borderColor: selected ? palette.tint : 'transparent' }]}>
                <View style={[styles.paper, { backgroundColor: option.fill, borderColor: option.edge }]}>
                  {picture ? <Image source={{ uri: picture }} style={styles.picture} resizeMode="cover" accessible={false} /> : null}
                </View>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                maxFontSizeMultiplier={PICTURE_GRID.maxFontScale}
                style={[styles.label, { color: selected ? palette.tint : palette.text }, selected ? styles.selected : null]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Embedded>
  );
}

const styles = StyleSheet.create({
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', padding: PICTURE_GRID.padding, columnGap: PICTURE_GRID.gap, rowGap: PICTURE_GRID.rowGap },
  frame: { borderWidth: PICTURE_GRID.border, borderRadius: 8, padding: PICTURE_GRID.inset },
  paper: { flex: 1, borderRadius: 3, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  picture: { width: '100%', height: '100%' },
  label: { fontSize: PICTURE_GRID.font, lineHeight: PICTURE_GRID.line, marginTop: PICTURE_GRID.labelGap, textAlign: 'center' },
  selected: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
