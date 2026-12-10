// 準備好了: the onboarding's last step, a few tips for finding things again,
// then 今天. Layout per docs/design/native-ui.md, "Onboarding".
import { icons } from '@/components/icons';
import { useScheduleStore } from '@/store/schedule';
import { ButtonRow, ListScreen, Row, Section, TextBlock } from '@/ui';

import { useOnboardingStep } from './onboarding';

export default function ReadyStep() {
  const { progress, finish } = useOnboardingStep('ready');
  const userClass = useScheduleStore((state) => state.userClass);
  return (
    <ListScreen subtitle={progress}>
      <Section plain>
        <TextBlock text="準備好了" size="title" />
        <TextBlock
          text={userClass ? `班級已設為 ${userClass}。最後幾個小技巧：` : '還沒選班級也沒關係，隨時可以再選。最後幾個小技巧：'}
          size="small"
          secondary
        />
      </Section>
      <Section title="小技巧">
        <Row icon={icons.settings} title="更改班級與設定" subtitle="點「今天」右上角的班級按鈕。" />
        {/* The widgets are iOS only (docs/design/native-ui.md, "Widgets"). */}
        {process.env.EXPO_OS === 'ios' ? (
          <Row
            icon={icons.widgets}
            title="加入主畫面小工具"
            subtitle="長按主畫面空白處，點「編輯」再點「加入小工具」，搜尋 CK APP，就能把現在、課表和熱食部放上主畫面。"
          />
        ) : null}
        <Row icon={icons.mail} title="問題與建議" subtitle="在「設定」的「關於 CK APP」可以聯絡我們。" />
      </Section>
      <Section plain>
        <ButtonRow label="開始使用" prominent onPress={finish} />
      </Section>
    </ListScreen>
  );
}
