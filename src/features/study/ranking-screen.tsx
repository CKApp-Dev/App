// 全校今日排行 (study/ranking): today's 50 most studied 建中 students, by
// nickname, with who is studying right now.
import { icons } from "@/components/icons";
import { EmptyState, ListScreen, Loading, Notice, Row, Section } from "@/ui";

import {
  classLabel,
  clock,
  dayLabel,
  duration,
  isStudying,
  ranked,
  taipeiDay,
} from "./model";
import { useStudentSession } from "./session";
import { RANKING_SIZE, useSchoolRanking, useTicker } from "./use-study-data";

export default function RankingScreen() {
  const session = useStudentSession();
  const me = session.status === "signedIn" ? session.studentId : "";
  const signedIn = session.status === "signedIn";
  const clockNow = useTicker(true);
  const live = useSchoolRanking(signedIn, clockNow);
  const rows = ranked(live.data ?? [], clockNow).filter(
    ({ seconds }) => seconds > 0,
  );
  const mine = rows.findIndex(({ profile }) => profile.id === me);

  if (!signedIn) {
    return (
      <ListScreen>
        <Section plain>
          <Notice tone="info" title="驗證建中學生身分後才能看排行" />
        </Section>
      </ListScreen>
    );
  }

  return (
    <ListScreen
      subtitle={`${dayLabel(taipeiDay(clockNow))} · ${mine >= 0 ? `你是第 ${mine + 1} 名` : `前 ${RANKING_SIZE} 名`}`}
    >
      <Section
        title="今天誰最卷"
        footer={`每支手機約每 3 分鐘更新一次讀書時間，排名會跟著變動。只顯示暱稱和班級。`}
      >
        {live.error && !live.data ? (
          <Notice
            tone="error"
            title="排行暫時無法讀取"
            message="請稍後再試。"
          />
        ) : null}
        {!live.data && !live.error ? <Loading label="正在載入排行…" /> : null}
        {live.data && rows.length === 0 ? (
          <EmptyState
            icon={icons.ranking}
            title="今天還沒有人在卷"
            description="回到建中卷王點一個科目，就能開始計時。"
          />
        ) : null}
        {rows.map(({ profile, seconds }, index) => {
          const active = isStudying(profile, clockNow);
          return (
            <Row
              key={profile.id}
              mark={{ kind: "index", text: String(index + 1) }}
              title={profile.nickname}
              titleAside={classLabel(profile)}
              badge={profile.id === me ? "我" : undefined}
              emphasized={profile.id === me}
              subtitle={
                active
                  ? `ˋ正在卷${profile.subject ? `：${profile.subject}` : ""}`
                  : undefined
              }
              subtitleDotColor={active ? "positive" : undefined}
              detail={active ? clock(seconds) : duration(seconds)}
              detailProminent={active}
              accessibilityLabel={`第 ${index + 1} 名，${profile.nickname}，${classLabel(profile)}${active ? "，讀書中" : ""}，今天 ${duration(seconds)}`}
            />
          );
        })}
      </Section>
    </ListScreen>
  );
}
