// /note-guide (modal): 使用教學, what 筆記 can do and where to find it. Each row
// names a function by the icon it has in the app.
import { router } from 'expo-router';
import { useEffect } from 'react';

import { HeaderActions } from '@/components/header-actions';
import { icons } from '@/components/icons';
import { doneHeader } from '@/features/todo/editor-header';
import { useNotesStore } from '@/store/notes';
import { ListScreen, Row, Section } from '@/ui';
import type { IconValue } from '@/ui/types';

import type { ToolId } from './engine/protocol';
import { TRASH_DAYS } from './model';
import { FINGER_HELP, PHOTO_HELP, TOOLS } from './tools';

const TOOL_ICONS: Record<ToolId, IconValue> = {
  pen: icons.pen,
  highlighter: icons.highlighter,
  eraser: icons.eraser,
  select: icons.lasso,
  text: icons.typing,
  tape: icons.tape,
  shape: icons.shapes,
};

/** Where a list keeps what can be done with a note. */
export const NOTE_ACTIONS_HINT = process.env.EXPO_OS === 'ios' ? '長按一本筆記' : '點筆記右邊的 ⋮';

interface Topic {
  title: string;
  help: string;
  icon: IconValue;
}

const GUIDE: readonly { title: string; footer?: string; topics: readonly Topic[] }[] = [
  {
    title: '開始',
    footer: '寫筆記只限建中學生：先用學校信箱驗證一次，之後沒有網路也能寫。',
    topics: [
      { title: '新筆記', help: '右上角的 ＋。選科目和紙張就能開始寫。', icon: icons.newNote },
      { title: '匯入 PDF 講義', help: '右上角的 ＋。把老師的講義變成筆記，直接寫在上面。', icon: icons.pdf },
    ],
  },
  {
    title: '寫字的工具',
    footer: '點選工具後，上面那一排可以換顏色和粗細。',
    topics: [
      ...TOOLS.map(({ id, label, help }) => ({ title: label, help, icon: TOOL_ICONS[id] })),
      { title: '加入照片', help: PHOTO_HELP, icon: icons.photo },
      { title: '用手指寫字', help: FINGER_HELP, icon: icons.finger },
      ...(process.env.EXPO_OS === 'ios'
        ? [{ title: 'Apple Pencil 點兩下', help: '用手指在筆身點兩下換成橡皮擦，再點兩下換回原本的工具。要用支援點兩下的 Apple Pencil。', icon: icons.eraser }]
        : []),
      { title: '收起工具列', help: '點顏色那一排最右邊的箭頭，紙會變大，還是可以繼續寫。點「工具」就會再打開。', icon: icons.hideTools },
    ],
  },
  {
    title: '頁面',
    topics: [
      { title: '加一頁', help: '捲到最下面點 ＋，或打開筆記右上角的「更多」。', icon: icons.add },
      { title: '換紙張、搬移或刪除頁面', help: '打開筆記，在右上角的「更多」裡，會改到你正在看的那一頁。', icon: icons.paper },
    ],
  },
  {
    title: '整理',
    footer: `在列表${NOTE_ACTIONS_HINT}，就能找到這些功能。`,
    topics: [
      { title: '科目', help: '每本筆記放在一個科目裡。可以選課表的科目，也可以自己輸入任何名稱。', icon: icons.folder },
      { title: '封面', help: '用第一頁、有名稱的設計，或自己的照片。', icon: icons.palette },
      { title: '釘選', help: '讓常用的筆記排在最前面。', icon: icons.pin },
      { title: '刪除', help: `刪除的筆記會在「最近刪除」保留 ${TRASH_DAYS} 天，可以復原。`, icon: icons.delete },
    ],
  },
  {
    title: '分享',
    footer: '分享和看同學的筆記要連上網路，匯出 PDF 不用。',
    topics: [
      { title: '匯出 PDF', help: '存成檔案、列印，或傳到其他 App。', icon: icons.exportPdf },
      { title: '用代碼給指定的同學', help: '產生 6 碼代碼傳給對方。對方在 ＋ 選「輸入分享代碼」，會拿到自己的副本。', icon: icons.hashtag },
      { title: '公開給所有建中學生', help: '在「分享給同學」打開開關，隨時可以關掉。', icon: icons.group },
      { title: '看同學的公開筆記', help: '筆記首頁的「同學的公開筆記」。可以直接看，也可以存一份來寫。', icon: icons.reveal },
    ],
  },
];

export default function GuideScreen() {
  useEffect(() => useNotesStore.getState().setGuideSeen(), []);
  return (
    <>
      <HeaderActions {...doneHeader(() => router.back())} />
      <ListScreen>
        {GUIDE.map((section) => (
          <Section key={section.title} title={section.title} footer={section.footer}>
            {section.topics.map((topic) => (
              <Row key={topic.title} title={topic.title} subtitle={topic.help} icon={topic.icon} />
            ))}
          </Section>
        ))}
      </ListScreen>
    </>
  );
}
