// 建中卷王 (校園 → 建中卷王): a study timer for 建中 students, in the spirit
// of YPT. The timer works on this phone from the first visit; verifying the
// school email adds the groups and the school ranking (time studied before
// that still reaches today's total, within firestore.rules' limit on time
// gained). The header's 設定 holds 專注模式 and the account.
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

import { HeaderActions } from "@/components/header-actions";
import { icons } from "@/components/icons";
import { todayTotals, useStudyStore } from "@/store/study";
import {
  ButtonRow,
  EmptyState,
  ListScreen,
  Loading,
  Notice,
  Row,
  Section,
  TextBlock,
  TextFieldRow,
} from "@/ui";

import {
  classLabel,
  clock,
  dayLabel,
  dayTotal,
  duration,
  MAX_SUBJECT_LENGTH,
  recentDays,
  subjectProblem,
} from "./model";
import {
  startStudentSession,
  useStudentSession,
  type StudentSession,
} from "./session";
import { useMyGroups, useTicker } from "./use-study-data";

export default function StudyScreen() {
  const session = useStudentSession();
  useEffect(() => {
    void startStudentSession();
  }, []);
  const student = session.status === "signedIn" ? session.student : null;
  const subjects = useStudyStore((state) => state.subjects);
  const days = useStudyStore((state) => state.days);
  const running = useStudyStore((state) => state.session);
  const pauseInBackground = useStudyStore((state) => state.pauseInBackground);
  const now = useTicker(!!running);
  const [newSubject, setNewSubject] = useState("");

  const today = todayTotals({ days, session: running }, now);
  const total = dayTotal(today);
  const sessionSeconds = running
    ? Math.max(0, Math.floor((now - running.startedAt) / 1000))
    : 0;
  const week = recentDays(now, 7);
  const subjectError = subjectProblem(newSubject, subjects);

  function toggle(subject: string) {
    const store = useStudyStore.getState();
    if (running?.subject === subject) {
      store.stop(Date.now());
      AccessibilityInfo.announceForAccessibility(`${subject}停止計時`);
    } else {
      store.start(subject, Date.now());
      AccessibilityInfo.announceForAccessibility(`開始計時：${subject}`);
    }
  }

  function addSubject() {
    const name = newSubject.trim();
    if (!useStudyStore.getState().addSubject(name)) return;
    setNewSubject("");
    AccessibilityInfo.announceForAccessibility(`已新增「${name}」`);
  }

  return (
    <>
      <HeaderActions
        right={[
          {
            kind: "icon",
            key: "settings",
            label: "設定",
            icon: icons.settings,
            onPress: () => router.push("/(tabs)/campus/study/settings"),
          },
        ]}
      />
      <ListScreen
        subtitle={
          student ? `${student.nickname} · ${classLabel(student)}` : undefined
        }
      >
        <Section plain>
          <TextBlock
            text={clock(total)}
            size="title"
            timer
            tinted={!!running}
          />
          <TextBlock
            text={
              running
                ? `正在讀「${running.subject}」· 這次 ${clock(sessionSeconds)}`
                : "今天卷的時間 · 點下面的科目開始計時"
            }
            secondary
          />
        </Section>
        {running ? (
          <Section plain>
            <ButtonRow
              label={`停止計時（${running.subject}）`}
              icon={icons.stop}
              prominent
              onPress={() => toggle(running.subject)}
            />
          </Section>
        ) : null}

        <Section
          title="科目"
          footer={
            subjectError ??
            (pauseInBackground
              ? "專注模式開啟：離開 App 就會停止計時。計時中螢幕會保持開啟。"
              : undefined)
          }
        >
          {subjects.map((subject, index) => {
            const active = running?.subject === subject;
            return (
              <Row
                key={subject}
                title={subject}
                icon={active ? icons.stop : icons.play}
                detail={
                  active
                    ? clock(today[subject] ?? 0)
                    : duration(today[subject] ?? 0)
                }
                detailProminent={active}
                emphasized={active}
                badge={active ? "計時中" : undefined}
                accessibilityLabel={`${subject}，今天 ${duration(today[subject] ?? 0)}${active ? "，計時中，點一下停止" : "，點一下開始計時"}`}
                onPress={() => toggle(subject)}
                actions={[
                  {
                    key: "up",
                    label: "上移",
                    icon: icons.moveUp,
                    disabled: index === 0,
                    onPress: () =>
                      useStudyStore.getState().moveSubject(subject, -1),
                  },
                  {
                    key: "down",
                    label: "下移",
                    icon: icons.moveDown,
                    disabled: index === subjects.length - 1,
                    onPress: () =>
                      useStudyStore.getState().moveSubject(subject, 1),
                  },
                  {
                    key: "delete",
                    label: "刪除",
                    icon: icons.delete,
                    destructive: true,
                    disabled: active,
                    onPress: () =>
                      useStudyStore.getState().removeSubject(subject),
                  },
                ]}
              />
            );
          })}
          <TextFieldRow
            label="新增科目"
            value={newSubject}
            onChangeText={setNewSubject}
            placeholder="例如：專題寫作"
            maxLength={MAX_SUBJECT_LENGTH}
          />
          <ButtonRow
            label="新增"
            icon={icons.add}
            disabled={!newSubject.trim() || !!subjectError}
            onPress={addSubject}
          />
        </Section>

        <Together session={session} />

        <Section
          title="最近 7 天"
          detail={`共 ${duration(week.reduce((sum, day) => sum + (day === week[0] ? total : dayTotal(days[day])), 0))}`}
        >
          {week.map((day, index) => (
            <Row
              key={day}
              title={index === 0 ? `今天（${dayLabel(day)}）` : dayLabel(day)}
              detail={duration(index === 0 ? total : dayTotal(days[day]))}
            />
          ))}
        </Section>
      </ListScreen>
    </>
  );
}

