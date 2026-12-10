import {
  Button,
  ContentUnavailableView,
  Grid,
  HStack,
  Image,
  Label,
  Overlay,
  ProgressView,
  Rectangle,
  RNHostView,
  ScrollView,
  Spacer,
  Text,
  VStack,
  ZStack,
} from '@expo/ui/swift-ui';
import {
  accessibilityAddTraits,
  accessibilityElement,
  accessibilityHint,
  accessibilityHidden,
  accessibilityLabel,
  aspectRatio,
  background,
  buttonBorderShape,
  buttonStyle,
  contentShape,
  controlSize,
  disabled,
  font,
  foregroundStyle,
  frame,
  lineHeight,
  monospacedDigit,
  multilineTextAlignment,
  onGeometryChange,
  opacity,
  padding,
  shapes,
  textSelection,
  type ModifierConfig,
} from '@expo/ui/swift-ui/modifiers';
import { Image as ExpoImage } from 'expo-image';
import { useContext, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';

import { usePalette } from '@/theme/palette';

import { fitHeight, useRestTop, ViewportContext } from '../fit';
import { LOGO, LOGO_SIZE } from '../logo';
import type {
  ChoiceGridProps,
  EmbeddedProps,
  EmptyStateProps,
  FilterChipsProps,
  LoadingProps,
  NoticeProps,
  TextBlockProps,
  TileGridProps,
} from '../types';
import { NO_INSETS, primaryText, QUIET_FILL, secondaryText, useRowChrome } from './chrome';
import { chunk, iosMajorVersion, isAccessibilityTextSize, sf } from './helpers';

/** subheadline's size at the default text size, for `small`'s line height. */
const SMALL_POINTS = 15;
/** `small`'s lines: 1.25 × the type size, tighter than PingFang's own (about 1.35). */
const SMALL_LINE_HEIGHT = 1.25;

/**
 * Body text, a compact paragraph, a large bold line (e.g. the help screen's
 * pick) or a page title, optionally under the CK APP logo.
 */
export function TextBlock({
  text,
  secondary = false,
  size = 'body',
  brandMark = false,
  selectable = false,
  timer = false,
  tinted = false,
}: TextBlockProps) {
  const palette = usePalette();
  const chrome = useRowChrome();
  const { fontScale } = useWindowDimensions();
  const design = timer ? 'rounded' : undefined;
  const fonts = {
    small: font({ textStyle: 'subheadline', design }),
    body: font({ textStyle: 'body', design }),
    large: font({ textStyle: 'title2', weight: 'bold', design }),
    title: font({ textStyle: 'largeTitle', weight: 'bold', design }),
  };
  let color = secondary ? secondaryText : primaryText;
  if (tinted) color = foregroundStyle(palette.tint);
  const textView = (extra: ModifierConfig[]) => (
    <Text
      modifiers={[
        fonts[size],
        color,
        ...(timer ? [monospacedDigit()] : []),
        // iOS 26 and later; earlier versions keep the font's own spacing. At
        // the accessibility sizes, where RN's fontScale strays from
        // subheadline's own scale, the lines keep theirs too.
        ...(size === 'small' && !isAccessibilityTextSize(fontScale)
          ? [lineHeight(Math.round(SMALL_POINTS * SMALL_LINE_HEIGHT * fontScale))]
          : []),
        ...(size === 'title' ? [accessibilityAddTraits(['isHeader'])] : []),
        ...(selectable ? [textSelection(true)] : []),
        ...extra,
      ]}>
      {text}
    </Text>
  );
  if (!(brandMark && size === 'title')) return textView(chrome);
  return (
    <VStack alignment="leading" spacing={16} modifiers={[padding({ top: 8 }), ...chrome]}>
      {/* SwiftUI's Image reads only files, not bundled assets, so the logo
          is a React Native image hosted at a fixed frame, as Embedded does. */}
      <ZStack modifiers={[frame({ width: LOGO_SIZE.width, height: LOGO_SIZE.height }), accessibilityHidden(true)]}>
        <RNHostView>
          <View collapsable={false} style={{ flex: 1 }} pointerEvents="none">
            <ExpoImage source={LOGO} style={{ flex: 1 }} contentFit="contain" accessible={false} />
          </View>
        </RNHostView>
      </ZStack>
      {textView([])}
    </VStack>
  );
}

/** A spinner with its label, read as one element. */
export function Loading({ label }: LoadingProps) {
  const chrome = useRowChrome();
  return (
    <HStack spacing={10} modifiers={[accessibilityElement('combine'), ...chrome]}>
      <Spacer />
      <ProgressView />
      <Text modifiers={[secondaryText]}>{label}</Text>
      <Spacer />
    </HStack>
  );
}

/** A warning or information label with an optional bordered button under it. */
export function Notice({ tone, title, message, action }: NoticeProps) {
  const palette = usePalette();
  const chrome = useRowChrome();
  const error = tone === 'error';
  return (
    <VStack alignment="leading" spacing={10} modifiers={[padding({ vertical: 4 }), ...chrome]}>
      <Label
        modifiers={[accessibilityElement('combine')]}
        icon={
          <Image
            systemName={error ? 'exclamationmark.triangle.fill' : 'info.circle.fill'}
            modifiers={[foregroundStyle(error ? palette.danger : palette.tint)]}
          />
        }>
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ textStyle: 'headline' })]}>{title}</Text>
          {message ? <Text modifiers={[font({ textStyle: 'subheadline' }), secondaryText]}>{message}</Text> : null}
        </VStack>
      </Label>
      {action ? (
        <Button
          label={action.label}
          onPress={action.onPress}
          modifiers={[buttonStyle('bordered'), controlSize('small')]}
        />
      ) : null}
    </VStack>
  );
}

