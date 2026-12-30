// What can be done with a public note, from the list and while reading it.
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { icons } from '@/components/icons';
import { openWebsite } from '@/lib/open-link';

import { NOTE_LICENSE_URL } from './model';
import { muteAuthor, refreshPublicNotes, type PublicNote } from './public-notes';
import { shareProblem, unpublish } from './share';

export const openLicense = () => void openWebsite(NOTE_LICENSE_URL);

/** Runs a call about public notes, then refreshes the lists; says so when it fails. */
async function attempt(failed: string, work: () => Promise<unknown>, done?: () => void) {
  try {
    await work();
  } catch (error) {
    Alert.alert(failed, shareProblem(error));
    return;
  }
  void refreshPublicNotes();
  done?.();
}

export function confirmUnpublish(note: Pick<PublicNote, 'shareId' | 'title'>, done?: () => void) {
  Alert.alert('取消公開？', `其他同學不會再看到「${note.title}」。已經存下的副本不會消失，仍適用原本的授權。`, [
    { text: '取消', style: 'cancel' },
    { text: '取消公開', style: 'destructive', onPress: () => void attempt('無法取消公開', () => unpublish(note.shareId), done) },
  ]);
}

function confirmMute(note: PublicNote, done?: () => void) {
  Alert.alert(`不看${note.ownerName}的筆記？`, '這位同學公開的筆記不會再出現在你的列表，對方不會知道。', [
    { text: '取消', style: 'cancel' },
    { text: '不再顯示', style: 'destructive', onPress: () => void attempt('無法隱藏', () => muteAuthor(note.shareId), done) },
  ]);
}

/** `done` runs once the note is no longer in the lists. */
export function publicActions(note: PublicNote, done?: () => void) {
  const license = { key: 'license', label: '授權條款', icon: icons.license, onPress: openLicense };
  if (note.mine) {
    return [license, { key: 'unpublish', label: '取消公開', icon: icons.hide, destructive: true, onPress: () => confirmUnpublish(note, done) }];
  }
  return [
    license,
    { key: 'mute', label: '不看這位同學的筆記', icon: icons.hide, onPress: () => confirmMute(note, done) },
    {
      key: 'report',
      label: '檢舉',
      icon: icons.report,
      destructive: true,
      onPress: () => router.push({ pathname: '/note-report', params: { id: note.shareId, title: note.title, author: note.ownerName } }),
    },
  ];
}
