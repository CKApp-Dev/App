// The tools of an open note: a row of tools, and above it (below it at the top
// of a tablet) the settings of the one in hand, or what can be done with the
// selection. React Native views, as the page under them is.
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import { PlatformSymbol } from '@/components/symbol';
import type { Toolbox } from '@/store/notes';
import { usePalette, type Palette } from '@/theme/palette';

import { figureName } from './engine/figures';
import { FIGURES } from './engine/figure-catalog';
import type { EngineState, SelectionAction, ToolId } from './engine/protocol';
import { TONE_COLORS } from './engine/paper';
import { figurePictureJob, figurePictureKey } from './figure-picture';
import type { Tone } from './model';
import { Pictures, usePicture } from './picture-grid';
import {
  ERASER_SIZES,
  HIGHLIGHTER_COLORS,
  HIGHLIGHTER_WIDTHS,
  INK_COLORS,
  PEN_WIDTHS,
  TAPE_COLORS,
  TAPE_WIDTHS,
  TEXT_SIZES,
  type NamedColor,
  type NamedSize,
} from './palette';
import { TOOLS } from './tools';

interface ToolbarProps {
  toolbox: Toolbox;
  selection: EngineState['selection'];
  /** What 'ink' looks like on this note's paper. */
  ink: string;
  /** The colour of its paper. */
  tone: Tone;
  /** Under the header, as on a tablet, instead of at the bottom. */
  top: boolean;
  bottomInset: number;
  onChange: (changes: Partial<Toolbox>) => void;
  onSelection: (action: SelectionAction) => void;
  onPhoto: () => void;
  /** Whether the box of every 圖形 is open. */
  figuresOpen: boolean;
  /** Opens it, or closes it. */
  onFigures: () => void;
  onFinger: (writes: boolean) => void;
  onHide: () => void;
}

export function NoteToolbar({ toolbox, selection, ink, tone, top, bottomInset, figuresOpen, onChange, onSelection, onPhoto, onFigures, onFinger, onHide }: ToolbarProps) {
  const palette = usePalette();
  const finger = !toolbox.stylusOnly;
  const settings = (
    <View style={styles.settingsRow}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        style={styles.settings}
        contentContainerStyle={styles.settingsContent}>
        {selection ? (
          <SelectionActions selection={selection} ink={ink} onSelection={onSelection} palette={palette} />
        ) : (
          <ToolSettings toolbox={toolbox} ink={ink} tone={tone} arrow={top === figuresOpen ? 'up' : 'down'} figuresOpen={figuresOpen} onChange={onChange} onFigures={onFigures} palette={palette} />
        )}
      </ScrollView>
      <Divider palette={palette} />
      <Choice label="收起工具列" ios={top ? 'chevron.up' : 'chevron.down'} android={top ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} palette={palette} onPress={onHide} />
    </View>
  );
  const tools = (
    <View style={styles.tools} accessibilityRole="toolbar">
      {TOOLS.map((tool) => (
        <IconButton
          key={tool.id}
          label={tool.label}
          caption={tool.caption}
          ios={tool.ios}
          android={tool.android}
          selected={toolbox.tool === tool.id}
          palette={palette}
          // 圖形 again, with it in hand, opens the box too.
          onPress={() => (tool.id === 'shape' && toolbox.tool === 'shape' ? onFigures() : onChange({ tool: tool.id }))}
        />
      ))}
      <IconButton label="加入照片" caption="照片" ios="photo.badge.plus" android="add_photo_alternate" palette={palette} onPress={onPhoto} />
      <View style={[styles.toolsDivider, { backgroundColor: palette.separator }]} />
      <FingerSwitch on={finger} palette={palette} onPress={() => onFinger(!finger)} />
    </View>
  );
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: palette.surface, borderColor: palette.separator, paddingBottom: bottomInset },
        top ? styles.top : styles.bottom,
      ]}>
      {top ? tools : settings}
      {top ? settings : tools}
      {toolbox.tool === 'shape' ? <Pictures jobs={toolbox.recentFigures.map((id) => figurePictureJob(id, tone, 'button'))} /> : null}
    </View>
  );
}

/** In the toolbar's place while it is hidden: brings it back, and shows the tool still in hand. */
export function ShowToolbar({ tool, style, onPress }: { tool: ToolId; style: StyleProp<ViewStyle>; onPress: () => void }) {
  const palette = usePalette();
  const { ios, android, label } = TOOLS.find((item) => item.id === tool)!;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="顯示工具列"
      accessibilityValue={{ text: label }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.show,
        { backgroundColor: palette.surface, borderColor: palette.separator },
        style,
        pressed ? styles.pressed : null,
      ]}>
      <PlatformSymbol ios={ios} android={android} size={22} color={palette.tint} />
      <Text maxFontSizeMultiplier={1.3} style={[styles.showText, { color: palette.tint }]}>工具</Text>
    </Pressable>
  );
}