/** 讀書群組 and 排行 once verified; until then, the way to verify. */
function Together({ session }: { session: StudentSession }) {
  const groups = useMyGroups(
    session.status === "signedIn" ? session.studentId : null,
  );

  if (session.status === "loading") {
    return (
      <Section title="群組與排行">
        <Loading label="正在連線…" />
      </Section>
    );
  }
  if (session.status === "unavailable") {
    return (
      <Section title="群組與排行">
        <Notice
          tone="error"
          title="無法連線到建中卷王"
          message="計時照常運作；群組和排行要連上網路才能用。"
          action={{
            label: "重試",
            onPress: () => void startStudentSession(),
          }}
        />
      </Section>
    );
  }
  if (session.status === "signedOut") {
    return (
      <Section
        title="群組與排行"
        footer="只限建中學生：用學號驗證，驗證碼會寄到你的學校信箱 ck學號@gl.ck.tp.edu.tw。"
      >
        <Row
          title="驗證建中學生身分"
          subtitle="和同學組讀書群組，一起拚全校排行"
          icon={icons.verified}
          accessory="chevron"
          onPress={() => router.push("/(tabs)/campus/study/verify")}
        />
      </Section>
    );
  }

  return (
    <>
      <Section
        title="讀書群組"
        action={{
          label: "加入或建立",
          onPress: () => router.push("/(tabs)/campus/study/join"),
        }}
        footer={groups.error ? "群組暫時無法讀取。" : undefined}
      >
        {groups.data === null && !groups.error ? (
          <Loading label="正在載入群組…" />
        ) : null}
        {groups.data?.length === 0 ? (
          <EmptyState
            icon={icons.group}
            title="還沒有群組"
            description="建立一個群組，把邀請碼傳給同學，就能看到彼此是否正在卷。"
            action={{
              label: "加入或建立群組",
              onPress: () => router.push("/(tabs)/campus/study/join"),
            }}
          />
        ) : null}
        {groups.data?.map((group) => (
          <Row
            key={group.id}
            title={group.name}
            subtitle={`${group.memberIds.length} 人`}
            icon={icons.group}
            accessory="chevron"
            onPress={() =>
              router.push({
                pathname: "/(tabs)/campus/study/group",
                params: { id: group.id },
              })
            }
          />
        ))}
      </Section>

      <Section title="排行">
        <Row
          title="全校今日排行"
          subtitle="今天讀最久的前 50 名"
          icon={icons.ranking}
          accessory="chevron"
          onPress={() => router.push("/(tabs)/campus/study/ranking")}
        />
      </Section>
    </>
  );
}
