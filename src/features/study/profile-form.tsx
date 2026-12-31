// 學生驗證 (study/verify) and 個人資料 (study/profile). Verify: grade, class,
// seat, name, 學號 and nickname, then the code mailed to the school account
// ck{學號}@gl.ck.tp.edu.tw (never an address the student types, so nobody can
// claim another student's 學號). Profile: the same details, 學號 fixed. The
// class is picked from the grade's classes, as on 你是哪一班？ (typed only
// when the class list cannot load), and the main button waits until every
// field is filled, its footer naming what is left.
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

import { icons } from "@/components/icons";
import { useTimetables } from "@/features/schedule/use-timetables";
import { gradeOfClass } from "@/features/todo/school-days";
import { useScheduleStore } from "@/store/schedule";
import {
  ButtonRow,
  ChoiceGrid,
  ListScreen,
  Notice,
  PickerRow,
  Row,
  Section,
  TextBlock,
  TextFieldRow,
} from "@/ui";

import { errorMessage, studyApi, type VerifyPurpose } from "./api";
import {
  cleanStudentId,
  profileGaps,
  profilePayload,
  profileProblem,
  studentEmail,
  type ProfileForm,
} from "./model";
import { refreshStudentClaim, useStudentSession } from "./session";

const GRADES = [
  { label: "高一", value: "1" },
  { label: "高二", value: "2" },
  { label: "高三", value: "3" },
] as const;

/** Seconds before 重新寄送 works (the server allows one email a minute). */
const RESEND_SECONDS = 60;

function useCountdown(): [number, (seconds: number) => void] {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (until <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [until, now]);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return [
    left,
    (seconds) => {
      const at = Date.now();
      setNow(at);
      setUntil(at + seconds * 1000);
    },
  ];
}

