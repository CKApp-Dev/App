import { Keyboard } from 'react-native';
import { create } from 'zustand';

import { useNotesStore } from '@/store/notes';

import type { FigureId } from './engine/figure-catalog';
import { withRecent } from './engine/figures';

/** Whether the box of every 圖形 is open over the page. Here, as the large preview closes it too. */
export const useFigureBox = create<{ open: boolean }>(() => ({ open: false }));

export function closeFigureBox() {
  // First: Android leaves the keyboard over the page when the search field goes away.
  if (useFigureBox.getState().open) Keyboard.dismiss();
  useFigureBox.setState({ open: false });
}
export const toggleFigureBox = () => (useFigureBox.getState().open ? closeFigureBox() : useFigureBox.setState({ open: true }));

/** Puts a 圖形 in the 圖形 tool and among its buttons in the toolbar, ready to draw. */
export function chooseFigure(figure: FigureId) {
  const { toolbox, setToolbox } = useNotesStore.getState();
  setToolbox({ shape: { ...toolbox.shape, figure }, recentFigures: withRecent(toolbox.recentFigures, figure) });
  closeFigureBox();
}
