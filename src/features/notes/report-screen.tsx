// /note-report?id&title&author (modal): reports a public note. Three students
// reporting one hides it (firebase/students in CK-App-Admin).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { formHeader } from '@/features/todo/editor-header';
import { HeaderActions } from '@/components/header-actions';
import { ListScreen, Notice, PickerRow, Section, TextFieldRow, ToggleRow } from '@/ui';

import { muteAuthor, refreshPublicNotes, REPORT_REASONS, reportNote, type ReportReason } from './public-notes';
import { shareProblem } from './share';

export default function ReportScreen() {
  const { id, title, author } = useLocalSearchParams<{ id: string; title: string; author: string }>();
  const [reason, setReason] = useState<ReportReason>('inappropriate');
  const [detail, setDetail] = useState('');
  const [mute, setMute] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send() {
    setBusy(true);
    setError('');
    try {
      await reportNote(id, reason, detail.trim());
      if (mute) await muteAuthor(id);
    } catch (failure) {
      setError(shareProblem(failure));
      setBusy(false);
      return;
    }
    void refreshPublicNotes();
    router.back();
    Alert.alert('已送出檢舉', '謝謝你。多位同學檢舉後，這本筆記會先隱藏，再由管理員確認。');
  }

  return (
    <>
      <HeaderActions {...formHeader(() => router.back(), () => void send(), !busy, '送出')} />
      <ListScreen>
        <Section title={`檢舉「${title}」`} footer="作者不會知道是誰檢舉的。">
          <PickerRow label="原因" value={reason} options={REPORT_REASONS} onChange={setReason} />
          <TextFieldRow label="說明" value={detail} onChangeText={setDetail} placeholder="選填，例如在第幾頁" multiline maxLength={200} />
        </Section>
        <Section>
          <ToggleRow label={`也不再看${author}的筆記`} value={mute} onValueChange={setMute} />
        </Section>
        {error ? <Section plain><Notice tone="error" title={error} /></Section> : null}
      </ListScreen>
    </>
  );
}