// ContentUnavailableView is iOS 17+; @expo/ui renders nothing below that.
const HAS_CONTENT_UNAVAILABLE_VIEW = iosMajorVersion(Platform.Version) >= 17;

/** An empty or failed state: symbol, title, description and up to two actions. */
export function EmptyState({ title, description, icon, action, secondaryAction }: EmptyStateProps) {
  const chrome = useRowChrome({ flushInPlain: true });
  const symbol = sf(icon) ?? 'questionmark.circle';
  return (
    <VStack spacing={12} modifiers={[frame({ maxWidth: Infinity }), padding({ vertical: 8 }), ...chrome]}>
      {HAS_CONTENT_UNAVAILABLE_VIEW ? (
        <ContentUnavailableView title={title} systemImage={symbol} description={description} />
      ) : (
        <VStack spacing={8} modifiers={[padding({ vertical: 16, horizontal: 16 }), accessibilityElement('combine')]}>
          <Image systemName={symbol} modifiers={[font({ textStyle: 'largeTitle' }), secondaryText]} />
          <Text modifiers={[font({ textStyle: 'title3', weight: 'bold' }), multilineTextAlignment('center')]}>
            {title}
          </Text>
          {description ? (
            <Text modifiers={[font({ textStyle: 'subheadline' }), secondaryText, multilineTextAlignment('center')]}>
              {description}
            </Text>
          ) : null}
        </VStack>
      )}
      {/* Styled buttons, not list-row buttons: two default-style buttons in
          one List row would both fire on any tap. */}
      {action ? (
        <Button label={action.label} onPress={action.onPress} modifiers={[buttonStyle('borderedProminent')]} />
      ) : null}
      {secondaryAction ? (
        <Button
          label={secondaryAction.label}
          onPress={secondaryAction.onPress}
          modifiers={[buttonStyle('borderless')]}
        />
      ) : null}
    </VStack>
  );
}

/** Capsule toggle buttons in a horizontal scroller; selected ones are filled and checked. */
export function FilterChips({ options, onToggle }: FilterChipsProps) {
  const chrome = useRowChrome({ flushInPlain: true });
  return (
    <ScrollView axes="horizontal" showsIndicators={false} modifiers={chrome}>
      <HStack spacing={8}>
        {options.map((option) => (
          <Button
            key={option.key}
            label={option.label}
            // A checkmark marks selection when the chip has no symbol of its
            // own, so the state is not shown by colour alone.
            systemImage={sf(option.icon)}
            onPress={() => onToggle(option.key)}
            modifiers={[
              // Selection is the fill (and spoken), not colour alone.
              buttonStyle(option.selected ? 'borderedProminent' : 'bordered'),
              buttonBorderShape('capsule'),
              controlSize('regular'),
              font({ textStyle: 'subheadline', weight: 'semibold' }),
              ...(option.selected ? [accessibilityAddTraits(['isSelected'])] : []),
            ]}
          />
        ))}
      </HStack>
    </ScrollView>
  );
}

const TILE_SHAPE = shapes.roundedRectangle({ cornerRadius: 12, roundedCornerStyle: 'continuous' });

/**
 * One choice among many as a grid of 44pt buttons (the welcome screen's
 * classes): the selected one filled with the tint, the rest on the quiet
 * fill. Plain buttons, each its own tap target in the List row.
 */
export function ChoiceGrid({ options, value, onChange, columns = 5, accessibilityLabel: spoken }: ChoiceGridProps) {
  const palette = usePalette();
  const chrome = useRowChrome({ flushInPlain: true });
  return (
    <Grid horizontalSpacing={10} verticalSpacing={10} modifiers={[padding({ vertical: 4 }), ...chrome]}>
      {chunk(options, columns).map((row) => (
        <Grid.Row key={row[0].value}>
          {row.map((option) => {
            const selected = option.value === value;
            return (
              <Button
                key={option.value}
                onPress={() => onChange(option.value)}
                modifiers={[
                  buttonStyle('plain'),
                  accessibilityLabel(spoken ? `${spoken} ${option.label}` : option.label),
                  ...(selected ? [accessibilityAddTraits(['isSelected'])] : []),
                ]}>
                <Text
                  modifiers={[
                    font({ textStyle: 'body', weight: 'semibold' }),
                    monospacedDigit(),
                    selected ? foregroundStyle(palette.onTint) : primaryText,
                    frame({ maxWidth: Infinity, minHeight: 44 }),
                    background(selected ? palette.tint : QUIET_FILL, TILE_SHAPE),
                    contentShape(TILE_SHAPE),
                  ]}>
                  {option.label}
                </Text>
              </Button>
            );
          })}
          {/* Empty cells keep a short last row's buttons the width of the rest. */}
          {Array.from({ length: columns - row.length }, (_, index) => (
            <Text key={`pad-${index}`} modifiers={[frame({ maxWidth: Infinity }), accessibilityHidden(true)]}>
              {' '}
            </Text>
          ))}
        </Grid.Row>
      ))}
    </Grid>
  );
}

