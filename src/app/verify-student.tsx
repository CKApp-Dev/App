import { router } from 'expo-router';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { ProfileFormScreen } from '@/features/study/profile-form';

/** 學生驗證 for 筆記, over another sheet, where 校園's own study/verify cannot be pushed. */
export default function VerifyStudentRoute() {
  return (
    <>
      <HeaderActions left={[{ kind: 'icon', key: 'cancel', label: '取消', icon: icons.close, onPress: () => router.back() }]} />
      <ProfileFormScreen mode="verify" purpose="notes" />
    </>
  );
}
