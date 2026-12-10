// 建中卷王: the pure parts. Days are Taipei calendar days (UTC+8, no DST),
// like everything else at school. Times are milliseconds since the epoch.
//
// The server (CK-App-Admin firebase/students) and firestore.rules decide what
// is valid; the checks here mirror them so most mistakes never leave the phone.

/** Every 建中 student's school account is ck{學號}@gl.ck.tp.edu.tw. */
export const SCHOOL_DOMAIN = "gl.ck.tp.edu.tw";

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The app writes its status this often while studying; see `isStudying`. */
export const HEARTBEAT_MS = 3 * 60 * 1000;
/** A 讀書中 status not refreshed for this long is shown as 休息中: the app was closed. */
export const STALE_MS = 8 * 60 * 1000;
/** Local progress is saved this often, so a killed app loses at most this much. */
export const CHECKPOINT_MS = 30 * 1000;

export const DEFAULT_SUBJECTS = [
  "國文",
  "英文",
  "數學",
  "生物",
  "物理",
  "化學",
  "地科",
  "歷史",
  "地理",
  "公民",
] as const;
export const MAX_SUBJECTS = 20;
/** firestore.rules allows a 20-character subject in the public status; 12 keeps rows tidy. */
export const MAX_SUBJECT_LENGTH = 12;

/** A student's private details (students/{學號}); only they and the server read it. */
export interface Student {
  studentId: string;
  email: string;
  name: string;
  grade: 1 | 2 | 3;
  classId: string;
  seatNumber: number;
  nickname: string;
  groupIds: string[];
}

/** What other students see (studyProfiles/{學號}). */
export interface StudyProfile {
  id: string;
  nickname: string;
  grade: number;
  classId: string;
  status: "idle" | "studying";
  subject: string;
  /** When the current status (or the last write while studying) began. */
  statusSince: number;
  /** The Taipei day daySeconds counts, "YYYY-MM-DD". */
  day: string;
  /** Seconds studied that day up to statusSince. */
  daySeconds: number;
  updatedAt: number;
}

export interface StudyGroup {
  id: string;
  name: string;
  ownerId: string;
  memberIds: string[];
  inviteCode: string;
}

/** The Taipei day of `ms`, "YYYY-MM-DD". */
export function taipeiDay(ms: number): string {
  return new Date(ms + TAIPEI_OFFSET_MS).toISOString().slice(0, 10);
}

/** Midnight (Taipei) that starts the day of `ms`. */
export function taipeiDayStart(ms: number): number {
  return (
    Math.floor((ms + TAIPEI_OFFSET_MS) / DAY_MS) * DAY_MS - TAIPEI_OFFSET_MS
  );
}

/** The `count` days ending with the day of `ms`, newest first. */
export function recentDays(ms: number, count: number): string[] {
  const start = taipeiDayStart(ms);
  return Array.from({ length: count }, (_, index) =>
    taipeiDay(start - index * DAY_MS),
  );
}

/** The whole seconds from `from` to `to`, split at each Taipei midnight. */
export function splitByDay(
  from: number,
  to: number,
): { day: string; seconds: number }[] {
  const parts: { day: string; seconds: number }[] = [];
  let cursor = from;
  while (cursor < to) {
    const end = Math.min(to, taipeiDayStart(cursor) + DAY_MS);
    const seconds = Math.floor(end / 1000) - Math.floor(cursor / 1000);
    if (seconds > 0) parts.push({ day: taipeiDay(cursor), seconds });
    cursor = end;
  }
  return parts;
}

/** Seconds per subject, per day. */
export type DayTotals = Record<string, Record<string, number>>;

/** `days` with the time from `from` to `to` added to `subject`. */
export function addStudyTime(
  days: DayTotals,
  subject: string,
  from: number,
  to: number,
): DayTotals {
  const next = { ...days };
  for (const { day, seconds } of splitByDay(from, to)) {
    const subjects = { ...next[day] };
    subjects[subject] = Math.min(86_400, (subjects[subject] ?? 0) + seconds);
    next[day] = subjects;
  }
  return next;
}

export function dayTotal(subjects: Record<string, number> | undefined): number {
  return Math.min(
    86_400,
    Object.values(subjects ?? {}).reduce((sum, seconds) => sum + seconds, 0),
  );
}

/** Keeps the larger figure of each subject: another device's history merged in. */
export function mergeDay(
  local: Record<string, number> | undefined,
  remote: Record<string, unknown>,
): Record<string, number> {
  const merged = { ...local };
  for (const [subject, value] of Object.entries(remote)) {
    if (
      typeof value === "number" &&
      Number.isFinite(value) &&
      value > (merged[subject] ?? 0)
    )
      merged[subject] = Math.min(86_400, Math.floor(value));
  }
  return merged;
}

/** Whether the profile's 讀書中 is current, not left over from a closed app. */
export function isStudying(profile: StudyProfile, now: number): boolean {
  return profile.status === "studying" && now - profile.updatedAt < STALE_MS;
}

/** Seconds the profile has studied on `today`, counting a session in progress. */
export function liveSeconds(
  profile: StudyProfile,
  now: number,
  today = taipeiDay(now),
): number {
  let seconds = profile.day === today ? profile.daySeconds : 0;
  if (isStudying(profile, now)) {
    // Only the part of the session since today's midnight.
    const since = Math.max(profile.statusSince, taipeiDayStart(now));
    seconds += Math.max(0, Math.floor((now - since) / 1000));
  }
  return Math.min(86_400, seconds);
}

