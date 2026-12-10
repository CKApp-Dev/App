// The widget layouts as the extension runs them: Babel turns each 'widget'
// function into source text, which the extension evaluates with only
// @expo/ui's views and modifiers, the JSX runtime and JavaScript's built-ins
// in scope. Evaluated here the same way, so a layout that reaches for
// anything else (a helper or constant of its module) fails here rather than
// as a blank widget on the phone.
import { describe, expect, jest, test } from '@jest/globals';

import type { MenuWidgetProps } from './menu-timeline';
import type { ScheduleWidgetProps } from './schedule-timeline';

jest.mock('expo-widgets', () => ({ createWidget: (name: string, layout: unknown) => ({ name, layout }) }));
jest.mock('@expo/ui/swift-ui', () => ({}));
jest.mock('@expo/ui/swift-ui/modifiers', () => ({}));

interface Node {
  type: string;
  props: Record<string, unknown> & { modifiers?: { modifier: string; args: unknown[] }[]; children?: unknown };
}

const VIEWS = ['HStack', 'VStack', 'Text', 'Spacer', 'Rectangle', 'Capsule', 'Image'];
const MODIFIERS = [
  'accessibilityLabel', 'aspectRatio', 'background', 'clipShape', 'containerBackground', 'font', 'foregroundStyle', 'frame',
  'lineLimit', 'minimumScaleFactor', 'monospacedDigit', 'opacity', 'padding', 'resizable', 'widgetURL',
];
const BUILT_INS = ['Infinity', 'Math', 'Object', 'Array', 'String', 'Number', 'JSON', 'undefined', 'Boolean'];

const element = (type: unknown, props: Record<string, unknown>) =>
  typeof type === 'function' ? (type as (props: unknown) => unknown)(props) : { type, props };

/** What the extension's runtime provides, and a ReferenceError for anything else. */
const scope = new Proxy({} as Record<PropertyKey, unknown>, {
  has: () => true,
  get(_, name) {
    if (typeof name === 'symbol') return undefined;
    if (VIEWS.includes(name)) return name;
    if (MODIFIERS.includes(name)) return (...args: unknown[]) => ({ modifier: name, args });
    if (name === 'shapes') return { roundedRectangle: (params: unknown) => ({ shape: 'roundedRectangle', params }) };
    if (name === '_jsx' || name === '_jsxs') return element;
    if (BUILT_INS.includes(name)) return (globalThis as Record<string, unknown>)[name];
    throw new ReferenceError(`${name} is not available in the widget extension`);
  },
});

function evaluate(layout: unknown): (props: object, environment: object) => Node {
  expect(typeof layout).toBe('string');
  return new Function('scope', `with (scope) { return (${layout as string}); }`)(scope);
}

function children(node: Node): Node[] {
  const list = ([] as unknown[]).concat(node.props.children ?? []).flat(Infinity);
  return list.filter((child): child is Node => typeof child === 'object' && child !== null);
}

/** Every Text's words, in order. */
function texts(node: Node): string[] {
  const own = node.type === 'Text' ? ([] as unknown[]).concat(node.props.children ?? []).filter((child) => typeof child === 'string') : [];
  return [...(own as string[]), ...children(node).flatMap(texts)];
}

/** Every Image, in order. */
function images(node: Node): Node[] {
  return [...(node.type === 'Image' ? [node] : []), ...children(node).flatMap(images)];
}

const modifier = (node: Node, name: string) => node.props.modifiers?.find((entry) => entry.modifier === name);

const FAMILIES = ['systemSmall', 'systemMedium', 'systemLarge'] as const;
const environment = (widgetFamily: string, colorScheme: 'light' | 'dark') => ({ widgetFamily, colorScheme, date: new Date() });

function render<Props extends object>(layout: unknown, props: Props, family: string, colorScheme: 'light' | 'dark' = 'light') {
  // The extension hands each render its own copy of the entry's props.
  const root = evaluate(layout)(JSON.parse(JSON.stringify(props)), environment(family, colorScheme));
  expect(modifier(root, 'containerBackground')).toBeDefined();
  return root;
}

function loadLayout(module: './schedule-widget' | './menu-widget'): unknown {
  if (module === './schedule-widget') {
    const { scheduleWidget } = jest.requireActual<typeof import('./schedule-widget')>('./schedule-widget');
    return (scheduleWidget() as unknown as { layout: unknown }).layout;
  }
  const { menuWidget } = jest.requireActual<typeof import('./menu-widget')>('./menu-widget');
  return (menuWidget() as unknown as { layout: unknown }).layout;
}

