// 加入或建立會議 (meet/join): join with an invite code from a classmate, or
// start a new meeting (the /meet-editor sheet).
import { router } from 'expo-router';
import { useState } from 'react';

import { icons } from '@/components/icons';
import { errorMessage } from '@/features/study/api';
import { ButtonRow, ListScreen, Notice, Row, Section, TextFieldRow } from '@/ui';

import { meetApi } from './api';

const INVITE = /^[A-HJ-KM-NP-Z2-9]{6}$/;

export default function JoinScreen() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invite = code.replace(/\s+/g, '').toUpperCase();

  async function join() {
    setBusy(true);
    setError('');
    try {
      const { meetingId } = await meetApi.join(invite);
      router.replace({ pathname: '/(tabs)/campus/meet/meeting', params: { id: meetingId } });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ListScreen>
      <Section title="加入會議" footer="輸入同學分享的 6 碼邀請碼。">
        <TextFieldRow
          label="邀請碼"
          value={code}
          onChangeText={(value) => {
            setCode(value);
            setError('');
          }}
          maxLength={8}
          placeholder="例如 K7QF2M"
        />
        <ButtonRow
          label={busy ? '加入中…' : '加入'}
          icon={icons.group}
          prominent
          disabled={busy || !INVITE.test(invite)}
          onPress={() => void join()}
        />
      </Section>
      {error ? (
        <Section plain>
          <Notice tone="error" title={error} />
        </Section>
      ) : null}
      <Section title="建立會議" footer="選好要問的日期和時段，建立後把邀請碼傳給同學。">
        <Row
          title="建立新會議"
          icon={icons.add}
          accessory="chevron"
          onPress={() => router.push('/meet-editor')}
        />
      </Section>
    </ListScreen>
  );
}
