// The editor's tools: what the toolbar shows, and what each is for. The hint
// on a tool's first use and 使用教學 say the same.
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

import type { ToolId } from './engine/protocol';

export interface Tool {
  id: ToolId;
  label: string;
  /** Under the icon: two characters fit on the smallest phone. */
  caption: string;
  help: string;
  ios: SFSymbol;
  android: AndroidSymbol;
}

export const TOOLS: readonly Tool[] = [
  { id: 'pen', label: '筆', caption: '筆', help: '直接在紙上寫。畫完停住不放，線條和圖形會自動變工整。', ios: 'pencil.tip', android: 'ink_pen' },
  { id: 'highlighter', label: '螢光筆', caption: '螢光', help: '畫重點，不會蓋住字。畫完停住不放會變直線。', ios: 'highlighter', android: 'ink_highlighter' },
  { id: 'eraser', label: '橡皮擦', caption: '擦除', help: '擦掉寫的字。可以選整筆擦掉，或只擦碰到的地方。', ios: 'eraser', android: 'ink_eraser' },
  { id: 'select', label: '選取', caption: '選取', help: '把東西圈起來，就能移動、縮放、換顏色、複製或刪除。', ios: 'lasso', android: 'lasso_select' },
  { id: 'text', label: '打字', caption: '打字', help: '點紙上的任何地方，用鍵盤打字。', ios: 'textformat', android: 'text_fields' },
  { id: 'tape', label: '遮字膠帶', caption: '膠帶', help: '劃過答案把它蓋住，點一下膠帶就掀開，適合背書。', ios: 'bandage', android: 'healing' },
  { id: 'shape', label: '圖形', caption: '圖形', help: '選一種圖形，在紙上拖曳就能畫出來。點「全部」有各科的圖形，例如函數、電路、實驗器材和時間軸，也可以用名稱搜尋。', ios: 'square.on.circle', android: 'category' },
];

export const PHOTO_HELP = '拍照或從相簿選一張照片放到紙上，拖右下角可以縮放。';
export const FINGER_HELP = '打開時手指可以寫字，用兩指捲動；關掉後手指只會捲動，適合用觸控筆的人。';
