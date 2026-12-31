// The papers as small pictures to choose from, in the note's colour.
import type { CoverJob } from './cover-canvas';
import { TONE_COLORS } from './engine/paper';
import { PAPERS, paperSize, type PaperId, type Tone } from './model';
import { PictureGrid, Pictures } from './picture-grid';

/** Papers with the same pattern all over are shown close up; the others whole. */
const CLOSE_UP: readonly PaperId[] = ['lined', 'grid', 'dots'];

const pictureKey = (paper: PaperId, tone: Tone) => `paper ${paper} ${tone}`;

function paperJob(paper: PaperId, tone: Tone): CoverJob {
  const close = CLOSE_UP.includes(paper);
  const zoom = close ? 0.35 : 1;
  const { w, h } = paperSize(paper);
  return {
    key: pictureKey(paper, tone),
    page: { id: `paper-${paper}`, paper, w: w * zoom, h: h * zoom },
    tone,
    print: close ? 1.3 : 2.4,
    items: () => [],
    image: () => Promise.resolve(null),
  };
}

/** Draws the pictures; goes after the screen's list. */
export function PaperPictures({ tone }: { tone: Tone }) {
  return <Pictures jobs={PAPERS.map(({ id }) => paperJob(id, tone))} />;
}

export function PaperPicker({ value, tone, onChange }: { value: PaperId; tone: Tone; onChange: (paper: PaperId) => void }) {
  const { paper: fill, border: edge } = TONE_COLORS[tone];
  return (
    <PictureGrid
      label="紙張樣式"
      options={PAPERS.map(({ id, label }) => ({ value: id, label, picture: pictureKey(id, tone), fill, edge }))}
      value={value}
      onChange={onChange}
    />
  );
}
