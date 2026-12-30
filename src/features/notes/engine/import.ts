// 匯入 PDF: turns each page of a PDF into a JPEG the note keeps as that page's
// background. Runs in its own WebView (assets/notes/pdf-import.html), showing
// each page as it is read. Bundled by `yarn build:notes`.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
// @ts-expect-error -- it has no types; only pdf.js itself uses it.
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';

import type { FromImporter, ToImporter } from './protocol';

// Without a worker file to load, pdf.js runs the worker's code here, which is
// fine: nothing else happens in this WebView.
(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;

/** Pixels across a page: 200 dpi for A4. */
const PIXELS = 1654;

function post(message: FromImporter) {
  window.ReactNativeWebView?.postMessage(JSON.stringify(message));
}

const canvas = document.getElementById('page') as HTMLCanvasElement;
const chunks: Uint8Array[] = [];
let next: (() => void) | null = null;

function decode(data: string): Uint8Array {
  return Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
}

async function open(maxPages: number) {
  const data = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks.splice(0)) {
    data.set(chunk, at);
    at += chunk.length;
  }
  const pdf = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: true, disableFontFace: false }).promise;
  post({ type: 'opened', pages: pdf.numPages });
  for (let index = 0; index < Math.min(pdf.numPages, maxPages); index += 1) {
    const page = await pdf.getPage(index + 1);
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PIXELS / size.width });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const canvasContext = canvas.getContext('2d', { alpha: false })!;
    // 'print' does not wait for animation frames, which stop in the background.
    await page.render({ canvasContext, viewport, intent: 'print', background: '#FFFFFF' }).promise;
    page.cleanup();
    const saved = new Promise<void>((resolve) => (next = resolve));
    post({ type: 'page', index, ratio: size.width / size.height, data: canvas.toDataURL('image/jpeg', 0.85).split(',')[1] });
    await saved;
  }
  post({ type: 'done' });
}

(window as unknown as { receive: (message: ToImporter) => void }).receive = (message) => {
  switch (message.type) {
    case 'chunk':
      chunks.push(decode(message.data));
      break;
    case 'open':
      open(message.maxPages).catch((error: unknown) => {
        const name = error instanceof Error ? error.name : '';
        post({
          type: 'failed',
          reason: name === 'PasswordException' ? 'password' : name === 'InvalidPDFException' ? 'invalid' : 'other',
          message: String(error),
        });
      });
      break;
    case 'next':
      next?.();
      break;
  }
};

post({ type: 'ready' });
