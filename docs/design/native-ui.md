# Native UI redesign: SwiftUI on iOS, Material 3 on Android

Status: design spec for the 2026-10 redesign of CK APP's React Native screens.

The Today screen also includes **最新公告** immediately after the 現在 card.
It uses the existing Section, Row, Notice, Loading and TextBlock components on
all platforms. Show up to three published announcements, their Taipei release
dates, and an explicit 未讀 label; 全部 opens the latest 50 announcements.
Tapping a row or system notification opens the same full-text detail screen,
marks it read, and offers the optional HTTPS link. Loading, empty, offline and
withdrawn-announcement states remain inside the native list. Settings includes
公告通知 with an explicit permission control and a link to OS settings when
permission is denied. Publication scheduling and admin tools live outside the
mobile UI.

## Why

The first React Native build stacked React Native cards full of full-width
buttons ("編輯待辦", "上移 課表", "移除站點" …) on both platforms. It looked the
same everywhere and felt native nowhere. The redesign keeps every feature and
all copy but renders each screen with the platform's own components:

- **iOS**: SwiftUI through `@expo/ui/swift-ui`: inset-grouped `List`s,
  `Section` headers and footers, `LabeledContent`, menu and segmented
  `Picker`s, `Toggle`s, compact `DatePicker`s, swipe actions, context menus,
  `refreshable`, SF Symbols, and navigation-bar buttons instead of in-content
  buttons.
- **Android**: Jetpack Compose Material 3 through `@expo/ui/jetpack-compose`:
  `LazyColumn` of section cards with `ListItem`s, `PullToRefreshBox`,
  extended FAB for the primary action, filter chips, segmented buttons,
  outlined text fields, exposed dropdown menus, the Material date picker
  dialog, overflow menus, Material Symbols, and the CK navy seed palette.

## Architecture

```
src/ui/
  types.ts                 the kit contract (shared by both platforms)
  index.ts                 re-exports `./kit` (platform-resolved) and types
  kit.ios.tsx              SwiftUI implementation
  kit.android.tsx          Compose Material 3 implementation
  kit.tsx                  TypeScript entry — re-exports `./kit.android`
  labels.ts                shared spoken labels (e.g. 「<row>」的更多選項)
  use-synced-text.ts       shared helper: native text state <-> React state
  ios/use-snap-back.ts     SwiftUI pickers always show `value`
```

Screens are written **once** against the kit (`import { ListScreen, Section,
Row, … } from '@/ui'`). Each kit component renders real native views on each
platform, with the platform idioms built in (e.g. `Row.actions` become swipe
actions + a context menu on iOS and an overflow menu on Android). A screen may
still add `screen.ios.tsx` / `screen.android.tsx` when the platforms need a
genuinely different layout, but sharing is the default.

Metro selects `kit.ios.tsx` or `kit.android.tsx` for native builds. The
`kit.tsx` entry lets TypeScript resolve the shared exports through the Android
implementation; it has no separate UI implementation.

Row states the kits share:

