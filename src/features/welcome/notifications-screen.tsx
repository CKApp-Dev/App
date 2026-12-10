// 要接收公告通知嗎？: the onboarding's notifications step, shown only where
// push works and nobody has chosen yet (steps.ts). It says what the
// notifications are for before the system dialog asks, which NotificationRuntime
// holds back until the tour is over. Layout per docs/design/native-ui.md,
// "Onboarding".
import { useState } from 'react';

import { pushController, requestPushPermission } from '@/features/announcements/push/registration';
import { ButtonRow, ListScreen, Section, TextBlock } from '@/ui';

import { SkipTourButton, useOnboardingStep } from './onboarding';

export default function NotificationsStep() {
  const { progress, next, finish } = useOnboardingStep('notifications');
  const [asking, setAsking] = useState(false);

  async function allow() {
    setAsking(true);
    let allowed: boolean | null;
    try {
      allowed = await requestPushPermission();
    } catch {
      allowed = null;
    }
    setAsking(false);
    // Registering can wait on the network, so it carries on in the background
    // (its state shows in 設定). Refused in the system dialog: turned off, as
    // asking again would show the dialog a second time on Android. Failed to
    // ask: enable() tries again and reports what went wrong in 設定.
    void (allowed === false ? pushController.disable() : pushController.enable());
    next();
  }

  function decline() {
    void pushController.disable();
    next();
  }

  return (
    <>
      <SkipTourButton onPress={finish} />
      <ListScreen subtitle={progress}>
        <Section plain>
          <TextBlock text="要接收公告通知嗎？" size="title" />
          <TextBlock text="班聯會發布新公告時，CK APP 會用系統通知提醒你。按下「開啟通知」後，系統會再詢問一次。之後可以在「設定」隨時開啟或關閉。" size="small" secondary />
        </Section>
        <Section plain>
          <ButtonRow label="開啟通知" prominent disabled={asking} onPress={() => void allow()} />
          <ButtonRow label="暫時不要" disabled={asking} onPress={decline} />
        </Section>
      </ListScreen>
    </>
  );
}
