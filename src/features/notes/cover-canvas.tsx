// Draws pages small, out of sight, with the canvas that draws them in the
// editor, so a preview looks as the page does. One at a time: the parent gives
// the next `job` once it has the last one's picture.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CoverFront, FromEngine, ToEngine } from './engine/protocol';
import type { NoteItem, NotePage, Tone } from './model';
import { WebPage, type WebPageHandle } from './web-page';

const EDITOR_PAGE = require('@/assets/notes/editor.html') as number;
const TIMEOUT_MS = 15_000;

export interface CoverJob {
  /** Names the picture; a new key starts a new one. */
  key: string;
  page: NotePage;
  tone: Tone;
  items: () => NoteItem[];
  /** Over 1, the paper's lines are printed heavier. */
  print?: number;
  /** Drawn instead of the page. */
  front?: CoverFront;
  /** Over 1, a larger picture: times the usual width. */
  scale?: number;
  image: (asset: string) => Promise<string | null>;
}

export function CoverCanvas({ job, onCover, onFail }: {
  job: CoverJob;
  /** A JPEG in base64. */
  onCover: (key: string, data: string) => void;
  onFail: (key: string) => void;
}) {
  const web = useRef<WebPageHandle<ToEngine>>(null);
  /** Counts the canvas's starts: the system may end its process and begin again. */
  const [starts, setStarts] = useState(0);
  const { key } = job;

  const draw = useEffectEvent(() => {
    web.current?.send({ type: 'cover', key, page: job.page, tone: job.tone, items: job.items(), print: job.print, front: job.front, scale: job.scale });
  });
  const fail = useEffectEvent(() => onFail(key));
  useEffect(() => {
    if (starts > 0) draw();
    const timer = setTimeout(fail, TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [starts, key]);

  function onMessage(message: FromEngine) {
    switch (message.type) {
      case 'ready':
        setStarts((count) => count + 1);
        break;
      case 'needAsset':
        void job.image(message.id).then((uri) => web.current?.send({ type: 'asset', id: message.id, uri }));
        break;
      case 'cover':
        if (message.key === key) onCover(key, message.data);
        break;
      case 'error':
        console.warn('[notes] cover:', message.message);
        onFail(key);
        break;
    }
  }

  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebPage<ToEngine, FromEngine> ref={web} page={EDITOR_PAGE} onMessage={onMessage} onError={() => onFail(key)} />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0, overflow: 'hidden' },
});
