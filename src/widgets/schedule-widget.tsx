// The 課表 widget: the user's periods on the day that matters, drawn by the
// widget extension from the timeline the app writes (./schedule-timeline.ts).
// Small: the day's lessons in two columns, morning and afternoon. Medium: the
// same with each one's start. Large: one row per period with its times, and
// lunch. The period in session sits on the app's tinted fill; those over are
// dimmed. The layout is a 'widget' function: Babel turns it into source text
// that the extension runs with @expo/ui's SwiftUI views and modifiers as
// globals, so it may use those and its arguments only (colours are written
// out, from theme/use-palette.ios.ts, for that reason).
import { HStack, Rectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  padding,
  shapes,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type Widget, type WidgetEnvironment } from 'expo-widgets';

import type { ScheduleWidgetProps, ScheduleWidgetRow } from './schedule-timeline';

function ScheduleWidgetLayout(props: ScheduleWidgetProps, environment: WidgetEnvironment) {
  'widget';
  // WidgetKit asks for a placeholder with empty props before reading a timeline.
  if (!props.title) {
    props = { title: '課表', message: '打開 App 選擇班級' };
  }
  const dark = environment.colorScheme === 'dark';
  // The palette's tint, tintContainer and onTintContainer, and the system widget background.
  const tint = dark ? '#8EAEFF' : '#03328D';
  const fill = dark ? '#1B2A4A' : '#E6ECFA';
  const onFill = dark ? '#D7E2FF' : '#0B2A6B';
  const canvas = dark ? '#1C1C1E' : '#FFFFFF';
  const primary = foregroundStyle({ type: 'hierarchical', style: 'primary' });
  const secondary = foregroundStyle({ type: 'hierarchical', style: 'secondary' });
  const tertiary = foregroundStyle({ type: 'hierarchical', style: 'tertiary' });
  const family = environment.widgetFamily;
  const small = family === 'systemSmall';
  const large = family === 'systemLarge' || family === 'systemExtraLarge';
  const rows = props.rows ?? [];

  // The title in the tint; medium and large lead with the widget's name.
  const header = (
    <HStack spacing={6}>
      {small ? null : (
        <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), primary, lineLimit(1)]}>課表</Text>
      )}
      <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle(tint), lineLimit(1), minimumScaleFactor(0.8)]}>
        {props.title}
      </Text>
      <Spacer />
    </HStack>
  );

  if (rows.length === 0) {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(canvas, 'widget'), widgetURL('ckapp:///schedule')]}>
        {header}
        <Text modifiers={[font({ textStyle: large ? 'title3' : 'headline' }), primary, lineLimit(3), minimumScaleFactor(0.7)]}>
          {props.message ?? ''}
        </Text>
        <Spacer />
      </VStack>
    );
  }

  // The period in session on the tinted fill; past ones dimmed; a 空堂 quieter than a lesson.
  const textStyle = (row: ScheduleWidgetRow) => {
    if (row.state === 'now') return foregroundStyle(onFill);
    if (row.state === 'past') return tertiary;
    return row.kind === 'lesson' ? primary : secondary;
  };
  const rowFill = (row: ScheduleWidgetRow) =>
    row.state === 'now' ? [background(fill, shapes.roundedRectangle({ cornerRadius: 5 }))] : [];

  if (large) {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[containerBackground(canvas, 'widget'), widgetURL('ckapp:///schedule')]}>
        {header}
        <Rectangle modifiers={[foregroundStyle({ type: 'hierarchical', style: 'quaternary' }), frame({ height: 0.5 })]} />
        {rows.map((row) => (
          <HStack key={`${row.period}-${row.start}`} spacing={8} modifiers={[padding({ horizontal: 6, vertical: 2 }), ...rowFill(row)]}>
            <Text modifiers={[font({ textStyle: 'callout', weight: 'semibold' }), row.state === 'now' ? foregroundStyle(onFill) : secondary, frame({ minWidth: 18, alignment: 'leading' })]}>
              {row.kind === 'lunch' ? '' : row.period}
            </Text>
            <Text modifiers={[font({ textStyle: 'callout', weight: row.state === 'now' ? 'semibold' : 'regular' }), textStyle(row), lineLimit(1), minimumScaleFactor(0.75)]}>
              {row.title}
            </Text>
            <Spacer />
            <Text modifiers={[font({ textStyle: 'footnote' }), monospacedDigit(), row.state === 'now' ? foregroundStyle(onFill) : secondary, lineLimit(1)]}>
              {`${row.start}–${row.end}`}
            </Text>
          </HStack>
        ))}
        <Spacer />
      </VStack>
    );
  }

  // Small and medium: morning and afternoon side by side, without lunch.
  const lunch = rows.findIndex((row) => row.kind === 'lunch');
  const periods = rows.filter((row) => row.kind !== 'lunch');
  const split = lunch > 0 ? lunch : Math.ceil(periods.length / 2);
  const columns = [periods.slice(0, split), periods.slice(split)].filter((column) => column.length > 0);
  const size = small ? 'caption' : 'footnote';

  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(canvas, 'widget'), widgetURL('ckapp:///schedule')]}>
      {header}
      <HStack alignment="top" spacing={small ? 4 : 10}>
        {columns.map((column, index) => (
          <VStack key={`${index}`} alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, alignment: 'topLeading' })]}>
            {column.map((row) => (
              <HStack key={`${row.period}-${row.start}`} spacing={4} modifiers={[padding({ horizontal: 3, vertical: 1 }), ...rowFill(row)]}>
                {small ? null : (
                  <Text modifiers={[font({ textStyle: size, weight: 'semibold' }), row.state === 'now' ? foregroundStyle(onFill) : secondary]}>
                    {row.period}
                  </Text>
                )}
                <Text modifiers={[font({ textStyle: size, weight: row.state === 'now' ? 'semibold' : 'regular' }), textStyle(row), lineLimit(1), minimumScaleFactor(0.7)]}>
                  {row.title}
                </Text>
                <Spacer />
                {small ? null : (
                  <Text modifiers={[font({ textStyle: 'caption2' }), monospacedDigit(), row.state === 'now' ? foregroundStyle(onFill) : secondary]}>
                    {row.start}
                  </Text>
                )}
              </HStack>
            ))}
          </VStack>
        ))}
      </HStack>
      <Spacer />
    </VStack>
  );
}

let widget: Widget<ScheduleWidgetProps> | null = null;

/** The 課表 widget's handle, created on first use (only in builds with the widget extension). */
export function scheduleWidget(): Widget<ScheduleWidgetProps> {
  widget ??= createWidget<ScheduleWidgetProps>('ScheduleWidget', ScheduleWidgetLayout);
  return widget;
}
