// /note-figure?id&tone (modal over the note): one 圖形 large, to look at
// before it is drawn.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { Embedded, ButtonRow, ListScreen, Section } from '@/ui';

import { chooseFigure } from './choose-figure';
import { FIGURE_SUBJECTS, FIGURES, type FigureId } from './engine/figure-catalog';
import { figureName, subjectOf } from './engine/figures';
import { TONE_COLORS } from './engine/paper';
import { figurePictureJob, figurePictureKey } from './figure-picture';
import { TONES } from './model';
import { Pictures, usePicture } from './picture-grid';

export default function FigurePreviewScreen() {
  const params = useLocalSearchParams<{ id: string; tone: string }>();
  const window = useWindowDimensions();
  const tone = TONES.find(({ id }) => id === params.tone)?.id ?? 'white';
  const figure: FigureId = params.id in FIGURES ? (params.id as FigureId) : 'arrow';
  const large = usePicture(figurePictureKey(figure, tone, 'large'));
  // The box's picture of it, until the sharp one is drawn.
  const small = usePicture(figurePictureKey(figure, tone, 'tile'));
  const picture = large ?? small;
  const name = figureName(figure);
  // All of it and the button under it fit on a phone.
  const size = Math.round(Math.min(window.width - 32, 520, window.height * 0.55));

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <HeaderActions left={[{ kind: 'icon', key: 'close', label: '關閉', icon: icons.close, onPress: () => router.back() }]} />
      <ListScreen>
        <Section footer={FIGURE_SUBJECTS.find(({ id }) => id === subjectOf(figure))!.label}>
          <Embedded height={size}>
            <View style={[styles.paper, { backgroundColor: TONE_COLORS[tone].paper }]}>
              {picture ? <Image source={{ uri: picture }} style={styles.picture} resizeMode="contain" accessible accessibilityRole="image" accessibilityLabel={name} /> : null}
            </View>
          </Embedded>
        </Section>
        <Section>
          <ButtonRow
            label="畫這個圖形"
            icon={icons.shapes}
            onPress={() => {
              chooseFigure(figure);
              router.back();
            }}
          />
        </Section>
      </ListScreen>
      <Pictures jobs={[figurePictureJob(figure, tone, 'large')]} />
    </>
  );
}

const styles = StyleSheet.create({
  paper: { flex: 1, overflow: 'hidden' },
  // A little over the edge, which cuts off the line the canvas draws around a page.
  picture: { position: 'absolute', top: -4, left: -4, right: -4, bottom: -4 },
});