describe('the 課表 widget layout', () => {
  const layout = loadLayout('./schedule-widget');
  const day: ScheduleWidgetProps = {
    title: '今天 星期三',
    rows: [
      { kind: 'lesson', period: '一', title: '各類文學選讀', start: '08:10', end: '09:00', state: 'past' },
      { kind: 'lesson', period: '二', title: '各類文學選讀', start: '09:10', end: '10:00', state: 'past' },
      { kind: 'lesson', period: '三', title: '物理', start: '10:10', end: '11:00', state: 'now' },
      { kind: 'free', period: '四', title: '空堂', start: '11:10', end: '12:00', state: 'ahead' },
      { kind: 'lunch', period: '', title: '午餐', start: '12:00', end: '13:00', state: 'ahead' },
      { kind: 'lesson', period: '五', title: '地理', start: '13:00', end: '13:50', state: 'ahead' },
    ],
  };

  test.each(FAMILIES)('draws the day in %s, light and dark, and opens 課表', (family) => {
    for (const scheme of ['light', 'dark'] as const) {
      const root = render(layout, day, family, scheme);
      expect(modifier(root, 'widgetURL')?.args).toEqual(['ckapp:///schedule']);
      const words = texts(root);
      expect(words).toEqual(expect.arrayContaining(['今天 星期三', '物理', '空堂', '地理']));
      // Lunch is a row of its own only where there is room for times.
      expect(words.includes('午餐')).toBe(family === 'systemLarge');
      expect(words.includes('10:10–11:00')).toBe(family === 'systemLarge');
    }
  });

  test.each(FAMILIES)('shows a message, or the placeholder WidgetKit asks for, in %s', (family) => {
    expect(texts(render(layout, { title: '明天 星期二', message: '第1次定期考 第1天' }, family))).toContain('第1次定期考 第1天');
    expect(texts(render(layout, {}, family))).toContain('打開 App 選擇班級');
  });
});

describe('the 熱食部 widget layout', () => {
  const layout = loadLayout('./menu-widget');
  const dish = (number: number, name: string, price: string) => ({ number, name, price });
  const menu: MenuWidgetProps = {
    title: '今天 星期三',
    date: '2026-12-09',
    groups: [
      [dish(1, '雞腿飯', '$120'), dish(2, '馬鈴薯燉肉', '$85'), dish(3, '糖醋排骨', '$85'), dish(4, '泰式魚條', '$85'), dish(5, '滑蛋豬肉燴飯', '$80')],
      [dish(6, '韓式部隊鍋', '$80'), dish(7, '醬味豚骨拉麵', '$80'), dish(8, '鮮蔬焗烤麵', '$90')],
    ],
  };

  test.each(FAMILIES)('draws the dishes in %s, light and dark, and opens 熱食部 on that day', (family) => {
    for (const scheme of ['light', 'dark'] as const) {
      const root = render(layout, menu, family, scheme);
      expect(modifier(root, 'widgetURL')?.args).toEqual(['ckapp:///food?view=menu&date=2026-12-09']);
      const words = texts(root);
      expect(words).toEqual(expect.arrayContaining(['今天 星期三', '雞腿飯', '滑蛋豬肉燴飯']));
      // The small widget has room for names only, then a count.
      expect(words.includes('$120')).toBe(family !== 'systemSmall');
      expect(words.includes('還有 3 道')).toBe(family === 'systemSmall');
      expect(words.includes('醬味豚骨拉麵')).toBe(family !== 'systemSmall');
    }
  });

  test.each(FAMILIES)('shows the printed menu in %s: rows 1–4 small, 1–4 beside 5–8 medium, all large', (family) => {
    const piece = (part: string) => `file:///group/menu-photos/2026-12-09-${part}.png`;
    const root = render(layout, { title: '今天 星期三', date: '2026-12-09', photo: { band: piece('band'), top: piece('top'), bottom: piece('bottom') } }, family);
    const shown = images(root).map((image) => image.props.uiImage);
    expect(shown).toEqual({ systemSmall: [piece('top')], systemMedium: [piece('top'), piece('bottom')], systemLarge: [piece('band')] }[family]);
    expect(modifier(images(root)[0], 'accessibilityLabel')?.args).toEqual(['今天 星期三的菜單圖片']);
    // An image that is not the printed template has no pieces: whole everywhere.
    expect(images(render(layout, { title: '今天 星期三', photo: { band: piece('band') } }, family)).map((image) => image.props.uiImage)).toEqual([piece('band')]);
  });

  test.each(FAMILIES)('links to the menu without dishes, or shows the placeholder, in %s', (family) => {
    const root = render(layout, { title: '明天 星期四', date: '2026-12-10', message: '點一下查看菜單' }, family);
    expect(texts(root)).toContain('點一下查看菜單');
    expect(modifier(root, 'widgetURL')?.args).toEqual(['ckapp:///food?view=menu&date=2026-12-10']);
    const placeholder = render(layout, {}, family);
    expect(texts(placeholder)).toContain('打開 App 查看菜單');
    expect(modifier(placeholder, 'widgetURL')?.args).toEqual(['ckapp:///food?view=menu']);
  });
});
