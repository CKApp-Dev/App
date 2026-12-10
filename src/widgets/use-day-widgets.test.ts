import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';

import type { MenuWeek } from '@/features/menu/menu-data';
import { PERIOD_NAMES, type Period } from '@/features/schedule/timetable';

import type { MenuPhotos } from './menu-photo';
import { MENU_PLACEHOLDER, menuTimeline, type MenuTimelineInput } from './menu-timeline';
import { SCHEDULE_PLACEHOLDER, scheduleTimeline, type ScheduleTimelineInput } from './schedule-timeline';

let mockPlatform = 'ios';
let mockNativeModule: { widgetsDirectory: string } | null = null;
/** A binary built before expo-image-manipulator was added has every native module but that one. */
let mockSaverMissing = false;
const mockNativeLookup = jest.fn((name: string) => (name === 'ExpoImageManipulator' && mockSaverMissing ? null : mockNativeModule));
const mockLayoutLoads = jest.fn();
const mockEffects: (() => void)[] = [];
/** What each week's query answers, by its file path; absent: still loading. */
const mockQueries = new Map<string, { isPending: boolean; data?: MenuWeek }>();
const mockQueriedPaths = jest.fn();

function mockHandle() {
  return {
    updateTimeline: jest.fn(),
    updateSnapshot: jest.fn(),
    reload: jest.fn(),
    getTimeline: jest.fn(() => Promise.resolve([] as unknown[])),
  };
}
const mockSchedule = mockHandle();
const mockMenu = mockHandle();
/** The printed menus saved for the widget. */
const mockSavePhotos = jest.fn(async (_directory: string, dates: readonly string[]) =>
  Object.fromEntries(dates.map((date) => [date, { band: `file:///widget-group/menu-photos/${date}-band.png` }])));

jest.mock('expo', () => ({ requireOptionalNativeModule: mockNativeLookup }));
jest.mock('react-native', () => ({ Platform: { get OS() { return mockPlatform; } } }));
jest.mock('react', () => ({ useEffect: (effect: () => void) => mockEffects.push(effect), useMemo: (factory: () => unknown) => factory() }));
jest.mock('@tanstack/react-query', () => ({
  useQueries: ({ queries, combine }: { queries: { queryKey: string[] }[]; combine: (results: unknown[]) => unknown }) => {
    mockQueriedPaths(queries.map((query) => query.queryKey[1]));
    return combine(queries.map((query) => mockQueries.get(query.queryKey[1]) ?? { isPending: true }));
  },
}));
jest.mock('@/features/menu/use-menu-week', () => ({ menuWeekQuery: (week: string) => ({ queryKey: ['data', `menus/${week}.json`] }) }));
// An eager import reproduces the startup failure in a binary without ExpoWidgets.
jest.mock('expo-widgets', () => { throw new Error("Cannot find native module 'ExpoWidgets'"); });
jest.mock('./now-widget', () => ({}));
jest.mock('./schedule-widget', () => {
  mockLayoutLoads('schedule');
  if (!mockNativeModule?.widgetsDirectory) throw new Error('Widget layout loaded without native support');
  return { scheduleWidget: () => mockSchedule };
});
const mockSaverLoads = jest.fn();
jest.mock('./save-menu-photos', () => {
  mockSaverLoads();
  // As the real module does on import without its native half.
  if (mockSaverMissing) throw new Error("Cannot find native module 'ExpoImageManipulator'");
  return { saveMenuPhotos: mockSavePhotos };
});
jest.mock('./menu-widget', () => {
  mockLayoutLoads('menu');
  if (!mockNativeModule?.widgetsDirectory) throw new Error('Widget layout loaded without native support');
  return { menuWidget: () => mockMenu };
});

const PERIODS: Period[] = [['08:10', '09:00'], ['13:00', '13:50']].map(([start, end], index) => ({ name: PERIOD_NAMES[index], start, end }));
const SCHEDULE: ScheduleTimelineInput = { periods: PERIODS, rows: [], semesterStart: null, events: [], term: '', grade: null };
const MENU: MenuTimelineInput = { periods: PERIODS, events: [], term: '', grade: null };
/** A Thursday morning: this week's menu, and next week's from the afternoon. */
const NOW = new Date(2026, 9, 8, 8, 0);
const DAY = '2026-10-08';
const THIS_WEEK: MenuWeek = { week: '2026-10-05', days: [{ date: '2026-10-08', items: [{ number: 1, name: '雞腿飯', price: 120 }] }] };

function loadHooks() {
  return jest.requireActual<typeof import('./use-day-widgets')>('./use-day-widgets');
}

const runEffects = () => mockEffects.map((effect) => effect());
/** Lets the photo saves and the writes after them finish. */
const settle = () => new Promise((resolve) => { jest.requireActual<typeof import('timers')>('timers').setImmediate(resolve); });

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(NOW);
  mockPlatform = 'ios';
  mockNativeModule = { widgetsDirectory: 'file:///widget-group' };
  mockEffects.length = 0;
  mockQueries.clear();
  mockSaverMissing = false;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockSchedule.getTimeline.mockResolvedValue([]);
  mockMenu.getTimeline.mockResolvedValue([]);
});

afterEach(() => { jest.useRealTimers(); });