- `disabled` on `Row` / `ToggleRow` turns off the row's own tap or switch and
  dims it, nothing more: `actions` (and a `Row`'s `toggle`) stay available,
  so a feature greyed out at a limit can still be moved. An action is greyed
  on its own with `RowAction.disabled` (greyed menu item; left out of iOS
  swipe buttons). On a disabled iOS row a full swipe only reveals the swipe
  buttons instead of firing the edge one.
- Android's overflow button is spoken as `「<title>」的更多選項`, so TalkBack can
  tell rows apart. iOS has no visible
  trigger: the actions live in the swipe actions and long-press menu of a row
  that VoiceOver reads by its title.
- `ListScreen.refreshing` shows refresh progress the screen started itself
  (a header 重新整理 button). Android shows pull to refresh's
  own indicator; SwiftUI cannot start `refreshable`'s spinner from code, so
  iOS shows a spinner row above the first section while no pull is running.
- `MonthCalendar` draws at most `CALENDAR_CELL_INDICATORS` (3, from
  `@/ui/types`) indicators per day on every platform; callers pick which ones
  (行事曆 keeps a slot for the todo square).

Rules for kit children: a `ListScreen` contains only `Section`s. A `Section`
contains rows (`Row`,
`CheckRow`, `ToggleRow`, `PickerRow`, `TextFieldRow`, `DateRow`, `ButtonRow`,
`TextBlock`, `TileGrid`, `MonthCalendar`, `Embedded`, `FilterChips`, …).
A lone segmented picker (view switcher), filter chips and full empty states go
in a `plain` Section ("Section (no title)" below means a plain section).
Inline elements (`MetricPills`, `CrowdBar`) only go in `Row.footer`. Never mix
raw `@expo/ui` or React Native views into kit trees — add a kit component.

Shared logic stays in hooks/pure modules under `src/features/*` (already
unit-tested). Platform kit files must not contain feature logic.

### Navigation chrome

- The tab bar is fixed: 今天 · 課表 · 行事曆 · 美食 · 校園 (`TABS` in
  `src/features/registry.ts`; SF Symbols sun.max, tablecells, calendar,
  fork.knife, building.columns; Material Symbols light_mode, table_chart,
  calendar_month, restaurant, account_balance). 熱食部 lives in 美食; 校網,
  交通, 建北特約, 校慶紀念品, 選擇障礙小幫手, 學分保衛計算機 and 筆記 are pushed in 校園's stack. Nothing
  is user-configurable, so no section moves or disappears, and no More tab.
- 設定 is a modal route with its own stack (`src/app/settings/`), opened from
  今天's class button (`201`) in the header; 關於 pushes inside it.
- A new install opens on 你是哪一班？ (`/welcome`, full screen): pick the
  grade (segmented) and the class (`ChoiceGrid`), 開始使用, or 先看看，之後再選.
  `settings.welcomed` remembers it; a legacy import that brings a class sets
  it too.
- Tab roots and pushed screens keep expo-router's native stack header and
  native tabs. On iOS the tab roots have the system large title (titles in
  the label colour, buttons in the tint), collapsing into the bar as the list
  scrolls; UIKit finds the SwiftUI List's scroll view. The line under it (date,
  class, week) is `ListScreen.subtitle`, drawn as a row-less section header so
  it sits close under the title, in the primary label colour (it is the
  screen's main fact; `secondaryLabel` is 3.3:1 on the grouped background). Android keeps the top app bar title and shows
  the subtitle as the list's first line.
- Screen-level actions go in the header via `HeaderActions` (iOS
  `Stack.Toolbar` buttons/menus; Android top-app-bar icon buttons and an
  overflow `DropdownMenu`). A screen's view switch is a `segmented` header item
  (美食 熱食部 / 附近): a SwiftUI segmented `Picker` in a
  `Stack.Toolbar.View` on iOS, Material segmented buttons in the top app bar
  on Android. Android sets both header sides on every render, so a side a view
  leaves empty is cleared. A `space` item is a fixed gap that, on iOS 26, also
  ends the shared glass background: a text button (今天, 本週) sits apart from
  the symbol buttons beside it, so the chevrons pair as a stepper and the text
  does not read as their label (`Stack.Toolbar.Spacer`; a `Box` on Android).
  Primary "add" actions additionally show as an Android extended FAB
  (`ListScreen.fab`); iOS ignores `fab`.
- A header menu may hold one level of submenus (`{ kind: 'submenu' }`, e.g.
  課表's 選擇班級): a nested `Stack.Toolbar.Menu` (UIMenu child) on iOS; on
  Android an item with a trailing arrow that swaps the open dropdown's items
  for the submenu's, under a back item. Selected actions get a checkmark
  (`isOn` on iOS, a leading check on Android, where every item of a menu keeps
  the leading slot once one has an icon or check, so labels line up).
- Disabled header icons and menu triggers are greyed on both platforms (iOS
  by UIKit; Android in Material's disabled colour, onSurface at 38%).
- Search uses the native header search bar (`Stack.SearchBar`), not an
  in-content text field; with a large title it sits under the title.
- Editors (`/todo-editor`, `/event-editor`, `/schedule-editor`, new
  `/categories`, `/youbike-picker`, `/metro-picker`, `/youbike-rename`,
  `/restaurant`, `/meet-editor`, `/note-editor`, `/note-paper`,
  `/note-cover`, `/note-folder`, `/note-guide`, `/note-import`, `/note-share`,
  `/note-receive`, `/note-report`, `/verify-student`) are modal routes: iOS page sheet with 取消 (left) and a
  prominent 儲存 (right) in the navigation bar, or the tinted ✓ (完成) where
  nothing is saved; Android full-screen modal with a close icon (left) and a
  儲存 text button (right). Destructive actions are a `ButtonRow
  role="destructive"` in the last section.
- Confirmations keep `Alert.alert` (native UIAlertController / Material
  dialog).

### Theme

- Brand: CK navy `#03328d` (`BRAND`). iOS hosts get `seedColor` = tint (lifted
  `#8EAEFF` in dark mode, as in `use-palette.ios.ts`); Android hosts get
  `seedColor={BRAND}` so Compose builds a SchemeTonalSpot palette that matches
  `usePalette()`.
- Status colours (open/closing/opening/closed, YouBike availability, Metro
  crowding, timetable cell colours, event category colours) are data and stay
  as they are; dark-mode variants come from the existing helpers.
- Dynamic Type / font scaling: use text styles (SwiftUI `font({ textStyle })`,
  Compose `typography`) instead of fixed sizes.
- The 現在 card is the one CK-navy block in the app (`NOW_CARD` in
  `src/theme/brand.ts`: `#03328D`, `#17377F` in dark mode). White text is
  11.4:1 / 11.1:1, 78% white 7.5:1 / 7.4:1, and the rail's parts still to
  come are 45% white (3.45:1). Everything else keeps system colours; the tint
  marks interaction and "now" (the 現在 badge, today's column and date).

### Accessibility

Every icon-only control has a label; rows read as one element with title,
subtitle and state; selected/checked states are exposed; colour is never the
only signal (status text accompanies dots; crowding has a text summary; the
period in session is ringed as well as tinted).

## Kit components (see `src/ui/types.ts` for the exact props)

| Component | iOS (SwiftUI) | Android (Compose M3) |
|---|---|---|
| `ListScreen` | `Host{flex:1}` › `List` + `listStyle('insetGrouped')` + `refreshable`; `subtitle` → a row-less first section's header under the large title | `Host{flex:1}` › `PullToRefreshBox` › `LazyColumn` (16dp gutters, 16dp spacing, safe-area bottom padding) + optional `ExtendedFloatingActionButton` overlay; `subtitle` → first line |
| `Section` | `Section title footer`; a header row (`HStack`) for `titleBadge` (tint), trailing `detail` and an `action` link; `prominent` → `headerProminence('increased')`, lined up with the large title; `footerAction` → a link under the footer; `plain` → clear row backgrounds | header `Row`: title (titleSmall, primary; `prominent` → titleLarge bold), badge, detail, `TextButton` action + `Card` (surfaceContainerLow) of rows with dividers + footer `Text` (bodySmall) and `TextButton`; `plain` → rows without the card |
| `Row` | `Button` (plain) / static `HStack`: leading SF Symbol, dot or square (`dotShape`), or `mark` (考 glyph, date, list number, period badge in the subject's fill/ink, dashed for 空堂); tags over the title, `titleAside` (nickname), subtitle with a status dot, `note`; `strong` / `emphasized` titles; trailing detail (`detailProminent` bold)/badge/accessory; `SwipeActions` + `ContextMenu` for `actions`; leading swipe for `toggle`, or a trailing heart-style button with `toggle.button` | `ListItem` with Headline/Supporting/Overline/Leading/Trailing slots (tags in the overline, the mark or dot leading), `clickable`, `containerColor` for `background`; trailing `IconButton` for `toggle`, overflow `DropdownMenu` for `actions` |
| `CheckRow` | Reminders-style circle / `checkmark.circle.fill` button + title; tap row body to edit | `ListItem` with leading `Checkbox` |
| `ToggleRow` | `Toggle` | `ListItem` + trailing `Switch` |
| `PickerRow` (menu) | `Picker` + `pickerStyle('menu')`; options with colour dots `pickerStyle('inline')`, a row each with a coloured `circle.fill` (a menu would draw every dot in the tint) | `ExposedDropdownMenuBox` + read-only `OutlinedTextField`; colour dots before the options and the value |
| `PickerRow` (segmented) | `Picker` + `pickerStyle('segmented')`, labels hidden | `SingleChoiceSegmentedButtonRow` |
| `TextFieldRow` | `TextField` (vertical axis when multiline); `keyboard` → `keyboardType` (`numeric` → number pad, `decimal` → decimal pad) | `OutlinedTextField` with label; `keyboard` → `keyboardOptions.keyboardType` (`number`, `decimal`) |
| `DateRow` | `DatePicker displayedComponents={['date']}` (compact) | `ListItem` showing the date › `DatePickerDialog` |
| `ButtonRow` | `Button` (role, systemImage); `prominent` → `borderedProminent` | `ListItem` clickable in primary/error colour; `prominent` → filled `Button` |
| `TextBlock` | `Text`; `size: 'small'` → subheadline with 1.25× lines (`lineHeight`, iOS 26+, not at the accessibility sizes), `'title'` → large title, `brandMark` → the CK APP logo above it (`assets/images/logo.png` in an `RNHostView`, 144 × 110 pt) | `Text` bodyMedium; `small` → bodyMedium at 18sp lines, `title` → headlineLarge, `brandMark` → the logo as a Compose `Image` |
| `EmptyState` | `ContentUnavailableView` on iOS 17+, `VStack` fallback on 16.x | centred `Column`: 48dp icon, titleMedium, bodyMedium, `TextButton` |
| `Notice` | `Label` with warning/info symbol + text, optional button | tonal `Card` (errorContainer / secondaryContainer) |
| `Loading` | `ProgressView` + label | `LinearProgressIndicator`/`CircularProgressIndicator` + label |
| `FilterChips` | horizontal `ScrollView` of capsule `Button`s (bordered / borderedProminent) | `FlowRow` of `FilterChip`s |
| `TileGrid` | `Grid` of tiles (`Image` + `Text`) | rows of clickable `Card` tiles (`Icon` + `Text`) |
| `ChoiceGrid` | `Grid` of plain buttons, the selected one on the tint | rows of `Surface` buttons, the selected one primary |
| `DayStrip` | `HStack` of plain buttons: weekday over the date, ▼ over today, the selected date in a tint `Circle`, a day off red with its caption | `Row` of `Surface`s, the same marks |
| `MonthCalendar` | `Grid` 7×6 day cells with dots (or a 假 / 考 mark), weekday header (the screen pages months from its header) | `Column` of `Row`s, `Box` cells (`weight(1f)`), dots (or the mark) |
| `MetricPills` | `HStack` of `Label`s with coloured symbols | `Row` of `AssistChip`-like pills |
| `CrowdBar` | `HStack` of `Capsule`s | `Row` of rounded `Box`es |
| `Embedded` | `RNHostView` in a row; `fit="screen"` uses native geometry and the tab safe area; optional native Button overlay | `RNHostView`; `fit="screen"` measures to the Host's bottom; optional native Material button overlay |
| `NowCard` | a List row on the navy (`listRowBackground`); the rail is a `ZStack` of shapes placed by width (`onGeometryChange` on a clear full-width layer) | navy `Card`; the rail is `Row`s of `Box`es weighted by minutes |
| `TimetableGrid` | one `VStack` of plain-button cells per weekday, one cell per period, row labels beside (the start time left out from the xxxLarge size up), lunch a plain centred label; a lesson cell in its fill/ink with the full subject (up to three lines) and a `note.text` mark when it has a note (a free period's note in the plain fill), the period in session ringed (`strokeBorder` in the tint), a 空堂 nothing but a tap target, a day off dimmed | the same as weighted `Column`s of `Box` cells (`background`, `Icon` for the note, `border` in primary for the period in session, a name past three lines ellipsized) |

## Screens

All copy stays as today unless noted. Pull-to-refresh where the screen loads
remote data.

### 今天 (Today)
- Header: the class (`201`, or 班級 before one is chosen), opening the 設定
  sheet. Subtitle `10月7日 星期三 · 第 6 週 · 雙週` (the week and parity on
  school days only).
- A plain Section holding the kit `NowCard`: what is happening at this minute
  (`src/features/home/now.ts`, unit-tested). States: before school (first
  class, `22 分鐘後上課` within the hour else `08:10 上課`, `16:00 放學`), in
  class (`第三節 · 10:10–11:00`, subject, note or `連堂到 10:00`, `23 分鐘後下課`,
  `下一節 英語文 11:10` / 今天最後一節), 下課 (the next class, `6 分鐘後上課`),
  午餐 (`46 分鐘後上課`, the first afternoon class), after school (今天的課上完了
  with the time, 放學了, tomorrow's first class), an exam day (今天考試,
  `第 2 天，共 2 天`, 祝考試順利！), a day off (今天不用上課 with the weekday, the
  holiday's name from the 行事曆 or 週末 / 寒假, `連假到 10月11日` for a long
  weekend, a 下次上課 line). A period ends at its bell. School days draw the
  bell rail: each period a bar as long as the period (filling as it passes; a
  空堂 an outline), breaks as gaps, lunch dotted, the ▼ (the emblem's inverted
  triangle) at now. Before and after school the card adds the first YouBike
  and Metro line (and the 回家 section hides). Tapping opens what it is about
  (課表, 熱食部, 交通, 行事曆).
- Sections with prominent headers, each switchable in 設定:
  - "今日" — today's `CheckRow` todos (`待辦 · 作業`), the day's events with a
    square swatch (`學校 · 學務處`; the user's, then the school's for the
    grade; days off, exams and the middle days of events longer than a week
    are left out), the next exam within three weeks with the 考 mark and a bold
    `還有 6 天`; empty → 今天沒有待辦或活動。
  - "午餐" — 熱食部 (`今天的菜單`, after lunch the next school day's, opening
    美食 on that day) and `附近 41 間營業中` with the nearest open places by
    nickname (林乾 · 建豆 …), opening 美食 › 附近. The menu is an image, so the
    dishes are not listed here.
  - "回家" — a `Row` per followed YouBike station (`借 30 · 還 19`) and Metro
    station (`往松山 3 分 · 往新店 6 分`), opening 交通. Polled every minute
    only before and after school (the Taipei feed is ~1 MB); otherwise fetched
    on focus when older than five minutes.
  - "釘選的校網消息" — `Row` per pin (title, date subtitle, external
    accessory) opening the link; `ButtonRow` 查看校網.

### 課表 (Schedule)
- One table for the whole week. Header: a menu with a 選擇班級 submenu (every
  class, the current one checked; choosing one confirms first when it would
  replace a timetable, and leaves the check unchanged when declined) and
  重新匯入課表, once the timetables have loaded. Subtitle `201 · 第 6 週 · 雙週`.
  At the weekend the table shows the coming week (and its parity).
- The kit `TimetableGrid` on the background, like the printed timetable: a
  column per weekday (the date under the weekday; today under ▼; days off
  from the 行事曆 red with 放假 and dimmed), a row per period with its numeral
  and start time (until the bell times load, the timetable's own periods
  without times), `午休 12:00–13:00` between the morning and the afternoon,
  one coloured cell per period with the subject's full name (a 連堂 is two
  cells of the same colour), a small note mark on a cell with a note (a free
  period with a note shows the note in the plain fill, as 今天 does), and
  nothing drawn for a 空堂 (it still takes a tap). The period in session has
  its row label tinted and its cell ringed in the tint (never on a day off).
  Each cell's spoken label gives the weekday and period, the bell times, the
  subject, the rotation (`單週：A　雙週：B`) and the note. Tapping a cell
  opens the editor; the footer is the edit hint.
- At the accessibility text sizes (the kit's `useAccessibilityTextSize`: iOS
  AX1 and up, Android a font scale of 1.5 and up), where five columns cannot
  hold the size chosen, the same week is a list: a Section per weekday
  (`星期一`, its date, 今天 or the day off's name), a `Row` per period with
  its badge in the subject's colour (dashed for a 空堂), the bell times, the
  rotation and the note, the period in session emphasised with a 現在 badge.
- Colours: every subject in a timetable has a colour of its own.
  `subject-colors.ts` puts each on a wheel of 22 hues, alternately lighter
  and darker (ink on fill 5.2:1 or more in light and dark; the closest two
  slots measure CIEDE2000 6.5 light, 5.8 dark), at the slot its name hashes
  to, or the next free one when another name has it, so the 14 to 20
  subjects of a class all differ and a subject keeps one colour wherever it
  sits in the week. The class's own (bundled) timetable anchors the wheel:
  its subjects keep their slots through edits, and a subject the user types
  in takes a free one (which can change when the free slots do: another
  typed-in subject, or a class subject cleared everywhere or put back). Past
  22 subjects the wheel widens and every colour moves once. With no class,
  before the timetables load, or when they no longer include the class,
  every subject is placed by name alone. A subject's colour holds within one
  timetable only: in another class it can be quite another colour, wherever
  the names placed before it pushed it. The user's own colour for a slot (one of
  the seven in `cell-colors.ts`, each a soft fill with a deep ink, 4.5:1 or
  more) wins; the picker calls the subject's colour 預設（依科目）. The Quasar
  fills are kept only to recognise imported colours.
- Loading/error: `Loading` / `Notice` blocks.

### 編輯課程 (/schedule-editor, modal)
- Header 取消 / 儲存.
- Section "科目": either `TextFieldRow` 科目, or (rotation on) 單週科目 /
  雙週科目; `ToggleRow` 單雙週輪替 (from phase 1 model).
- Section "備註": multiline `TextFieldRow`.
- Section "顏色": `PickerRow` with 預設（依科目） and the seven colours, each
  with a round dot in its hue before the name (預設's is the subject's own
  colour, a dashed ring for a 空堂; the seven are the system hues the
  swatches soften): on iOS a row each in the section, the chosen one checked,
  on Android a dropdown. Then a preview `Row` of the slot as 課表 will draw it
  once saved: the displayed week's subject (the coming week's at the weekend),
  in its colour on the timetable with the draft in place.

### 行事曆 (Todo)
- Header: ‹ › (previous and next month) then a gap and 今天 on the left; the
  `+` menu (新增待辦 / 新增活動) on the right; Android FAB 新增待辦. Subtitle
  `2026年10月 · 115 學年度第 1 學期`.
- A Section with the kit `MonthCalendar`. Days off listed in the 行事曆 are red
  with 假, the grade's exam days carry 考 (`CalendarCell.mark`, drawn instead
  of the dots); events are dots, todos squares. School events longer than a
  week dot only their first and last day. The grade filter (on by default;
  the setting is also in 設定) has one control, the calendar's footer, which
  reads both ways: `已隱藏 6 則只給高一、高三的活動。` with 全部顯示 while it hides
  something, `顯示所有年級的活動。` with 只顯示和高二有關的 while it is off and
  would hide something, nothing otherwise.
- A Section titled with the selected day (`10月7日 星期三 · 今天`): events as
  `Row`s (square swatch, title, `學校 · 學務處 · 全天` or the category and the
  days; school events show 暫定/約略 and have no chevron; user events open the
  editor; actions 編輯/刪除) and todos as `CheckRow`s (`待辦 · 作業`). Empty →
  `TextBlock secondary` 這一天沒有活動或待辦。
- Checking a todo off is reversible: it stays listed, checked, with
  `已完成 · 作業`, until the end of that local day (`Todo.completedAt`,
  `todo-state.ts`), so a mis-tap is undone by tapping again; the next day it
  is hidden and pruned. Open todos list before completed ones; 接下來, the
  calendar's squares and every count show open todos only. The same holds on
  今天's 今日 and in the 待辦 list.
- "接下來": what starts in the next two weeks after the selected day (up to
  five), each with the date mark (`四` over `8`).
- `Row` 所有待辦 (`N 項`) → 待辦 (`/todo/list`, pushed): menu `PickerRow`
  顯示類別 (counts) and `ButtonRow` 管理待辦類別 (→ `/categories?kind=todo`);
  one Section per date group (title = date + weekday; overdue groups get
  footer 已過期); `CheckRow` per todo (tap edits; actions 刪除). Footer
  勾選待辦即完成並移除。

### 待辦 / 活動 editors (modal)
- Header 取消 / 儲存 (disabled until valid).
- 待辦: Section `TextFieldRow` 待辦標題; Section `ToggleRow` 指定日期 +
  `DateRow` 日期; Section menu `PickerRow` 待辦類別 + `ButtonRow`
  管理待辦類別 (→ `/categories?kind=todo`); Section destructive 刪除待辦.
- 活動: Section 活動標題; Section `DateRow` 起始日期 / 結束日期 (min =
  start; error `Notice` 結束日期不能早於起始日期。); Section 活動類別 picker
  + 管理活動類別 (→ `/categories?kind=event`); Section destructive 刪除活動.
  School events: read-only rows + footer 學校活動僅供查看，無法修改。

### 類別管理 (/categories?kind=todo|event, modal, new)
- Header 完成.
- Section "活動類別"/"待辦類別": `Row` per category (event: colour dot),
  actions 刪除 (with the same Alert copy; events keep ≥1 category).
- Section "新增類別": `TextFieldRow` 新類別名稱, (event) colour `PickerRow`, each colour with its dot
  + `TextFieldRow` 自訂色碼 (#RRGGBB), `ButtonRow` 新增類別. Footers keep the
  existing hints.

### 交通 (Transport)
- `/campus/transport` is a hub with three `Row`s, each pushing its own
  subpage: 附近交通 (`/campus/transport/nearby`), YouBike
  (`/campus/transport/youbike`) and 捷運 (`/campus/transport/metro`). The hub
  does not request location or fetch live transport data.
- Each subpage has a refresh icon (greyed while a refresh runs, with progress
  shown via `ListScreen.refreshing`) and pull-to-refresh. Live feeds poll
  about every 10 seconds only while the page using them is focused; opening
  a picker or leaving the page stops its polling. Pages share cached feeds.
- 附近交通: 尋找附近站點 / 重新定位 requests location on demand;
  shows the three nearest YouBike stations with availability and distance,
  plus the nearest Metro station with the same live arrivals, countdowns and
  crowding as followed stations. Nearby feeds start after location is obtained
  and run only while this page is focused; location is not tracked continuously.
- YouBike: header `+` and Android FAB 新增 YouBike 站點 open
  `/youbike-picker`. Section "YouBike 站點" (footer: 約每 10 秒更新 ·
  站點更新 HH:MM:SS): one `Row` per followed station: title nickname, subtitle `城市 · 站名`,
  footer `MetricPills` 可借 N / 可還 N with availability colours, status
  text when loading/error/no data; actions 修改暱稱 (→ `/youbike-rename`) and
  移除站點 (destructive). Empty → `EmptyState` 尚未加入站點… with action.
  Only the followed stations' cities are fetched on this page.
- 捷運: header `+` and Android FAB 新增捷運車站 open `/metro-picker`.
  Section "捷運車站" (footer: crowding legend + 到站資訊更新 time): per
  station a `Row` header (title station, subtitle line names with line-colour dots)
  followed by one `Row` per train: title `往 X`, detail countdown, leading
  line-colour dot, footer `CrowdBar` (accessibility summary); actions 移除車站.
  Not configured → `Notice` 捷運即時到站資訊暫未啟用。你仍可管理常用車站。
  Live arrivals and crowding are fetched only when at least one station is followed.
- `/youbike-picker` (modal): Header 完成. Segmented 搜尋站點 / 附近九站;
  search mode: segmented 城市 + `Stack.SearchBar` (搜尋站名或行政區); result
  `Row`s (title, area subtitle, `MetricPills`, trailing 加入 / 已加入 via
  `toggle` or checkmark accessory, tap adds). Nearby mode: `Embedded` map
  (existing `StationMap`) + numbered result rows with distance.
- `/metro-picker` (modal): Header 完成. Segmented line picker (BL/BR/R/G/O/Y…
  as today) + `Stack.SearchBar`; station `Row`s with checkmark when added;
  tap toggles add (removal stays on the 捷運 subpage).
- `/youbike-rename?city&sna` (modal): `TextFieldRow` 暱稱, Header 取消/儲存.

### 美食 (Food)
- The tab holds two screens switched by the segmented 熱食部 / 附近 in the
  header (`src/features/food/tab.tsx`); 熱食部 is first. Each keeps its own
  header actions and search. Links pass `view` (`menu` / `nearby`) and, for
  the menu, `date`. Below: 附近.
- Header: the switch and 隨機選擇 (dice). `Stack.SearchBar`
  搜尋餐廳或綽號，例如「林乾」. Subtitle `附近 · 12:14 · 86 間營業中`.
- `FilterChips` 營業中 / 我的最愛 (both platforms), then the `Embedded`
  `RestaurantMap` card (≈ 40% of the screen height) where maps are available.
- List: Section `由近到遠` (detail 距離從學校算起): `Row` per restaurant —
  title name, nickname or branch beside it (`titleAside`), subtitle with the
  status dot `營業中 · 至 13:30 · 140 m` (快打烊 · 13:00, 快開門 · 17:00,
  休息中 · 明天 06:00; `statusLine`), the favourite heart as a trailing button
  (red when on), tap → `/restaurant?name=`. Nearest first, straight-line from
  the east gate (`CK_COORDINATE`).
- `/restaurant?name=` (modal): Section header block (name, status), Section
  actions (加入/移除最愛, 在地圖開啟位置, 餐廳網站), Section "營業時間": `Row`
  per day (title 星期一, detail hours; today emphasized with badge 今天).
  Random choice opens this route for the chosen restaurant.

### 校網 (News)
- Header: menu 已讀所有訊息 / 恢復已讀訊息 / 重新整理. `Stack.SearchBar`
  搜尋消息.
- Section (no title): segmented 未讀 / 已釘選 / 已讀 / 全部.
- Section `{n} 則消息` (footer 最後更新：…): `Row` per item: title (3 lines),
  subtitle timestamp, overline 已釘選 when pinned, `toggle` pin, tap opens the
  article (external accessory), actions 開啟公告 / 分享 (iOS `ShareLink` not
  needed — use `Share.share`) / 釘選.
- "顯示更多" `ButtonRow`. Errors → `Notice` with 重試.
- 重新整理 / 重試 progress is a labelled `Loading` row in the status section
  (in place of the notice), not `ListScreen.refreshing`, so there is one
  indicator, not two.

### 熱食部 (Menu, inside 美食)
- Header: the 熱食部 / 附近 switch; ‹ › then a gap and 本週 on the left (iOS)
  or in a menu beside the switch (Android, where the top app bar has no room
  for both). Subtitle `熱食部 · 10月5日–9日`.
- `DayStrip` of the week (days off from 行事曆 marked 放假). The default is
  today, or Monday at weekends; 本週 restores that selection. Week paging
  announces the range for screen readers.
- The menu starts close below the strip (`Section tight`: 12pt on iOS17+,
  normal 16dp spacing on Android), without a repeated date/count header.
- A week without `menus/<Monday>.json` shows a paper card (`#F8F9FA`).
  `Embedded fit="screen"` measures its resting top and the visible list's
  bottom above the tab bar, fitting the whole picture into that space.
  Known 420×1000 template images (including proportional larger renders)
  show rows 120–758: all eight dishes, without the repeated date band or
  blank tail. Other image shapes display whole. The card centres the picture
  on matching paper; dark mode dims both together by 20%, and Android light
  mode adds a 1dp separator outline.
- The whole loaded card opens the original through `openWebsite` (native
  in-app browser with zoom). It is one native button with the spoken date,
  image label and hint; the hosted picture takes no touches or accessibility
  focus. Loading uses the same card frame, paper, spinner and busy label.
  There is no separate browser row in picture mode.
- Picture text keeps a minimum height of
  `ceil(638 × max(11, 12 × fontScale) / 28)`, capped at 638pt/dp. If the room
  is smaller, or an accessibility text size is selected, the full-width
  picture scrolls rather than shrinking further. The resting position is
  latched so ordinary scrolling and pull-to-refresh do not resize it.
- Once the week's JSON is available, two tight cards show native `Row`s:
  rice dishes 1–5, then noodles and sets 6–8. Each has its 項次 `index` mark,
  dish name and prominent price; the first row also reads the date and dish
  count. `ButtonRow` 查看原始菜單圖片 follows. The small SE can scroll this
  native list; ordinary larger portrait phones show all eight dishes.
- A day without dishes shows 這天沒有菜單 or the calendar's day-off name.
  In picture mode only a named calendar holiday suppresses the image request;
  inferred term breaks do not hide historical menus. A day off offers the
  next school day's menu. Failure shows 這一天的菜單尚未公布… with
  重新讀取菜單. A JSON404 immediately falls back to the picture; pull refresh
  reloads whichever is shown and retains the old picture while loading.

### 校園 (Campus)
- Header: search (opens 校網, which has the search bar).
- Section "校網" (prominent, `N 則未讀` badge, 全部 → 校網): the three newest
  unread announcements, then pinned ones: unread with a navy dot and a bold
  title, the title's leading 【轉知】-style labels as tags (`newsTags`),
  subtitle `10月8日 · 最新消息` (`· 已釘選`), opening the article. A failed
  feed says so in the footer with 重試. Polls like 校網 while focused.
- Section "交通": `Row` YouBike 與捷運 with the first followed stations'
  numbers (`建中東側門 借 7 · 還 41`; counts until loaded) → 交通.
- Section "學生福利": `Row`s 建北特約 (合作店家優惠), 校慶紀念品. Section "工具":
  筆記 (`N 本筆記`), 建中卷王, 學分保衛計算機 (`plus.forwardslash.minus` / `calculate`), 約開會,
  選擇障礙小幫手. All prominent headers.

### 筆記 (Notes)
Handwritten class notes. Everything round the page is native; the page itself
is a canvas in a WebView (`src/features/notes/engine/`, bundled by
`yarn build:notes` into `assets/notes/`), because ink needs its own drawing
surface. React Native keeps the notes and their files; the canvas only asks for
pages and reports edits.

- Library (`/campus/notes`): header search, 使用教學 and a 新增 menu (新筆記 /
  匯入 PDF 講義 / 新增科目 / 輸入分享代碼); Android FAB 新筆記. During a lesson,
  Section "現在這節課" starts a note in that subject. Row 同學的公開筆記, then Section "科目" (hidden while
  searching), then every note: its cover, name, `數學 · 3 頁 · 今天 10:15`, a pin
  toggle; actions 名稱與科目 / 封面 / 匯出 PDF / 分享給同學 / 刪除; `公開中` while it is
  public, `分享中` while a code works, and `小明 · CC BY-NC-ND 4.0` on a copy of
  someone's public note. Pinned first, then last edited. Search covers names, folders and
  typed text, not handwriting.
- 科目: a note is in one, any the student likes. The menu offers 自己輸入 (up to 20
  characters), the timetable's subjects, the student's own, any in use, common
  high school subjects, and 其他. The library lists the timetable's subjects with
  notes, in the subject's colour and the timetable's order; then the student's
  own (新增科目, `/note-folder`, modal), and 其他 last. A row shows the count and
  the covers of its two latest notes and opens the subject
  (`/campus/notes/folder?name=`), where 新筆記 and 匯入 PDF start in it. Any can be
  renamed or deleted, which changes the notes and not 課表; deleting one moves its
  notes to 其他. The interface never says 資料夾 (the code calls them folders).
- 使用教學 (`/note-guide`, modal, in the library's header and a note's 更多 menu):
  what each function does and where it is, by the icon it has. The library has a
  row to it, 第一次用筆記？, until it has been opened. The list's footer says how
  to reach a note's actions (long press on iOS, ⋮ on Android).
- Previews: every list of notes (library, folder, 最近刪除, 分享給同學, 同學的公開筆記) shows the
  note's cover in Row's `image` (48 × 68 pt), or the subject's mark until it is
  drawn. `note-covers.tsx` draws covers with the editor's canvas, out of sight,
  when a list comes on screen and a note has changed.
- 封面 (`/note-cover`, modal, also in the note's 更多 menu): 第一頁 (the default,
  which follows the page), four designs with the note's name and folder (標籤,
  橫帶, 斜紋, 圓點) in eight colours, each at least 4.5:1 on white, or a photo. A
  cover is only for the lists: not a page, not in the PDF, not in a shared copy.
  A public note is listed with it.
- 最近刪除 (pushed, only while it holds something): 復原 / 永久刪除; a note is
  removed for good after 30 days.
- 名稱與科目 (`/note-editor`, modal): name, subject, paper (橫線, 方格, 點陣, 空白,
  康乃爾筆記, 錯題本, 單字表, 作文稿紙) and its colour (white, cream, dark). Papers
  are chosen from pictures in the colour picked (`picture-grid.tsx`): four to a
  row, eight on a tablet, two at large text sizes. Lined, grid and dotted paper
  are shown close up and all are printed heavier, or a thumbnail looks blank. A
  paper chosen here is for new pages; one page's is changed at 這一頁的紙張
  (`/note-paper`, modal), where a tap applies it.
- 作文稿紙 follows the GSAT 國寫 answer sheet (大考中心, 115): A3 on its side, 38
  columns of 22 one-centimetre squares, 第一大題 and 第二大題 on every other sheet.
  It says 練習 in place of the year and does not name 大考中心. Its thumbnail and
  cover show the right half, where the writing starts. Sheets made before this
  are upright and keep their old grid, so the writing on them still fits it.
- A note (`/note`, full screen, no swipe to dismiss as it would fight the pen):
  header 關閉, 復原, 重做, a 分享 menu (匯出 PDF, 分享給同學) and a 更多 menu
  (加一頁, this page's actions and paper, tapes, 名稱與科目, 封面, 使用教學). Pages scroll vertically with a page
  counter; 加一頁 is also a + button under the last page.
- Tools (`toolbar.tsx`): 筆, 螢光筆, 橡皮擦, 選取, 打字, 遮字膠帶, 圖形, 加入照片 and, after a
  divider, the 用手指寫字 switch, with a
  second row for the settings of the tool in hand or the actions on a selection.
  At the bottom on phones; under the header from 700 pt wide. The row
  scrolls sideways when it does not fit; the pen's sizes and colours come before
  its kind, so they are on screen on a small phone. The tools
  are icons with a caption of one or two characters; their settings are icons,
  dots and colours only, with the words as accessibility labels, but for 圖形, which are named. The first time
  a tool is in hand, a line over the page says what it is for (`tools.ts`), and
  changing the kind of pen or eraser names it. A chevron at the end of the
  settings row hides both rows for a larger page, and a 工具 button with the tool
  still in hand takes their corner to bring them back (bottom right on phones,
  top right on tablets). Each note opens with the tools shown. The actions on a selection are greyed until there is
  one. Every target is at least 40 × 44 pt from 360 pt wide.
- A stylus always writes. The first time one is used, fingers scroll instead of
  drawing (用手指寫字 turns that back on; its icon is tinted when on and crossed out when
  off, and a line over the page says what a finger now does). Two fingers always scroll and zoom.
- A double-tap on an Apple Pencil (`modules/pencil-tap`, iOS only) switches to
  橡皮擦, and again back to the tool before it, with a light haptic. It does
  nothing when iPadOS Settings has double-tap off or running a shortcut.
- Holding still at the end of a stroke straightens a line, ellipse or polygon,
  with a light haptic. Tape covers an answer; a tap lifts it, and lifting is not
  an edit.
- 圖形 draws an exact figure by dragging, and a tap places one of a common size.
  The toolbar has the last six used, each with a small picture; 全部, or 圖形
  again, opens a large box over the page (`figure-box.tsx`; down from the toolbar
  on tablets, up from it on phones) with all of them as pictures, three to a line
  with their names under them, one school subject at a time so that only its
  pictures are drawn, and a search box over every subject, which also knows other
  names students use, such as 單狹縫干涉 (`ALSO` in `engine/figures.ts`). Holding
  a picture, or its 放大看 action in VoiceOver, shows it large (`/note-figure`,
  modal) with 畫這個圖形. The figures are in `engine/figure-catalog.ts`, their
  lines in `engine/figures-by-subject`. Biology is drawn as in a textbook, with
  finer lines (`weight`), not as icons. Letters in a figure, such as an ammeter's
  A, are lines too. A right triangle
  has its right angle where the drag began, so the direction sets which way it
  faces; braces, curves and others without symmetry are mirrored likewise.
  Arrows, the number line, the timeline and the parts of a circuit run from end
  to end at any angle. The lines of a figure are selected, moved and erased as one.
- Every ink colour is at least 3:1 on all three papers (tested). Black ink turns
  white on dark paper; a dark note is exported on white paper.
- 分享給同學 (`/note-share`, modal) has a switch, 公開給所有建中學生, and the
  share code. Turning the switch on asks the student to agree to CC BY-NC-ND 4.0
  and says who sees what, and to publish only their own work (naming the PDF
  when one was imported); it then uploads a copy. 用最新內容更新 replaces it, and
  turning the switch off deletes it. Up to 10 at a time, 180 days each. Deleting
  the note takes it down.
- 同學的公開筆記 (`/campus/notes/public`): a segmented 大家的 / 我公開的 and, for
  大家的, the same 科目 menu (全部科目 first; a typed one is looked up with 找這個科目), then the notes, newest first, 20 at a time: cover, title,
  `小明 · CC BY-NC-ND 4.0`, `高二 · 數學 · 3 頁 · 今天 10:15`; actions 授權條款 /
  不看這位同學的筆記 / 檢舉, or 取消公開 on one's own.
- A public note (`/note-public`, full screen) opens on the editor's canvas,
  read-only: scrolling, zooming and lifting tapes. 存到我的筆記 in the header
  adds a copy to write on. The author and licence stay under the page and link to
  the licence. A copy cannot be published or shared by code, as the licence does
  not cover changed versions, and its PDF has the author and licence in the title.
  A note received by code cannot be published either.
- To keep the server cheap, a public note is at most 6.4 MB, the list is kept for
  five minutes, and covers already on the phone are not downloaded again.
- 檢舉 (`/note-report`, modal): a reason, an optional 200 characters, and a
  switch to hide the author too. Three students' reports hide a note from
  everyone but its author until an admin looks (CK-App-Admin
  `firebase/students/README.md`).
- 產生分享代碼 uploads a copy and shows its
  6-character code, with 傳給同學 (the system share sheet), 複製, 用最新內容重新分享
  (a new code) and 停止分享. A code works for 30 days, up to 10 notes at a time;
  deleting the note stops it. 輸入分享代碼 (`/note-receive`, modal) adds the copy
  to the classmate's own notes and opens it; later edits are not passed on.
- All of these need a verified 建中 student (`student-gate.tsx`): the same account as
  建中卷王 and 約開會, verified over the sheet at `/verify-student`. The server
  checks it (CK-App-Admin `firebase/students` and `firestore.rules`).
- Writing needs one too (`writer.ts`): new notes, 匯入 PDF, 科目, 封面, 紙張 and any
  edit. Only the app checks this, as notes never leave the phone. A phone that was a
  student's keeps writing without a connection, until the server says it is signed
  out; a screen already open can be finished. Anyone else sees the way to verify in
  place of an empty library. After signing out the notes stay: the library shows them
  under a verify row, they open read-only with the way to verify in place of the
  tools, and can be exported, deleted and put back.
- A shared note holds about 14 MB of pictures at most; a larger one is refused
  with a pointer to 匯出 PDF. What arrives is checked field by field
  (`share-bundle.ts`).
- PDF import takes the first 100 pages of a file up to 60 MB and keeps each as
  an image. Exported PDFs are images too, so their text cannot be selected.

### 學分保衛計算機 (Credit)
- Section "目前成績": `TextFieldRow`s 第一次定期考, 第二次定期考, 平時成績
  (`keyboard: 'decimal'`, placeholder 0 到 100); footer the weighting
  (20% / 20% / 40% / 20%, 60 分及格), or which field is not a 0–100 score.
- Once all three are valid, Section "第三次定期考": a large `TextBlock`
  (至少要考 57.4 分 / 考 0 分也會及格; when even 100 is not enough, 補考見 if
  that best grade is 40 to under 60, with the score that keeps it at 40, or
  重補修見 under 40) and a secondary one with the points earned so far.
  Updates as the student types; no button. The needed scores are rounded up
  and the points earned down (`src/features/credit/model.ts`).

### 建北特約 (Promo), 選擇障礙小幫手 (Help), 關於 (About), 設定 (Settings)
- Promo: Section "建北特約" `TextBlock`s; Section "尋找特約店家" link `Row`s with
  `storefront`/`mappin` symbols and external accessory.
- Help: Section `TextFieldRow` multiline 選項 + footer hint; `ButtonRow
  prominent` 幫我選 / 再選一次; result Section "就選這個" with a large
  `TextBlock`.
- About: Section app identity (`Row` CK APP / 你的校園助理, detail 版本 x.y.z);
  Section "關於這個 APP" `TextBlock`s; Section "聯絡我們" link rows (mail,
  Instagram, web symbols, external accessory).
- Settings (sheet; header ✓ on iOS, close icon on Android): Section
  "我的班級" menu `PickerRow` 班級 (confirm Alert + revert; 尚未選擇 and no
  confirmation while no class is set; footer 換班級會載入那一班的課表。); Section 「今天」顯示 with `ToggleRow`s 今日待辦與活動,
  午餐, 回家, 釘選的校網消息 (footer: the 現在 card always shows); Section
  "行事曆" `ToggleRow` 只顯示和高X有關的學校活動; Section "資料" destructive
  `ButtonRow` 重設個人資料與設定 + footer (the reset closes every sheet and returns to 你是哪一班？, as on a new install); Section
  with `Row` 關於 CK APP (detail: the version) → 關於. iOS switches are the
  system green, as in Settings.

### Onboarding (/welcome)
- Shown once on a new install, full screen, before 今天: a few steps in a
  stack of their own (`src/app/welcome/`), so each slides in the platform's
  way and back returns to the step before. The bar has no title, only back
  and 略過 (every step but the last), which goes straight to 今天. Each step
  is a `ListScreen` whose subtitle counts the steps (`第 2 步，共 4 步`),
  then a `TextBlock size="title"` and a compact secondary paragraph
  (`size="small"`). The steps
  (`src/features/welcome/steps.ts`), fixed when the tour opens:
  1. 歡迎使用 CK APP: the CK APP logo over the title (`brandMark`, this
     step only), then 五個分頁, a `Row` per tab (`TABS`) with its tab-bar symbol
     and a line on what it is for, and a prominent 下一步.
  2. 你是哪一班？: a line on what the class is for and that it stays on the
     phone, segmented 高一 / 高二 / 高三, the grade's classes as a
     `ChoiceGrid`, a prominent 下一步 (enabled once a class is chosen; loads
     its timetable) and 先跳過，之後再選.
  3. 要接收公告通知嗎？, only where push works (not the simulator, Expo Go or
     a build without Firebase) and no choice has been made (after 重設個人資料
     與設定 it is not asked again): what the notifications are for and that
     the system asks next, a prominent 開啟通知 (the system dialog; allowed,
     it registers in the background, refused, it is turned off) and 暫時不要
     (turned off). While the tour is up the automatic first-launch prompt
     waits; skipped, it shows over 今天 as before.
  4. 準備好了: the class chosen (or that it can be chosen later), then 小技巧:
     更改班級與設定 (the class button on 今天), 加入主畫面小工具 (iOS only),
     問題與建議 (關於 CK APP), and a prominent 開始使用.
- Finished or skipped, `settings.welcomed` is set and 今天 opens. Skipping
  the class leaves it empty (`DEFAULT_CLASS` is ""): 今天's card then says
  選擇班級 and its chip 班級, 課表's empty state offers 選擇班級, and 設定's 班級
  picker shows 尚未選擇 until one is picked (the first pick needs no
  confirmation). No class is ever assumed. The legacy import landing with
  the previous app's class while the tour is up ends it, as if answered.

### 紀念品 (Souvenir)
- Keeps the WebView (it is a website). Failure → kit `EmptyState` 目前無法載入
  紀念品商店。 with 重試 and 在瀏覽器開啟 actions; header button 在瀏覽器開啟.

### Widgets (iOS)
- The 現在 widget (`src/widgets/`, expo-widgets): Home Screen small and medium
  on the navy (eyebrow, subject, the bell rail with ▼, a live countdown
  `22:56 後下課` in the timer style; the medium one lists the rest of the day,
  `英語文 11:10 · 午餐 12:00 · 地理 · 連堂 13:00`), Lock Screen rectangular
  (▼, period and subject, countdown, next) and inline in the system's
  monochrome. The rail's kinds differ by shape, not only by colour: a lesson
  is a 4 pt bar, a 空堂 a 2 pt bar, lunch a short dash; passed bars are white,
  the rest 45% white (3.5:1 on the navy). The
  layout is a `'widget'` function (Babel turns it into source text that the
  extension runs with @expo/ui's SwiftUI views as globals).
- The 課表 widget (Home Screen small, medium and large, on the system
  background): the day's periods from its first lesson to its last, today
  until the last lesson ends and then the next school day (`今天 星期三`,
  `明天 星期四`, `10/12 星期一`). Small and medium put the morning beside the
  afternoon (medium with each start time); large lists one row per period with
  its times, and lunch. The period in session sits on the tinted fill
  (`tintContainer`), those over are tertiary, a 空堂 secondary. An exam day
  shows the exam instead (`第1次定期考 第1天`). Opens 課表.
- The 熱食部 widget (small, medium and large): the day's dishes from the Data
  repo's week file (`menus/<Monday>.json`), today's until lunch is over (the
  first bell after the long gap, else 13:00) and then the next school day's,
  as 今天's 午餐 row picks it. Small lists five names and `還有 3 道`; medium
  the rice dishes beside the rest, with prices; large the printed list with
  項次 and prices in the tint, ruled under the rice dishes. For a day whose
  week has no file (so far, every week: the Data repo publishes only images)
  it shows the day's printed menu instead: the app downloads
  `menus/<Monday>_<n>.png`, crops it with expo-image-manipulator to the dish
  rows (no date band, no blank tail) and saves the pieces in the App Group
  folder, since the extension can only read files (`menu-photo.ts`,
  `save-menu-photos.ts`). Small shows rows 1–4, medium rows 1–4 beside 5–8,
  large all eight, each fitted and with rounded corners; an image that is not
  the printed template is shown whole. Each day is fetched at most every six
  hours (a failure waits 30 minutes), and days the widget no longer shows are
  deleted. A day without either says `點一下查看菜單`. Opens 熱食部 on that
  day.
- At launch, the app registers every layout before onboarding or timetable
  loading. An empty installation gets a snapshot for the widget gallery (現在:
  選擇班級 / 打開 App 選擇班級; 課表: 打開 App 選擇班級; 熱食部: 打開 App
  查看菜單); an existing saved timeline is preserved. WidgetKit's empty-props
  placeholder uses the same fallback.
- 今天 writes the timelines whenever its inputs change and once a day, so the
  widgets follow the school day without the app open: 現在 the next 36 hours,
  one entry per bell and midnight (`now-timeline.ts`); 課表 the next four
  days, one per bell and midnight (`schedule-timeline.ts`), enough to carry
  a Friday afternoon to Monday; 熱食部 the next seven days, one at each
  lunch's end and midnight (`menu-timeline.ts`), fetching this week's file
  and, near the weekend, the next. All unit-tested, and the layouts are
  evaluated in tests as the extension runs them (`widget-layouts.test.ts`).
- Included by default at prebuild: all three widgets share one extension
  (`org.capacitor.quasar.ckapp.ExpoWidgetsTarget`) and the App Group
  `group.org.capacitor.quasar.ckapp`. Both the app and extension identifiers
  must have that App Group registered in the Apple Developer account. Release
  signing validates and uses a separate distribution profile for each target
  (`BUILD_PROVISION_PROFILE_BASE64` and `BUILD_WIDGET_PROVISION_PROFILE_BASE64`).
  `ENABLE_WIDGETS=0` opts out locally when the signing setup lacks App Groups.
  Native regeneration and reinstallation are required to add the extension
  to an existing app; Metro reloads and Expo Go cannot install it.
- A Live Activity would need a push server to move from one period to the
  next while the app is closed, so there is none.

### Text sizes

On iOS every piece of text uses a system text style, never a fixed size (a
bare `font({ size })` in @expo/ui never scales); the one exception is the
64 pt decorative 倒三角 on the welcome screen. Android uses Material type
styles, plus a few small fixed sp sizes (the ▼, 放假 captions, the 56 sp
倒三角), which still follow the font scale. Geometry drawn around text (the rail's
offsets and ▼, the day circle, the grid's marker row) grows with the text
through `layoutScale` (src/ui/ios/helpers.ts) up to the layout's own
`dynamicTypeSize` cap, and layouts that cannot hold the accessibility sizes
(the week grid, the day strip, the calendar) cap there instead of truncating:
the grid drops the start times from its row labels and stacks 放假 under the
date, section headers stack their badge, detail and action, the 現在 card
stacks its pairs and drops the rail's labels. 課表 goes further and lists the
week at those sizes (`useAccessibilityTextSize`), so its text takes the size
chosen; on Android, whose grid text is not capped, a cell ends a name it
cannot fit in three lines with an ellipsis.

The 熱食部 picture fits the remaining viewport at ordinary text sizes with
a legibility floor that grows with font scale. At accessibility sizes it
keeps the full-width dish band and allows scrolling; its native dish list
uses the system's row text sizes.

## Verification

No simulator is available in CI-less development here, so every change must
pass `yarn typecheck`, `yarn lint`, `yarn test --runInBand`, and
`npx expo export --platform ios` / `--platform android` (Hermes bundles), and
every `@expo/ui` prop used must exist in `node_modules/@expo/ui/build/**.d.ts`.
On-device checks for both platforms remain required before release
(`docs/native-rewrite-progress.md`).
