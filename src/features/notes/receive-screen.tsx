// /note-receive (modal): the code a classmate shared, for a copy of their note.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { ButtonRow, ListScreen, Notice, Section, TextFieldRow } from '@/ui';

import { cleanShareCode } from './model';
import { receiveNote, shareProblem } from './share';
import { StudentGate } from './student-gate';

export default function ReceiveScreen() {
  return (
    <>
      <HeaderActions left={[{ kind: 'icon', key: 'cancel', label: '取消', icon: icons.close, onPress: () => router.back() }]} />
      <StudentGate title="打開同學分享的筆記" description="輸入同學給你的代碼，就會拿到那本筆記的副本。">
        <ReceiveForm />
      </StudentGate>
    </>
  );
}

function ReceiveForm() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const code = cleanShareCode(text);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function receive() {
    setBusy('尋找中…');
    setError('');
    try {
      const id = await receiveNote(code, (done, total) => setBusy(`下載中 ${Math.round((done / total) * 100)}%`));
      // Closed while it was downloading: the note is in the library.
      if (!open.current) return;
      router.back();
      router.push({ pathname: '/note', params: { id } });
    } catch (failure) {
      setError(shareProblem(failure));
      setBusy(null);
    }
  }

  return (
    <ListScreen>
      <Section title="分享代碼" footer="這會是你自己的副本，怎麼改都不會影響同學的筆記。">
        <TextFieldRow
          label="代碼"
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError('');
          }}
          maxLength={8}
          placeholder="例如 K7QF2M"
          autoFocus
        />
        <ButtonRow label={busy ?? '加入我的筆記'} icon={icons.newNote} prominent disabled={busy !== null || !code} onPress={() => void receive()} />
      </Section>
      {error ? (
        <Section plain>
          <Notice tone="error" title={error} />
        </Section>
      ) : null}
    </ListScreen>
  );
}
