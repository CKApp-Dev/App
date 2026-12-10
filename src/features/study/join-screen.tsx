// 加入或建立群組 (study/join): join with a classmate's invite code, or make a
// group and get one to share.
import { router } from "expo-router";
import { useState } from "react";

import { icons } from "@/components/icons";
import { ButtonRow, ListScreen, Notice, Section, TextFieldRow } from "@/ui";

import { errorMessage, studyApi } from "./api";
import { cleanText } from "./model";

const INVITE = /^[A-HJ-KM-NP-Z2-9]{6}$/;

export default function JoinScreen() {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<"join" | "create" | null>(null);
  const [error, setError] = useState("");
  const invite = code.replace(/\s+/g, "").toUpperCase();

  async function go(kind: "join" | "create") {
    setBusy(kind);
    setError("");
    try {
      const { groupId } =
        kind === "join"
          ? await studyApi.joinGroup(invite)
          : await studyApi.createGroup(cleanText(name, 20));
      router.replace({
        pathname: "/(tabs)/campus/study/group",
        params: { id: groupId },
      });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(null);
    }
  }

  return (
    <ListScreen>
      <Section title="加入群組" footer="輸入同學分享的 6 碼邀請碼。">
        <TextFieldRow
          label="邀請碼"
          value={code}
          onChangeText={(value) => {
            setCode(value);
            setError("");
          }}
          maxLength={8}
          placeholder="例如 K7QF2M"
        />
        <ButtonRow
          label={busy === "join" ? "加入中…" : "加入"}
          icon={icons.group}
          prominent
          disabled={busy !== null || !INVITE.test(invite)}
          onPress={() => void go("join")}
        />
      </Section>
      <Section
        title="建立群組"
        footer="建立後會得到邀請碼，傳給同學就能一起卷。最多可以加入 5 個群組。"
      >
        <TextFieldRow
          label="群組名稱"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError("");
          }}
          maxLength={20}
          placeholder="例如 212 學測衝刺"
        />
        <ButtonRow
          label={busy === "create" ? "建立中…" : "建立"}
          icon={icons.add}
          disabled={busy !== null || !cleanText(name, 20)}
          onPress={() => void go("create")}
        />
      </Section>
      {error ? (
        <Section plain>
          <Notice tone="error" title={error} />
        </Section>
      ) : null}
    </ListScreen>
  );
}
