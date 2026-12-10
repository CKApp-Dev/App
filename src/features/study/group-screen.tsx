// 讀書群組 (study/group?id=): who in the group is studying now and today's
// totals, most first; the invite code to share; leaving.
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, Alert, Share } from "react-native";

import { HeaderActions } from "@/components/header-actions";
import { icons } from "@/components/icons";
import { usePalette } from "@/theme/palette";
import {
  ButtonRow,
  EmptyState,
  ListScreen,
  Loading,
  Notice,
  Row,
  Section,
} from "@/ui";

import { errorMessage, studyApi } from "./api";
import {
  classLabel,
  clock,
  duration,
  isStudying,
  ranked,
  type StudyGroup,
} from "./model";
import { useStudentSession } from "./session";
import { useGroup, useTicker } from "./use-study-data";

function inviteText(group: StudyGroup) {
  return `一起卷！在 CK APP 打開「校園 → 建中卷王 → 加入或建立」，輸入邀請碼 ${group.inviteCode}，加入「${group.name}」。`;
}

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const groupId = typeof id === "string" ? id : null;
  const session = useStudentSession();
  const me = session.status === "signedIn" ? session.studentId : "";
  const palette = usePalette();
  const live = useGroup(groupId);
  const anyStudying =
    live.data?.members.some((member) => member.status === "studying") ?? false;
  const now = useTicker(anyStudying);
  const [leaveError, setLeaveError] = useState("");

  const group = live.data?.group ?? null;

  if (live.error && !live.data) {
    return (
      <ListScreen>
        <Section plain>
          <Notice
            tone="error"
            title="無法讀取這個群組"
            message="你可能已經不在群組裡，或網路暫時中斷。"
            action={{ label: "返回", onPress: () => router.back() }}
          />
        </Section>
      </ListScreen>
    );
  }
  if (!live.data)
    return (
      <ListScreen>
        <Section plain>
          <Loading label="正在載入群組…" />
        </Section>
      </ListScreen>
    );
  if (!group) {
    return (
      <ListScreen>
        <Section plain>
          <EmptyState
            icon={icons.group}
            title="群組已不存在"
            action={{ label: "返回", onPress: () => router.back() }}
          />
        </Section>
      </ListScreen>
    );
  }

  const members = ranked(live.data.members, now);
  const studying = members.filter(({ profile }) =>
    isStudying(profile, now),
  ).length;

  function leave() {
    Alert.alert(
      `離開「${group!.name}」？`,
      group!.memberIds.length === 1
        ? "你是最後一位成員，群組會刪除。"
        : "之後可以用邀請碼再加入。",
      [
        { text: "取消", style: "cancel" },
        {
          text: "離開",
          style: "destructive",
          onPress: () => {
            setLeaveError("");
            studyApi.leaveGroup(group!.id).then(
              () => router.back(),
              (error: unknown) => setLeaveError(errorMessage(error)),
            );
          },
        },
      ],
    );
  }

  return (
    <>
      <HeaderActions
        right={[
          {
            kind: "icon",
            key: "share",
            label: "分享邀請碼",
            icon: icons.share,
            onPress: () => void Share.share({ message: inviteText(group) }),
          },
        ]}
      />
      <ListScreen subtitle={`${group.name} · ${group.memberIds.length} 人`}>
        <Section
          title="今天"
          detail={studying > 0 ? `${studying} 人正在偷卷` : "沒有人在偷卷"}
        >
          {members.map(({ profile, seconds }, index) => {
            const active = isStudying(profile, now);
            const status = active
              ? `偷卷中${profile.subject ? `：${profile.subject}` : ""}`
              : "休息中";
            const mine = profile.id === me;
            return (
              <Row
                key={profile.id}
                mark={{ kind: "index", text: String(index + 1) }}
                title={profile.nickname}
                titleAside={classLabel(profile)}
                badge={
                  mine
                    ? "我"
                    : profile.id === group.ownerId
                      ? "建立者"
                      : undefined
                }
                subtitle={status}
                subtitleDotColor={active ? "positive" : "neutral"}
                detail={active ? clock(seconds) : duration(seconds)}
                detailProminent={active}
                emphasized={mine}
                accessibilityLabel={`第 ${index + 1} 名，${profile.nickname}${mine ? "（我）" : ""}，${classLabel(profile)}，${status}，今天 ${duration(seconds)}`}
              />
            );
          })}
        </Section>

        <Section
          title="邀請碼"
          footer="把邀請碼傳給建中同學，他們驗證後就能加入。每個群組最多 30 人。"
        >
          <Row
            title={group.inviteCode}
            icon={icons.hashtag}
            iconColor={palette.tint as string}
            strong
            accessibilityLabel={`邀請碼 ${group.inviteCode.split("").join(" ")}`}
            actions={[
              {
                key: "copy",
                label: "複製",
                icon: icons.note,
                onPress: () => {
                  void Clipboard.setStringAsync(group.inviteCode);
                  AccessibilityInfo.announceForAccessibility("已複製邀請碼");
                },
              },
              {
                key: "share",
                label: "分享",
                icon: icons.share,
                onPress: () => void Share.share({ message: inviteText(group) }),
              },
            ]}
            onPress={() => void Share.share({ message: inviteText(group) })}
          />
        </Section>

        <Section plain>
          {leaveError ? (
            <Notice tone="error" title="沒有離開群組" message={leaveError} />
          ) : null}
          <ButtonRow
            label="離開群組"
            icon={icons.logout}
            role="destructive"
            onPress={leave}
          />
        </Section>
      </ListScreen>
    </>
  );
}