function ToolSettings({ toolbox, ink, tone, arrow, figuresOpen, onChange, onFigures, palette }: {
  toolbox: Toolbox;
  ink: string;
  tone: Tone;
  /** Which way the box of every 圖形 goes next. */
  arrow: 'up' | 'down';
  figuresOpen: boolean;
  onChange: (changes: Partial<Toolbox>) => void;
  onFigures: () => void;
  palette: Palette;
}) {
  switch (toolbox.tool) {
    case 'pen': {
      const { pen } = toolbox;
      const set = (changes: Partial<Toolbox['pen']>) => onChange({ pen: { ...pen, ...changes } });
      // The kind of pen is last, off a phone's edge: it changes least often.
      return (
        <>
          <Sizes sizes={PEN_WIDTHS} value={pen.width} scale={2.2} palette={palette} onPick={(width) => set({ width })} />
          <Divider palette={palette} />
          <Colors colors={INK_COLORS} value={pen.color} ink={ink} palette={palette} onPick={(color) => set({ color })} />
          <Divider palette={palette} />
          <Choice label="鋼筆" ios="scribble.variable" android="stylus_fountain_pen" selected={pen.pen === 'fountain'} palette={palette} onPress={() => set({ pen: 'fountain' })} />
          <Choice label="原子筆" ios="scribble" android="stylus_pen" selected={pen.pen === 'ball'} palette={palette} onPress={() => set({ pen: 'ball' })} />
        </>
      );
    }
    case 'highlighter': {
      const { highlighter } = toolbox;
      const set = (changes: Partial<Toolbox['highlighter']>) => onChange({ highlighter: { ...highlighter, ...changes } });
      return (
        <>
          <Sizes sizes={HIGHLIGHTER_WIDTHS} value={highlighter.width} scale={0.6} palette={palette} onPick={(width) => set({ width })} />
          <Divider palette={palette} />
          <Colors colors={HIGHLIGHTER_COLORS} value={highlighter.color} ink={ink} palette={palette} onPick={(color) => set({ color })} />
        </>
      );
    }
    case 'eraser': {
      const { eraser } = toolbox;
      const set = (changes: Partial<Toolbox['eraser']>) => onChange({ eraser: { ...eraser, ...changes } });
      return (
        <>
          <Choice label="整筆擦掉" ios="eraser" android="ink_eraser" selected={eraser.whole} palette={palette} onPress={() => set({ whole: true })} />
          <Choice label="只擦碰到的" ios="eraser.line.dashed" android="line_style" selected={!eraser.whole} palette={palette} onPress={() => set({ whole: false })} />
          <Divider palette={palette} />
          <Sizes sizes={ERASER_SIZES} value={eraser.radius} scale={0.9} palette={palette} onPick={(radius) => set({ radius })} />
        </>
      );
    }
    case 'text': {
      const { text } = toolbox;
      const set = (changes: Partial<Toolbox['text']>) => onChange({ text: { ...text, ...changes } });
      return (
        <>
          {TEXT_SIZES.map((size, i) => (
            <Choice
              key={size.value}
              label={`文字大小 ${size.label}`}
              ios="textformat"
              android="match_case"
              size={15 + 5 * i}
              selected={text.size === size.value}
              palette={palette}
              onPress={() => set({ size: size.value })}
            />
          ))}
          <Divider palette={palette} />
          <Colors colors={INK_COLORS} value={text.color} ink={ink} palette={palette} onPick={(color) => set({ color })} />
        </>
      );
    }
    case 'tape': {
      const { tape } = toolbox;
      const set = (changes: Partial<Toolbox['tape']>) => onChange({ tape: { ...tape, ...changes } });
      return (
        <>
          <Sizes sizes={TAPE_WIDTHS} value={tape.width} scale={0.5} palette={palette} onPick={(width) => set({ width })} />
          <Divider palette={palette} />
          <Colors colors={TAPE_COLORS} value={tape.color} ink={ink} palette={palette} onPick={(color) => set({ color })} />
        </>
      );
    }
    case 'shape': {
      const { shape } = toolbox;
      const set = (changes: Partial<Toolbox['shape']>) => onChange({ shape: { ...shape, ...changes } });
      return (
        <>
          <Chip label="全部圖形" text="全部" ios="square.grid.2x2" android="grid_view" arrow={arrow} expanded={figuresOpen} palette={palette} onPress={onFigures} />
          {toolbox.recentFigures.map((id) => (
            <Chip key={id} label={figureName(id)} text={FIGURES[id].label} picture={figurePictureKey(id, tone, 'button')} selected={shape.figure === id} palette={palette} onPress={() => set({ figure: id })} />
          ))}
          <Divider palette={palette} />
          <Sizes sizes={PEN_WIDTHS} value={shape.width} scale={2.2} palette={palette} onPick={(width) => set({ width })} />
          <Divider palette={palette} />
          <Colors colors={INK_COLORS} value={shape.color} ink={ink} palette={palette} onPick={(color) => set({ color })} />
        </>
      );
    }
    case 'select':
      // Greyed until something is selected, so the row does not jump.
      return <SelectionActions selection={null} ink={ink} palette={palette} />;
  }
}

