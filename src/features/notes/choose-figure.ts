import { create } from 'zustand';

import { useNotesStore } from '@/store/notes';

import type { FigureId } from './engine/figure-catalog';
import { withRecent } from './engine/figures';

/** Whether the box of every 圖形 is open over the page. Here, as the large preview closes it too. */
export const useFigureBox = create<{ open: boolean }>(() => ({ open: false }));

export const closeFigureBox = () => useFigureBox.setState({ open: false });
export const toggleFigureBox = () => useFigureBox.setState(({ open }) => ({ open: !open }));

/** Puts a 圖形 in the 圖形 tool and among its buttons in the toolbar, ready to draw. */
export function chooseFigure(figure: FigureId) {
  const { toolbox, setToolbox } = useNotesStore.getState();
  setToolbox({ shape: { ...toolbox.shape, figure }, recentFigures: withRecent(toolbox.recentFigures, figure) });
  closeFigureBox();
}
