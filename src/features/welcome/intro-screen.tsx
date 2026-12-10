// 歡迎使用 CK APP: the onboarding's first step, a short tour of the five tabs
// before anything is asked. Layout per docs/design/native-ui.md, "Onboarding".
import { icons } from '@/components/icons';
import { TABS } from '@/features/registry';
import { ButtonRow, ListScreen, Row, Section, TextBlock, type IconValue } from '@/ui';

import { SkipTourButton, useOnboardingStep } from './onboarding';

/** What each tab is for, in one line. Keyed by TABS so a new tab cannot be left out. */
const TAB_GUIDE: Record<(typeof TABS)[number]['name'], { icon: IconValue; description: string }> = {
  home: { icon: icons.tabToday, description: '現在是第幾節、還有多久下課，加上今天的待辦、午餐和回家的車。' },
  schedule: { icon: icons.tabSchedule, description: '一整週的課表。點一堂課就能改科目、加備註、換顏色。' },
  todo: { icon: icons.calendar, description: '學校活動和考試，也能加上自己的待辦與活動。' },
  food: { icon: icons.forkKnife, description: '熱食部每週的菜單，和學校附近的餐廳。' },
  campus: { icon: icons.tabCampus, description: '校網消息、交通、建中卷王、建北特約等更多功能。' },
};

export default function IntroStep() {
  const { progress, next, finish } = useOnboardingStep('intro');
  return (
    <>
      <SkipTourButton onPress={finish} />
      <ListScreen subtitle={progress}>
        <Section plain>
          <TextBlock text="歡迎使用 CK APP" size="title" brandMark />
          <TextBlock text="建中生的每一天：上課、午餐、放學，都在這裡。花一分鐘認識一下，再選好你的班級。" size="small" secondary />
        </Section>
        <Section title="五個分頁" footer="分頁在畫面最下方，隨時可以切換。">
          {TABS.map((tab) => (
            <Row key={tab.name} title={tab.label} subtitle={TAB_GUIDE[tab.name].description} icon={TAB_GUIDE[tab.name].icon} />
          ))}
        </Section>
        <Section plain>
          <ButtonRow label="下一步" prominent onPress={next} />
        </Section>
      </ListScreen>
    </>
  );
}
