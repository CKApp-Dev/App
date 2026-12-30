import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

/**
 * The tab bar: five fixed sections, in this order. Everything else lives
 * inside one of them: 熱食部 in 美食, and 校網, 交通, 建北特約, 校慶紀念品,
 * 選擇障礙小幫手, 筆記, 建中卷王, 學分保衛計算機 and 約開會 in 校園. See docs/design/native-ui.md, "Navigation chrome".
 */
export const TABS = [
  { name: 'home', label: '今天', sf: { default: 'sun.max', selected: 'sun.max.fill' }, md: 'light_mode' },
  { name: 'schedule', label: '課表', sf: { default: 'tablecells', selected: 'tablecells.fill' }, md: 'table_chart' },
  { name: 'todo', label: '行事曆', sf: { default: 'calendar', selected: 'calendar' }, md: 'calendar_month' },
  { name: 'food', label: '美食', sf: { default: 'fork.knife', selected: 'fork.knife' }, md: 'restaurant' },
  {
    name: 'campus',
    label: '校園',
    sf: { default: 'building.columns', selected: 'building.columns.fill' },
    md: 'account_balance',
  },
] as const satisfies readonly {
  /** The route folder under src/app/(tabs). */
  name: string;
  label: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
}[];

/** The screens 校園 pushes, by route name under src/app/(tabs)/campus. */
export const CAMPUS_SCREENS = [
  { name: 'news', title: '校網' },
  { name: 'transport/index', title: '交通' },
  { name: 'transport/nearby', title: '附近交通' },
  { name: 'transport/youbike', title: 'YouBike' },
  { name: 'transport/metro', title: '捷運' },
  { name: 'promo', title: '建北特約' },
  { name: 'souvenir', title: '校慶紀念品' },
  { name: 'tickets', title: '建中舞會門票' },
  { name: 'help', title: '選擇障礙小幫手' },
  { name: 'study/index', title: '建中卷王' },
  { name: 'study/verify', title: '學生驗證' },
  { name: 'study/profile', title: '個人資料' },
  { name: 'study/group', title: '讀書群組' },
  { name: 'study/join', title: '加入或建立群組' },
  { name: 'study/ranking', title: '全校今日排行' },
  { name: 'study/settings', title: '設定' },
  { name: 'notes/index', title: '筆記' },
  { name: 'notes/folder', title: '資料夾' },
  { name: 'notes/public', title: '同學的公開筆記' },
  { name: 'notes/deleted', title: '最近刪除' },
  { name: 'credit', title: '學分保衛計算機' },
  { name: 'meet/index', title: '約開會' },
  { name: 'meet/join', title: '加入或建立會議' },
  { name: 'meet/meeting', title: '會議' },
] as const;