describe('the 課表 and 熱食部 widgets', () => {
  test.each([
    ['ios', null],
    ['ios', { widgetsDirectory: '' }],
    ['android', { widgetsDirectory: 'file:///widget-group' }],
  ])('on %s with %p, load no layout and fetch no menu', (platform, native) => {
    mockPlatform = platform;
    mockNativeModule = native;
    const hooks = loadHooks();
    hooks.useInitializeDayWidgets();
    hooks.useScheduleWidget(SCHEDULE, DAY);
    hooks.useMenuWidget(MENU, DAY);
    expect(runEffects).not.toThrow();
    expect(mockLayoutLoads).not.toHaveBeenCalled();
    expect(mockQueriedPaths).toHaveBeenCalledWith([]);
  });

  test('seed the gallery on first launch, and keep saved timelines', async () => {
    mockMenu.getTimeline.mockResolvedValue([{ date: NOW, props: MENU_PLACEHOLDER }]);
    const hooks = loadHooks();
    hooks.useInitializeDayWidgets();
    runEffects();
    await Promise.all([mockSchedule.getTimeline.mock.results[0].value, mockMenu.getTimeline.mock.results[0].value]);
    expect(mockSchedule.updateSnapshot).toHaveBeenCalledWith(SCHEDULE_PLACEHOLDER);
    expect(mockMenu.updateSnapshot).not.toHaveBeenCalled();
    expect(mockMenu.reload).toHaveBeenCalledTimes(1);
  });

  test('write the 課表 timeline once its inputs are in, not before', () => {
    const hooks = loadHooks();
    hooks.useScheduleWidget(null, DAY);
    hooks.useScheduleWidget(SCHEDULE, DAY);
    runEffects();
    expect(mockSchedule.updateTimeline).toHaveBeenCalledTimes(1);
    expect(mockSchedule.updateTimeline).toHaveBeenCalledWith(scheduleTimeline(SCHEDULE, NOW));
  });

  test("fetch this week's and next week's menus, and write once neither is loading", async () => {
    const hooks = loadHooks();
    mockQueries.set('menus/2026-10-05.json', { isPending: false, data: THIS_WEEK });
    hooks.useMenuWidget(MENU, DAY);
    runEffects();
    await settle();
    expect(mockQueriedPaths).toHaveBeenCalledWith(['menus/2026-10-05.json', 'menus/2026-10-12.json']);
    expect(mockSavePhotos).not.toHaveBeenCalled();
    expect(mockMenu.updateTimeline).not.toHaveBeenCalled();

    // Next week's file is not published (404): its days, and this week's without dishes, get the printed menu.
    mockEffects.length = 0;
    mockQueries.set('menus/2026-10-12.json', { isPending: false });
    hooks.useMenuWidget(MENU, DAY);
    runEffects();
    await settle();
    const missing = ['2026-10-09', '2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15'];
    expect(mockSavePhotos).toHaveBeenCalledWith('file:///widget-group', missing);
    const photos = (await mockSavePhotos.mock.results[0].value) as MenuPhotos;
    const expected = menuTimeline(MENU, { '2026-10-05': THIS_WEEK, '2026-10-12': null }, NOW, photos);
    expect(mockMenu.updateTimeline).toHaveBeenCalledWith(expected);
    expect(expected[0].props.groups?.[0][0].name).toBe('雞腿飯');
    expect(expected.find((entry) => entry.props.date === '2026-10-12')?.props.photo?.band).toMatch(/2026-10-12-band\.png$/);
  });

  test('a binary without the image cropper still writes the 熱食部 timeline, without photos', () => {
    mockSaverMissing = true;
    mockQueries.set('menus/2026-10-05.json', { isPending: false, data: THIS_WEEK });
    mockQueries.set('menus/2026-10-12.json', { isPending: false });
    const hooks = loadHooks();
    hooks.useMenuWidget(MENU, DAY);
    runEffects();
    expect(mockMenu.updateTimeline).toHaveBeenCalledWith(menuTimeline(MENU, { '2026-10-05': THIS_WEEK, '2026-10-12': null }, NOW));
    // Never imported, so nothing throws or warns at launch.
    expect(mockSaverLoads).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  test('a run overtaken by newer data does not write its photos over it', async () => {
    mockQueries.set('menus/2026-10-05.json', { isPending: false, data: THIS_WEEK });
    mockQueries.set('menus/2026-10-12.json', { isPending: false });
    const hooks = loadHooks();
    hooks.useMenuWidget(MENU, DAY);
    const [cleanup] = runEffects() as ((() => void) | undefined)[];
    cleanup?.();
    await settle();
    expect(mockSavePhotos).toHaveBeenCalledTimes(1);
    expect(mockMenu.updateTimeline).not.toHaveBeenCalled();
  });

  test('a first write is not overwritten by the placeholder when the launch read finishes later', async () => {
    let completeRead!: (entries: unknown[]) => void;
    mockSchedule.getTimeline.mockImplementationOnce(() => new Promise((resolve) => { completeRead = resolve; }));
    const hooks = loadHooks();
    hooks.useInitializeDayWidgets();
    hooks.useScheduleWidget(SCHEDULE, DAY);
    runEffects();
    completeRead([]);
    await mockSchedule.getTimeline.mock.results[0].value;
    expect(mockSchedule.updateTimeline).toHaveBeenCalledTimes(1);
    expect(mockSchedule.updateSnapshot).not.toHaveBeenCalled();
  });
});