/**
 * Feature tiles in a SwiftUI Grid. Every tile is flexible in both axes, so
 * columns share the width equally and tiles in a row match the tallest one
 * when large text wraps a title.
 */
export function TileGrid({ tiles, columns = 3 }: TileGridProps) {
  const palette = usePalette();
  const chrome = useRowChrome();
  return (
    <Grid horizontalSpacing={10} verticalSpacing={10} modifiers={[padding({ vertical: 6 }), ...chrome]}>
      {chunk(tiles, columns).map((row) => (
        <Grid.Row key={row[0].key}>
          {row.map((tile) => (
            <Button
              key={tile.key}
              onPress={tile.onPress}
              modifiers={[buttonStyle('plain'), accessibilityLabel(tile.title)]}>
              <VStack
                spacing={6}
                modifiers={[
                  padding({ vertical: 12, horizontal: 6 }),
                  frame({ maxWidth: Infinity, maxHeight: Infinity }),
                  background(QUIET_FILL, TILE_SHAPE),
                  contentShape(TILE_SHAPE),
                ]}>
                <Image systemName={sf(tile.icon)} modifiers={[font({ textStyle: 'title2' }), foregroundStyle(palette.tint)]} />
                <Text
                  modifiers={[font({ textStyle: 'footnote', weight: 'medium' }), primaryText, multilineTextAlignment('center')]}>
                  {tile.title}
                </Text>
              </VStack>
            </Button>
          ))}
        </Grid.Row>
      ))}
    </Grid>
  );
}

/**
 * React Native content (a map, an image) inside a row, edge to edge in the
 * card. SwiftUI proposes the row width; screen fitting caps the natural
 * height at the room above the tab bar once its position is known.
 */
export function Embedded({
  children,
  height,
  aspectRatio: ratio,
  fit = 'width',
  minHeight = 0,
  maxHeight = Infinity,
  onPress,
  accessibilityLabel: spoken,
  accessibilityHint: hint,
}: EmbeddedProps) {
  const chrome = useRowChrome();
  const viewport = useContext(ViewportContext);
  const { top, ready, onPosition } = useRestTop(viewport);
  const [width, setWidth] = useState<number | null>(null);
  const screenFit = fit === 'screen';
  const naturalRatio = ratio && ratio > 0 ? ratio : 16 / 9;
  const natural = height ?? (width === null ? null : width / naturalRatio);
  const room = top === null || viewport.bottom === null ? null : viewport.bottom - top;
  const fitted = screenFit && natural !== null ? fitHeight(natural, room, minHeight, maxHeight) : height;
  const visible = !screenFit || ready;
  const size: ModifierConfig[] = fitted != null
    ? [frame({ height: fitted })]
    : [frame({ maxWidth: Infinity }), aspectRatio({ ratio: naturalRatio, contentMode: 'fit' })];
  const modifiers = [
    ...size,
    ...(screenFit ? [onGeometryChange(({ y, width: measuredWidth }) => {
      if (measuredWidth > 0) setWidth((previous) => previous === measuredWidth ? previous : measuredWidth);
      onPosition(y);
    }), opacity(visible ? 1 : 0), accessibilityHidden(!visible)] : []),
    ...chrome,
    NO_INSETS,
  ];
  const content = (
    <RNHostView>
      {/* RNHostView sizes its single native child to the SwiftUI frame; the
          wrapper (never flattened away) makes the content fill it. */}
      <View
        collapsable={false}
        style={{ flex: 1 }}
        pointerEvents={onPress || !visible ? 'none' : 'auto'}
        accessibilityElementsHidden={!!onPress}
        importantForAccessibility={onPress ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
    </RNHostView>
  );
  return (
    // Keep one concrete List-row container. Overlay's native base is a
    // ForEach, whose row preferences do not remove the List's default insets.
    <ZStack modifiers={modifiers}>
      {onPress ? (
        <Overlay>
          <ZStack modifiers={[accessibilityHidden(true)]}>{content}</ZStack>
          <Overlay.Content>
            <Button
              onPress={onPress}
              modifiers={[
                buttonStyle('plain'),
                accessibilityLabel(spoken ?? ''),
                accessibilityAddTraits(['isImage']),
                ...(hint ? [accessibilityHint(hint)] : []),
                disabled(!visible),
              ]}>
              <Rectangle modifiers={[foregroundStyle('clear'), contentShape(shapes.rectangle()), frame({ maxWidth: Infinity, maxHeight: Infinity })]} />
            </Button>
          </Overlay.Content>
        </Overlay>
      ) : content}
    </ZStack>
  );
}
