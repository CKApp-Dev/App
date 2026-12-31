// 建中卷王's 設定 (study/settings, from the header of 建中卷王): 專注模式 for
// everyone, and for a verified student the account: 個人資料, signing this
// phone out and deleting the account. Failures show here, under the account.
import { router } from "expo-router";
import { useState } from "react";
import { AccessibilityInfo, Alert } from "react-native";

import { icons } from "@/components/icons";
import { useStudyStore } from "@/store/study";
import { ButtonRow, ListScreen, Notice, Row, Section, ToggleRow } from "@/ui";

import { errorMessage, studyApi } from "./api";
import { classLabel } from "./model";
import { refreshStudentClaim, useStudentSession } from "./session";

export default function StudySettingsScreen() {
  const session = useStudentSession();
  const student = session.status === "signedIn" ? session.student : null;
  const pauseInBackground = useStudyStore((state) => state.pauseInBackground);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>, done: string) {
    // The account should not keep showing 讀書中 for a phone that left it.
    const store = useStudyStore.getState();
    if (store.session) store.stop(Date.now());
    setBusy(true);
    setError("");
    try {
      await action();
      await refreshStudentClaim();
      AccessibilityInfo.announceForAccessibility(done);
      router.back();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  function confirmSignOut() {
    Alert.alert(
      "登出這支手機？",
      "讀書紀錄會留在帳號裡，之後用學號重新驗證就能回來。驗證前，手機上的筆記只能看，不能寫。",
      [
        { text: "取消", style: "cancel" },
        { text: "登出", onPress: () => void run(studyApi.signOut, "已登出") },
      ],
    );
  }

  function confirmDelete() {
    Alert.alert(
      "刪除建中卷王帳號？",
      "帳號裡的個人資料與讀書紀錄會刪除，你也會離開所有群組，無法復原。這支手機上的紀錄會保留，筆記則要重新驗證才能寫。",
      [
        { text: "取消", style: "cancel" },
        {
          text: "刪除",
          style: "destructive",
          onPress: () => void run(studyApi.deleteAccount, "帳號已刪除"),
        },
      ],
    );
  }

  return (
    <ListScreen>
      <Section title="計時" footer="計時中螢幕會保持開啟。">
        <ToggleRow
          label="專注模式"
          subtitle="離開 App 或鎖定螢幕時停止計時"
          icon={icons.timer}
          value={pauseInBackground}
          onValueChange={(value) =>
            useStudyStore.getState().setPauseInBackground(value)
          }
        />
      </Section>

      {session.status === "signedIn" ? (
        <Section
          title="帳號"
          footer="其他同學只看得到你的暱稱、年級班級和讀書時間；姓名、座號和學號只有你看得到。"
        >
          <Row
            title={student?.name ?? "個人資料"}
            subtitle={
              student
                ? `${classLabel(student)} ${student.seatNumber} 號 · 學號 ${student.studentId}`
                : undefined
            }
            icon={icons.person}
            accessory="chevron"
            onPress={() => router.push("/(tabs)/campus/study/profile")}
          />
          <ButtonRow
            label={busy ? "處理中…" : "登出這支手機"}
            icon={icons.logout}
            disabled={busy}
            onPress={confirmSignOut}
          />
          <ButtonRow
            label="刪除帳號"
            icon={icons.delete}
            role="destructive"
            disabled={busy}
            onPress={confirmDelete}
          />
        </Section>
      ) : null}
      {error ? (
        <Section plain>
          <Notice tone="error" title="沒有完成" message={error} />
        </Section>
      ) : null}
    </ListScreen>
  );
}
