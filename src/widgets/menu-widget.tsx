// The 熱食部 widget: the day's dishes, drawn by the widget extension from the
// timeline the app writes (./menu-timeline.ts). Small: the dishes' names.
// Medium: the rice dishes and the rest side by side, with prices. Large: the
// printed menu's list, 項次 and price, ruled under the rice dishes. Without
// the week's dishes as data it shows the day's printed menu, which the app cut
// and saved for it (./menu-photo.ts): rows 1–4 (small), rows 1–4 beside 5–8
// (medium), all eight (large). Without that either it says so and opens
// 熱食部. The layout is a 'widget' function: Babel turns it into
// source text that the extension runs with @expo/ui's SwiftUI views and
// modifiers as globals, so it may use those and its arguments only (colours
// are written out, from theme/use-palette.ios.ts, for that reason).
import { HStack, Image, Rectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  aspectRatio,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  resizable,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type Widget, type WidgetEnvironment } from 'expo-widgets';

import type { MenuWidgetProps } from './menu-timeline';

function MenuWidgetLayout(props: MenuWidgetProps, environment: WidgetEnvironment) {
  'widget';
  // WidgetKit asks for a placeholder with empty props before reading a timeline.
  if (!props.title) {
    props = { title: '熱食部', message: '打開 App 查看菜單' };
  }
  const dark = environment.colorScheme === 'dark';
  // The palette's tint and the system widget background.
  const tint = dark ? '#8EAEFF' : '#03328D';
  const canvas = dark ? '#1C1C1E' : '#FFFFFF';
  const primary = foregroundStyle({ type: 'hierarchical', style: 'primary' });
  const secondary = foregroundStyle({ type: 'hierarchical', style: 'secondary' });
  const rule = foregroundStyle({ type: 'hierarchical', style: 'quaternary' });
  const family = environment.widgetFamily;
  const small = family === 'systemSmall';
  const large = family === 'systemLarge' || family === 'systemExtraLarge';
  const open = widgetURL(props.date ? `ckapp:///food?view=menu&date=${props.date}` : 'ckapp:///food?view=menu');
  const groups = props.groups ?? [];
  const dishes = groups.flat();

  // The title in the tint; medium and large lead with the widget's name.
  const header = (
    <HStack spacing={6}>
      {small ? null : (
        <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), primary, lineLimit(1)]}>熱食部</Text>
      )}
      <Text modifiers={[font({ textStyle: 'subheadline', weight: 'semibold' }), foregroundStyle(tint), lineLimit(1), minimumScaleFactor(0.8)]}>
        {props.title}
      </Text>
      <Spacer />
    </HStack>
  );

  const photo = props.photo;
  if (dishes.length === 0 && photo) {
    // The template's pieces where there are any; otherwise the whole image.
    let pieces = [photo.band];
    if (!large && photo.top) pieces = small || !photo.bottom ? [photo.top] : [photo.top, photo.bottom];
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(canvas, 'widget'), open]}>
        {header}
        <HStack spacing={8} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity })]}>
          {pieces.map((uri) => (
            <Image
              key={uri}
              uiImage={uri}
              modifiers={[
                resizable(),
                aspectRatio({ contentMode: 'fit' }),
                clipShape('roundedRectangle', 6),
                accessibilityLabel(`${props.title}的菜單圖片`),
              ]}
            />
          ))}
        </HStack>
      </VStack>
    );
  }

  if (dishes.length === 0) {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[containerBackground(canvas, 'widget'), open]}>
        {header}
        <Text modifiers={[font({ textStyle: large ? 'title3' : 'headline' }), primary, lineLimit(3), minimumScaleFactor(0.7)]}>
          {props.message ?? ''}
        </Text>
        <Spacer />
      </VStack>
    );
  }

  if (small) {
    // As many names as fit the square, then how many more there are.
    const shown = dishes.slice(0, 5);
    return (
      <VStack alignment="leading" spacing={2} modifiers={[containerBackground(canvas, 'widget'), open]}>
        {header}
        {shown.map((dish) => (
          <Text key={`${dish.number}`} modifiers={[font({ textStyle: 'footnote' }), primary, lineLimit(1), minimumScaleFactor(0.75)]}>
            {dish.name}
          </Text>
        ))}
        {dishes.length > shown.length ? (
          <Text modifiers={[font({ textStyle: 'caption2' }), secondary]}>{`還有 ${dishes.length - shown.length} 道`}</Text>
        ) : null}
        <Spacer />
      </VStack>
    );
  }

  if (large) {
    return (
      <VStack alignment="leading" spacing={5} modifiers={[containerBackground(canvas, 'widget'), open]}>
        {header}
        {groups.map((group, index) => (
          <VStack key={`${index}`} alignment="leading" spacing={5}>
            <Rectangle modifiers={[rule, frame({ height: 0.5 })]} />
            {group.slice(0, 8).map((dish) => (
              <HStack key={`${dish.number}`} spacing={6}>
                <Text modifiers={[font({ textStyle: 'callout' }), monospacedDigit(), secondary, frame({ minWidth: 22, alignment: 'leading' })]}>
                  {`${dish.number}.`}
                </Text>
                <Text modifiers={[font({ textStyle: 'callout' }), primary, lineLimit(1), minimumScaleFactor(0.75)]}>{dish.name}</Text>
                <Spacer />
                <Text modifiers={[font({ textStyle: 'callout', weight: 'semibold' }), monospacedDigit(), foregroundStyle(tint), lineLimit(1)]}>
                  {dish.price}
                </Text>
              </HStack>
            ))}
          </VStack>
        ))}
        <Spacer />
      </VStack>
    );
  }

  // Medium: the rice dishes beside the rest, five rows at most each.
  const columns = groups.length > 1 ? groups.slice(0, 2) : [dishes.slice(0, 5), dishes.slice(5, 10)].filter((column) => column.length > 0);
  return (
    <VStack alignment="leading" spacing={6} modifiers={[containerBackground(canvas, 'widget'), open]}>
      {header}
      <HStack alignment="top" spacing={14}>
        {columns.map((column, index) => (
          <VStack key={`${index}`} alignment="leading" spacing={3} modifiers={[frame({ maxWidth: Infinity, alignment: 'topLeading' })]}>
            {column.slice(0, 5).map((dish) => (
              <HStack key={`${dish.number}`} spacing={4}>
                <Text modifiers={[font({ textStyle: 'footnote' }), primary, lineLimit(1), minimumScaleFactor(0.7)]}>{dish.name}</Text>
                <Spacer />
                <Text modifiers={[font({ textStyle: 'caption' }), monospacedDigit(), secondary, lineLimit(1)]}>{dish.price}</Text>
              </HStack>
            ))}
          </VStack>
        ))}
      </HStack>
      <Spacer />
    </VStack>
  );
}

let widget: Widget<MenuWidgetProps> | null = null;

/** The 熱食部 widget's handle, created on first use (only in builds with the widget extension). */
export function menuWidget(): Widget<MenuWidgetProps> {
  widget ??= createWidget<MenuWidgetProps>('MenuWidget', MenuWidgetLayout);
  return widget;
}
