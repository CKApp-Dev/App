import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import type { CropRect } from './menu-photo';

// An in-memory file system: each file's URI and when it was last written.
const mockFiles = new Map<string, number>();
const mockMissing = new Set<string>();
const mockDownloads: string[] = [];
const mockCrops: CropRect[] = [];
let mockNow = 0;
let mockImageSize = { width: 420, height: 1000 };
let mockPieces = 0;

const mockJoin = (...parts: (string | { uri: string })[]) =>
  parts.map((part) => (typeof part === 'string' ? part : part.uri).replace(/\/+$/, '')).join('/');

jest.mock('@/lib/remote-data', () => ({
  dataUrl: (path: string) => `https://raw.githubusercontent.com/CKApp-Dev/Data/main/${path}`,
}));

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = mockJoin(...parts); }
    get name() { return this.uri.slice(this.uri.lastIndexOf('/') + 1); }
    get exists() { return mockFiles.has(this.uri); }
    get lastModified() { return mockFiles.get(this.uri) ?? null; }
    delete() { mockFiles.delete(this.uri); }
    moveSync(target: File) {
      mockFiles.set(target.uri, mockNow);
      mockFiles.delete(this.uri);
    }
    static async downloadFileAsync(url: string, destination: File) {
      mockDownloads.push(url);
      if (mockMissing.has(url)) throw new Error('response has status 404');
      mockFiles.set(destination.uri, mockNow);
      return destination;
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = mockJoin(...parts); }
    create() {}
    list() {
      return [...mockFiles.keys()].filter((uri) => uri.slice(0, uri.lastIndexOf('/')) === this.uri).map((uri) => new File(uri));
    }
  }
  return { File, Directory, Paths: { cache: new Directory('file:///cache') } };
});

jest.mock('expo-image-manipulator', () => {
  const context = (rect?: CropRect) => ({
    crop: (next: CropRect) => context(next),
    renderAsync: async () => ({
      ...mockImageSize,
      saveAsync: async () => {
        if (rect) mockCrops.push(rect);
        const uri = `file:///cache/piece-${mockPieces++}.png`;
        mockFiles.set(uri, mockNow);
        return { uri };
      },
    }),
  });
  return { ImageManipulator: { manipulate: () => context() }, SaveFormat: { PNG: 'png' } };
});

const GROUP = 'file:///group/ExpoWidgets/';
const FOLDER = 'file:///group/ExpoWidgets/menu-photos';
const HOUR = 60 * 60 * 1000;
/** Wednesday 2026-12-09's printed menu. */
const WEDNESDAY = 'https://raw.githubusercontent.com/CKApp-Dev/Data/main/menus/2026-12-07_3.png';

function load() {
  return jest.requireActual<typeof import('./save-menu-photos')>('./save-menu-photos');
}

const saved = () => [...mockFiles.keys()].filter((uri) => uri.startsWith(FOLDER)).map((uri) => uri.slice(FOLDER.length + 1)).sort();

beforeEach(() => {
  jest.resetModules();
  mockFiles.clear();
  mockMissing.clear();
  mockDownloads.length = 0;
  mockCrops.length = 0;
  mockNow = 100 * HOUR;
  mockImageSize = { width: 420, height: 1000 };
  mockPieces = 0;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('saving the printed menu for the widget', () => {
  test("downloads each day's image, cuts it, and keeps only the pieces", async () => {
    const photos = await load().saveMenuPhotos(GROUP, ['2026-12-09'], mockNow);
    expect(mockDownloads).toEqual([WEDNESDAY]);
    expect(mockCrops.map((crop) => crop.originY)).toEqual([120, 120, 440]);
    expect(photos).toEqual({
      '2026-12-09': {
        band: `${FOLDER}/2026-12-09-band.png`,
        top: `${FOLDER}/2026-12-09-top.png`,
        bottom: `${FOLDER}/2026-12-09-bottom.png`,
      },
    });
    // The download and the cut pieces are gone from the cache.
    expect([...mockFiles.keys()].filter((uri) => uri.startsWith('file:///cache'))).toEqual([]);
  });

  test('reuses pieces saved in the last six hours, and fetches older ones again', async () => {
    const { saveMenuPhotos } = load();
    await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow);
    await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow + 5 * HOUR);
    expect(mockDownloads).toHaveLength(1);
    await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow + 7 * HOUR);
    expect(mockDownloads).toHaveLength(2);
  });

  test('a failed fetch keeps what was saved; a day never saved is left out, and not asked again for half an hour', async () => {
    const { saveMenuPhotos } = load();
    await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow);
    mockMissing.add(WEDNESDAY);
    mockMissing.add('https://raw.githubusercontent.com/CKApp-Dev/Data/main/menus/2026-12-14_1.png');
    const later = await saveMenuPhotos(GROUP, ['2026-12-09', '2026-12-14'], mockNow + 7 * HOUR);
    expect(Object.keys(later)).toEqual(['2026-12-09']);
    expect(mockDownloads).toHaveLength(3);
    await saveMenuPhotos(GROUP, ['2026-12-09', '2026-12-14'], mockNow + 7.25 * HOUR);
    expect(mockDownloads).toHaveLength(3);
    await saveMenuPhotos(GROUP, ['2026-12-09', '2026-12-14'], mockNow + 8 * HOUR);
    expect(mockDownloads).toHaveLength(5);
  });

  test('deletes the days the widget no longer shows, and anything else in its folder', async () => {
    const { saveMenuPhotos } = load();
    await saveMenuPhotos(GROUP, ['2026-12-08', '2026-12-09'], mockNow);
    mockFiles.set(`${FOLDER}/notes.txt`, mockNow);
    await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow);
    expect(saved()).toEqual(['2026-12-09-band.png', '2026-12-09-bottom.png', '2026-12-09-top.png']);
  });

  test('an image that is not the printed template is kept whole, replacing earlier pieces', async () => {
    const { saveMenuPhotos } = load();
    await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow);
    mockImageSize = { width: 800, height: 600 };
    const photos = await saveMenuPhotos(GROUP, ['2026-12-09'], mockNow + 7 * HOUR);
    expect(photos['2026-12-09']).toEqual({ band: `${FOLDER}/2026-12-09-band.png` });
    expect(saved()).toEqual(['2026-12-09-band.png']);
  });
});