/** Profiles by today's time, most first, then by nickname. */
export function ranked(
  profiles: readonly StudyProfile[],
  now: number,
): { profile: StudyProfile; seconds: number }[] {
  const today = taipeiDay(now);
  return profiles
    .map((profile) => ({ profile, seconds: liveSeconds(profile, now, today) }))
    .sort(
      (a, b) =>
        b.seconds - a.seconds ||
        a.profile.nickname.localeCompare(b.profile.nickname, "zh-Hant"),
    );
}

/**
 * The daySeconds to write: the server's figure for today plus what this
 * device studied since its last successful write, never more than
 * firestore.rules allows (the time since the server's last update, plus a
 * margin, less a minute for clock differences).
 */
export function nextDaySeconds(
  remote: Pick<StudyProfile, "day" | "daySeconds" | "updatedAt">,
  today: string,
  unsynced: number,
  now: number,
): number {
  const base = remote.day === today ? remote.daySeconds : 0;
  const allowed = Math.max(0, Math.floor((now - remote.updatedAt) / 1000) + 60);
  return Math.min(
    86_400,
    base + Math.min(Math.max(0, Math.floor(unsynced)), allowed),
  );
}

/** 1:05:09 */
export function clock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** 2 小時 5 分 / 12 分 / 0 分 */
export function duration(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? (m > 0 ? `${h} 小時 ${m} 分` : `${h} 小時`) : `${m} 分`;
}

// Input ---------------------------------------------------------------------

function asciiDigits(text: string): string {
  return text.replace(/[０-９]/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) - 0xfee0),
  );
}

/** A 學號: 6–8 digits; '' for anything else. */
export function cleanStudentId(value: string): string {
  const id = asciiDigits(value).replace(/\s+/g, "");
  return /^\d{6,8}$/.test(id) ? id : "";
}

export function studentEmail(studentId: string): string {
  const id = cleanStudentId(studentId);
  return id ? `ck${id}@${SCHOOL_DOMAIN}` : "";
}

const INVISIBLE =
  /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g;

export function cleanText(value: string, max: number): string {
  const text = value.replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
  return text.length > 0 && [...text].length <= max ? text : "";
}

export interface ProfileForm {
  grade: 1 | 2 | 3;
  classId: string;
  seatNumber: string;
  name: string;
  nickname: string;
}

/** The form's first problem in words, or null when it can be sent. */
export function profileProblem(form: ProfileForm): string | null {
  const classId = asciiDigits(form.classId).trim();
  if (!/^[123]\d{2}$/.test(classId) || classId.endsWith("00"))
    return "班級是三位數，例如 212。";
  if (Number(classId[0]) !== form.grade)
    return `${classId} 班不是${["", "高一", "高二", "高三"][form.grade]}的班級。`;
  const seat = Number(asciiDigits(form.seatNumber).trim());
  if (!Number.isInteger(seat) || seat < 1 || seat > 60)
    return "座號是 1 到 60 的數字。";
  if (!cleanText(form.name, 20)) return "請填寫姓名（20 字以內）。";
  if (!cleanText(form.nickname, 16)) return "請填寫暱稱（16 字以內）。";
  return null;
}

/**
 * The fields still empty or wrong, in the form's order, e.g. ["班級", "座號"],
 * so the form can say what is left before 寄送驗證碼 works. Pass `studentId`
 * to check the 學號 too (the verify form; the profile form cannot change it).
 */
export function profileGaps(form: ProfileForm, studentId?: string): string[] {
  const gaps: string[] = [];
  const classId = asciiDigits(form.classId).trim();
  if (!/^[123]\d{2}$/.test(classId) || classId.endsWith("00") || Number(classId[0]) !== form.grade)
    gaps.push("班級");
  const seat = Number(asciiDigits(form.seatNumber).trim());
  if (!form.seatNumber.trim() || !Number.isInteger(seat) || seat < 1 || seat > 60)
    gaps.push("座號");
  if (!cleanText(form.name, 20)) gaps.push("姓名");
  if (studentId !== undefined && !cleanStudentId(studentId)) gaps.push("學號");
  if (!cleanText(form.nickname, 16)) gaps.push("暱稱");
  return gaps;
}

/**
 * Why `name` cannot join `subjects`, or null when it can or is still empty
 * (the 新增 button stays off for an empty name without a message).
 */
export function subjectProblem(name: string, subjects: readonly string[]): string | null {
  const subject = name.trim();
  if (!subject) return null;
  if ([...subject].length > MAX_SUBJECT_LENGTH) return `科目名稱最多 ${MAX_SUBJECT_LENGTH} 個字。`;
  if (subjects.includes(subject)) return `已經有「${subject}」了。`;
  if (subjects.length >= MAX_SUBJECTS) return `最多 ${MAX_SUBJECTS} 個科目，先刪掉用不到的再新增。`;
  return null;
}

/** The form as the server takes it; call only when profileProblem() is null. */
export function profilePayload(form: ProfileForm) {
  return {
    grade: form.grade,
    classId: asciiDigits(form.classId).trim(),
    seatNumber: Number(asciiDigits(form.seatNumber).trim()),
    name: cleanText(form.name, 20),
    nickname: cleanText(form.nickname, 16),
  };
}

export const GRADE_NAMES = { 1: "高一", 2: "高二", 3: "高三" } as Record<
  number,
  string
>;

/** 高二 212 */
export function classLabel(profile: {
  grade: number;
  classId: string;
}): string {
  return [GRADE_NAMES[profile.grade], profile.classId]
    .filter(Boolean)
    .join(" ");
}

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

/** 12月9日 週三, for a "YYYY-MM-DD" day. */
export function dayLabel(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return `${month}月${date}日 週${WEEKDAYS[weekday]}`;
}
