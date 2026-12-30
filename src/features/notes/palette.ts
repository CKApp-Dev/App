// The colours and sizes 筆記's tools offer. Each has a name for VoiceOver and
// TalkBack, and every ink colour is at least 3:1 on all three papers.
import type { EngineTheme } from './engine/protocol';
import type { InkColor } from './model';

/** What surrounds the pages on the canvas. */
export const ENGINE_THEMES: Record<'light' | 'dark', EngineTheme> = {
  light: { background: '#E4E7EE', tint: '#03328D' },
  dark: { background: '#0B0C0F', tint: '#8EAEFF' },
};

export interface NamedColor {
  label: string;
  value: InkColor;
}
export interface NamedSize {
  label: string;
  value: number;
}

export const INK_COLORS: readonly NamedColor[] = [
  { label: '黑色', value: 'ink' },
  { label: '藍色', value: '#2F6FDE' },
  { label: '紅色', value: '#DB3B3B' },
  { label: '綠色', value: '#2E8B45' },
  { label: '橘色', value: '#CC6A00' },
  { label: '紫色', value: '#9355D6' },
  { label: '粉紅色', value: '#D6428C' },
  { label: '灰色', value: '#7A8191' },
];

export const HIGHLIGHTER_COLORS: readonly NamedColor[] = [
  { label: '黃色', value: '#FFE45C' },
  { label: '綠色', value: '#A6EFA8' },
  { label: '藍色', value: '#A5DBFF' },
  { label: '粉紅色', value: '#FFB5D6' },
  { label: '橘色', value: '#FFCB94' },
  { label: '紫色', value: '#D9C2FF' },
];

export const TAPE_COLORS: readonly NamedColor[] = [
  { label: '橘色', value: '#F2A65A' },
  { label: '藍色', value: '#6FA8DC' },
  { label: '綠色', value: '#7DB98A' },
  { label: '粉紅色', value: '#E58FB1' },
];

export const PEN_WIDTHS: readonly NamedSize[] = [
  { label: '細', value: 2 },
  { label: '中', value: 3 },
  { label: '粗', value: 5 },
  { label: '特粗', value: 9 },
];
export const HIGHLIGHTER_WIDTHS: readonly NamedSize[] = [
  { label: '細', value: 14 },
  { label: '中', value: 22 },
  { label: '粗', value: 34 },
];
export const ERASER_SIZES: readonly NamedSize[] = [
  { label: '小', value: 6 },
  { label: '中', value: 12 },
  { label: '大', value: 24 },
];
export const TEXT_SIZES: readonly NamedSize[] = [
  { label: '小', value: 20 },
  { label: '中', value: 26 },
  { label: '大', value: 36 },
  { label: '標題', value: 52 },
];
export const TAPE_WIDTHS: readonly NamedSize[] = [
  { label: '細', value: 22 },
  { label: '中', value: 30 },
  { label: '粗', value: 46 },
];

/** A cover's name is white paper's ink, and its folder is in the cover's colour: each at least 4.5:1 on white. */
export const COVER_COLORS: readonly NamedColor[] = [
  { label: '建中藍', value: '#03328D' },
  { label: '天藍', value: '#1F6FB5' },
  { label: '墨綠', value: '#1E6B52' },
  { label: '紅色', value: '#B3261E' },
  { label: '磚橘', value: '#A8501A' },
  { label: '紫色', value: '#6B3FA0' },
  { label: '莓紅', value: '#A62B62' },
  { label: '深灰', value: '#3F4654' },
];
