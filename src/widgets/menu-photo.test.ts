import { describe, expect, jest, test } from '@jest/globals';

import { menuPhotoCrops, menuPhotoDate, menuPhotoFileName } from './menu-photo';

// The menu helpers read the Data repo's address; the cache behind it is not needed here.
jest.mock('@/lib/remote-data', () => ({
  dataUrl: (path: string) => `https://raw.githubusercontent.com/CKApp-Dev/Data/main/${path}`,
}));

describe('cutting the printed menu for the widget', () => {
  test('the template is cut to its eight dish rows, and rows 1–4 and 5–8 apart', () => {
    expect(menuPhotoCrops(420, 1000)).toEqual({
      band: { originX: 24, originY: 120, width: 372, height: 640 },
      top: { originX: 24, originY: 120, width: 372, height: 320 },
      bottom: { originX: 24, originY: 440, width: 372, height: 320 },
    });
  });

  test('a sharper copy of the template is cut in the same places', () => {
    expect(menuPhotoCrops(840, 2000).bottom).toEqual({ originX: 48, originY: 880, width: 744, height: 640 });
  });

  test('any other image is kept whole, without pieces', () => {
    expect(menuPhotoCrops(800, 600)).toEqual({ band: { originX: 0, originY: 0, width: 800, height: 600 } });
    expect(menuPhotoCrops(0, 0)).toEqual({ band: { originX: 0, originY: 0, width: 0, height: 0 } });
  });

  test('names each piece by its day, and reads the day back', () => {
    expect(menuPhotoFileName('2026-12-09', 'top')).toBe('2026-12-09-top.png');
    expect(menuPhotoDate('2026-12-09-band.png')).toBe('2026-12-09');
    expect(menuPhotoDate('2026-12-09-left.png')).toBeNull();
    expect(menuPhotoDate('.DS_Store')).toBeNull();
  });
});