export function ProfileFormScreen({ mode, purpose = "study" }: { mode: "verify" | "edit"; purpose?: VerifyPurpose }) {
  const session = useStudentSession();
  const student = session.status === "signedIn" ? session.student : null;
  const userClass = useScheduleStore((state) => state.userClass);
  const [form, setForm] = useState<ProfileForm>(() => {
    if (mode === "edit" && student) {
      return {
        grade: student.grade,
        classId: student.classId,
        seatNumber: String(student.seatNumber),
        name: student.name,
        nickname: student.nickname,
      };
    }
    // The class chosen on 你是哪一班？ is most likely the student's own.
    return {
      grade: gradeOfClass(userClass) ?? 1,
      classId: gradeOfClass(userClass) ? userClass : "",
      seatNumber: "",
      name: "",
      nickname: "",
    };
  });
  const [studentId, setStudentId] = useState("");
  const [step, setStep] = useState<"form" | "code">("form");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, startCooldown] = useCountdown();
  const timetable = useTimetables();

  const update = (patch: Partial<ProfileForm>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setError("");
  };
  const email = studentEmail(studentId);
  const gaps = profileGaps(form, mode === "verify" ? studentId : undefined);
  const gapsFooter = gaps.length > 0 ? `還沒填好：${gaps.join("、")}。` : undefined;
  const classes =
    timetable.data?.classIds.filter((id) => gradeOfClass(id) === form.grade) ??
    [];
  // A saved class the current list lacks still shows as chosen.
  if (form.classId && gradeOfClass(form.classId) === form.grade && !classes.includes(form.classId)) {
    classes.push(form.classId);
  }

  async function attempt(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(
        failure instanceof Error && !("code" in failure)
          ? failure.message
          : errorMessage(failure),
      );
    } finally {
      setBusy(false);
    }
  }

  function send() {
    const problem =
      profileProblem(form) ??
      (cleanStudentId(studentId) ? null : "學號是 6 到 8 位數字。");
    if (problem) {
      setError(problem);
      return;
    }
    void attempt(async () => {
      const result = await studyApi.requestCode(
        cleanStudentId(studentId),
        profilePayload(form),
        purpose,
      );
      setSentTo(result.email);
      setStep("code");
      setCode("");
      startCooldown(RESEND_SECONDS);
      AccessibilityInfo.announceForAccessibility(
        `驗證碼已寄到 ${result.email}`,
      );
    });
  }

  function verify() {
    void attempt(async () => {
      await studyApi.verifyCode(cleanStudentId(studentId), code);
      await refreshStudentClaim();
      AccessibilityInfo.announceForAccessibility("驗證完成");
      router.back();
    });
  }

  function save() {
    const problem = profileProblem(form);
    if (problem) {
      setError(problem);
      return;
    }
    void attempt(async () => {
      await studyApi.updateProfile(profilePayload(form));
      router.back();
    });
  }

  const errorNotice = error ? <Notice tone="error" title={error} /> : null;

  if (step === "code") {
    return (
      <ListScreen>
        <Section plain>
          <TextBlock text="輸入驗證碼" size="large" />
          <TextBlock
            text={`驗證碼已寄到 ${sentTo}，10 分鐘內有效。到學校信箱（Gmail）收信；找不到的話看看垃圾郵件。`}
            secondary
            selectable
          />
        </Section>
        <Section>
          <TextFieldRow
            label="驗證碼"
            value={code}
            onChangeText={(value) => {
              setCode(value);
              setError("");
            }}
            keyboard="code"
            maxLength={6}
            placeholder="6 位數字"
            autoFocus
          />
        </Section>
        {errorNotice ? <Section plain>{errorNotice}</Section> : null}
        <Section plain>
          <ButtonRow
            label={busy ? "驗證中…" : "驗證"}
            icon={icons.check}
            prominent
            disabled={busy || code.replace(/\s/g, "").length !== 6}
            onPress={verify}
          />
          <ButtonRow
            label={cooldown > 0 ? `重新寄送（${cooldown} 秒）` : "重新寄送"}
            icon={icons.mail}
            disabled={busy || cooldown > 0}
            onPress={send}
          />
          <ButtonRow
            label="修改資料"
            icon={icons.edit}
            disabled={busy}
            onPress={() => {
              setStep("form");
              setError("");
            }}
          />
        </Section>
      </ListScreen>
    );
  }

  return (
    <ListScreen>
      {mode === "verify" ? (
        <Section plain>
          <TextBlock text="驗證建中學生身分" size="large" />
        </Section>
      ) : null}
      <Section title="班級">
        <PickerRow
          variant="segmented"
          label="年級"
          value={String(form.grade)}
          options={GRADES}
          onChange={(value) => {
            const grade = Number(value) as 1 | 2 | 3;
            // Another grade's class cannot stay chosen.
            update({
              grade,
              classId: gradeOfClass(form.classId) === grade ? form.classId : "",
            });
          }}
        />
        {classes.length > 0 ? (
          <ChoiceGrid
            options={classes.map((id) => ({ label: id, value: id }))}
            value={form.classId || null}
            onChange={(classId) => update({ classId })}
            accessibilityLabel="班級"
          />
        ) : (
          <TextFieldRow
            label="班級"
            value={form.classId}
            onChangeText={(classId) => update({ classId })}
            keyboard="numeric"
            maxLength={3}
            placeholder="例如 212"
          />
        )}
        <TextFieldRow
          label="座號"
          value={form.seatNumber}
          onChangeText={(seatNumber) => update({ seatNumber })}
          keyboard="numeric"
          maxLength={2}
          placeholder="例如 7"
        />
      </Section>
      <Section title="基本資料" footer="暱稱會顯示在群組和排行裡，打開你分享或公開的筆記的同學也看得到。最多 16 個字。">
        <TextFieldRow
          label="姓名"
          value={form.name}
          onChangeText={(name) => update({ name })}
          maxLength={20}
          placeholder="真實姓名"
        />
        {mode === "verify" ? (
          <TextFieldRow
            label="學號"
            value={studentId}
            onChangeText={(value) => {
              setStudentId(value);
              setError("");
            }}
            keyboard="numeric"
            maxLength={8}
            placeholder="例如 1130524"
          />
        ) : (
          <Row title="學號" detail={student?.studentId ?? ""} />
        )}
        <TextFieldRow
          label="暱稱"
          value={form.nickname}
          onChangeText={(nickname) => update({ nickname })}
          maxLength={16}
          placeholder="同學看到的名字"
        />
      </Section>
      {mode === "verify" ? (
        <Section title="學校信箱" footer="驗證碼只會寄到學號對應的學校信箱。">
          <Row title={email || "ck學號@gl.ck.tp.edu.tw"} icon={icons.mail} />
        </Section>
      ) : null}
      {errorNotice ? <Section plain>{errorNotice}</Section> : null}
      <Section plain footer={gapsFooter}>
        {mode === "verify" ? (
          <ButtonRow
            label={busy ? "寄送中…" : "寄送驗證碼"}
            icon={icons.mail}
            prominent
            disabled={busy || gaps.length > 0}
            onPress={send}
          />
        ) : (
          <ButtonRow
            label={busy ? "儲存中…" : "儲存"}
            icon={icons.check}
            prominent
            disabled={busy || !student || gaps.length > 0}
            onPress={save}
          />
        )}
      </Section>
    </ListScreen>
  );
}
