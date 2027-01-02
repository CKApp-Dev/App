// Pictures of a 圖形 by name, drawn by the canvas as it will be on the page.
import type { CoverJob } from './cover-canvas';
import type { FigureId } from './engine/figure-catalog';
import { fittedFigure, inkedLine } from './engine/figures';
import type { Tone } from './model';

/** In page units, as the canvas draws it. */
const PICTURE = 240;

/** For a tile of the box, a button of the toolbar (bolder, as it is tiny) or a whole screen (finer and sharp). */
export type FigurePicture = 'tile' | 'button' | 'large';
const LOOK = {
  tile: { width: 3.6, margin: 20, scale: 1.6 },
  button: { width: 6, margin: 20, scale: 1 },
  large: { width: 2.2, margin: 18, scale: 4 },
} as const satisfies Record<FigurePicture, unknown>;

export const figurePictureKey = (figure: FigureId, tone: Tone, look: FigurePicture) => `figure ${look} ${figure} ${tone}`;

export function figurePictureJob(figure: FigureId, tone: Tone, look: FigurePicture): CoverJob {
  const { width, margin, scale } = LOOK[look];
  return {
    key: figurePictureKey(figure, tone, look),
    page: { id: `figure-${figure}`, paper: 'blank', w: PICTURE, h: PICTURE },
    tone,
    scale,
    items: () => fittedFigure(figure, PICTURE, margin).map((outline, i) => ({ id: String(i), type: 'shape', tool: 'ball', color: 'ink', ...inkedLine(outline, width) })),
    image: () => Promise.resolve(null),
  };
}