function SelectionActions({ selection, ink, onSelection, palette }: {
  selection: EngineState['selection'];
  ink: string;
  onSelection?: (action: SelectionAction) => void;
  palette: Palette;
}) {
  const action = (name: Extract<SelectionAction, string>) => ({ palette, disabled: !selection, onPress: () => onSelection?.(name) });
  return (
    <>
      <Choice label="複製" ios="plus.square.on.square" android="content_copy" {...action('duplicate')} />
      <Choice label="刪除" ios="trash" android="delete" danger {...action('delete')} />
      <Choice label="移到最上層" ios="square.3.layers.3d.top.filled" android="flip_to_front" {...action('front')} />
      <Choice label="移到最下層" ios="square.3.layers.3d.bottom.filled" android="flip_to_back" {...action('back')} />
      {selection?.text ? <Choice label="編輯文字" ios="pencil" android="edit" {...action('edit')} /> : null}
      {selection?.colorable ? (
        <>
          <Divider palette={palette} />
          <Colors colors={INK_COLORS} value={null} ink={ink} palette={palette} onPick={(color) => onSelection?.({ color })} />
        </>
      ) : null}
    </>
  );
}

function IconButton({ label, caption, ios, android, selected, palette, onPress }: {
  label: string;
  caption: string;
  ios: SFSymbol;
  android: AndroidSymbol;
  selected?: boolean;
  palette: Palette;
  onPress: () => void;
}) {
  const color = selected ? palette.onTintContainer : palette.textSecondary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: selected ?? false }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        selected ? { backgroundColor: palette.tintContainer } : null,
        pressed ? styles.pressed : null,
      ]}>
      <PlatformSymbol ios={ios} android={android} size={24} color={color} />
      <Caption text={caption} color={color} />
    </Pressable>
  );
}

/** A tool's name in short. The button is read out by its full label. */
function Caption({ text, color }: { text: string; color: Palette['text'] }) {
  return <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.caption, { color }]}>{text}</Text>;
}

/** Whether a finger writes. Told from the tool in hand by its own sign for off and by having no fill. */
function FingerSwitch({ on, palette, onPress }: { on: boolean; palette: Palette; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="用手指寫字"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, pressed ? styles.pressed : null]}>
      <PlatformSymbol ios={on ? 'hand.draw.fill' : 'hand.raised.slash'} android={on ? 'touch_app' : 'do_not_touch'} size={24} color={on ? palette.tint : palette.textSecondary} />
      <Caption text="手指" color={on ? palette.tint : palette.textSecondary} />
    </Pressable>
  );
}

/** A setting of the tool in hand, or an action on the selection. */
function Choice({ label, ios, android, size = 24, selected, danger, disabled, palette, onPress }: {
  /** Not shown; read out by VoiceOver and TalkBack. */
  label: string;
  ios: SFSymbol;
  android: AndroidSymbol;
  size?: number;
  /** Left out for an action rather than a setting. */
  selected?: boolean;
  danger?: boolean;
  disabled?: boolean;
  palette: Palette;
  onPress: () => void;
}) {
  const color = disabled ? palette.textSecondary : danger ? palette.danger : selected ? palette.onTintContainer : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        { borderColor: selected ? palette.tint : 'transparent' },
        selected ? { backgroundColor: palette.tintContainer } : null,
        disabled ? styles.disabled : null,
        pressed ? styles.pressed : null,
      ]}>
      <PlatformSymbol ios={ios} android={android} size={size} color={color} />
    </Pressable>
  );
}

/** A choice in words, with a symbol or a picture of it. */
function Chip({ label, text, ios, android, picture, arrow, expanded, selected, palette, onPress }: {
  label: string;
  text: string;
  ios?: SFSymbol;
  android?: AndroidSymbol;
  /** The key of a picture of it, in place of a symbol. */
  picture?: string;
  /** It opens a box, in this direction. */
  arrow?: 'up' | 'down';
  expanded?: boolean;
  /** Left out for an action rather than a setting. */
  selected?: boolean;
  palette: Palette;
  onPress: () => void;
}) {
  const color = selected ? palette.onTintContainer : ios ? palette.tint : palette.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, expanded }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        styles.chip,
        { borderColor: selected ? palette.tint : 'transparent' },
        selected ? { backgroundColor: palette.tintContainer } : null,
        pressed ? styles.pressed : null,
      ]}>
      {ios && android ? <PlatformSymbol ios={ios} android={android} size={22} color={color} /> : null}
      {picture ? <ChipPicture name={picture} /> : null}
      <Text maxFontSizeMultiplier={1.3} style={[styles.chipText, { color }]}>{text}</Text>
      {arrow ? <PlatformSymbol ios={`chevron.${arrow}`} android={arrow === 'up' ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={14} color={color} /> : null}
    </Pressable>
  );
}

/** Its room is kept while it is drawn, so the row does not move. */
function ChipPicture({ name }: { name: string }) {
  const picture = usePicture(name);
  return <View style={styles.chipPicture}>{picture ? <Image source={{ uri: picture }} style={StyleSheet.absoluteFill} accessible={false} /> : null}</View>;
}

function Sizes({ sizes, value, scale, palette, onPick }: {
  sizes: readonly NamedSize[];
  value: number;
  /** Screen points per unit for the dot that shows the size. */
  scale: number;
  palette: Palette;
  onPick: (value: number) => void;
}) {
  return sizes.map((size) => {
    const dot = Math.max(3, Math.min(24, size.value * scale));
    const selected = value === size.value;
    return (
      <Pressable
        key={size.value}
        accessibilityRole="button"
        accessibilityLabel={`粗細 ${size.label}`}
        accessibilityState={{ selected }}
        onPress={() => onPick(size.value)}
        style={({ pressed }) => [styles.swatch, { borderColor: selected ? palette.tint : 'transparent' }, pressed ? styles.pressed : null]}>
        <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: palette.text }} />
      </Pressable>
    );
  });
}

function Colors({ colors, value, ink, palette, onPick }: {
  colors: readonly NamedColor[];
  value: string | null;
  ink: string;
  palette: Palette;
  onPick: (value: string) => void;
}) {
  return colors.map((color) => {
    const selected = value === color.value;
    // On dark paper the colour that adapts is white.
    const label = color.value === 'ink' && ink === TONE_COLORS.dark.ink ? '白色' : color.label;
    return (
      <Pressable
        key={color.value}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={() => onPick(color.value)}
        style={({ pressed }) => [styles.swatch, { borderColor: selected ? palette.tint : 'transparent' }, pressed ? styles.pressed : null]}>
        <View style={[styles.color, { backgroundColor: color.value === 'ink' ? ink : color.value, borderColor: palette.separator }]} />
      </Pressable>
    );
  });
}

function Divider({ palette }: { palette: Palette }): ReactNode {
  return <View style={[styles.divider, { backgroundColor: palette.separator }]} />;
}

const styles = StyleSheet.create({
  bar: { alignItems: 'center' },
  top: { borderBottomWidth: StyleSheet.hairlineWidth },
  bottom: { borderTopWidth: StyleSheet.hairlineWidth },
  tools: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', maxWidth: 520, paddingVertical: 4 },
  // Takes no width, and there is no padding: nine tools need all of 360 pt to be 40 wide.
  toolsDivider: { width: 1, height: 24, marginHorizontal: -0.5, alignSelf: 'center' },
  icon: { width: 46, minHeight: 50, paddingVertical: 4, gap: 2, flexShrink: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  caption: { fontSize: 11, lineHeight: 14 },
  settingsRow: { flexDirection: 'row', alignItems: 'center', width: '100%', paddingRight: 8 },
  settings: { flex: 1 },
  show: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth },
  showText: { fontSize: 15, fontWeight: '600' },
  // Centred while it fits, scrolled once it does not.
  settingsContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 4, minHeight: 52, paddingHorizontal: 12, paddingVertical: 4 },
  swatch: { width: 40, height: 44, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  color: { width: 26, height: 26, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth },
  choice: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chip: { width: undefined, minWidth: 44, flexDirection: 'row', gap: 4, paddingHorizontal: 8 },
  chipPicture: { width: 30, height: 30, borderRadius: 5, overflow: 'hidden' },
  chipText: { fontSize: 15 },
  divider: { width: 1, height: 24, marginHorizontal: 6, alignSelf: 'center' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.6 },
});
