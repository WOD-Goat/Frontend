// Pure helpers for the program screen. Day state comes only from the server's
// progress block and the workout list, never from calendar dates.
import type { ProgramProgress } from "@/types/program";

export type ProgramDayState =
  | "rest"
  | "missed"
  | "done"
  | "today" // current day, can be submitted
  | "locked" // current day, opens at nextUnlockAt
  | "notStarted" // day 1 before the start date
  | "upcoming"
  | "unknown"; // no progress, or a day the server says nothing about

/** `null` when the response carries no progress (program admins). */
export function parseProgress(source: Partial<ProgramProgress>): ProgramProgress | null {
  const { currentDayNumber, completedDays } = source;
  if (typeof currentDayNumber !== "number" || !Array.isArray(completedDays)) return null;
  return {
    currentDayNumber,
    completedDays,
    isComplete: source.isComplete ?? false,
    isRestDay: source.isRestDay ?? false,
    restDays: source.restDays ?? [],
    missedDays: source.missedDays ?? [],
    nextUnlockAt: source.nextUnlockAt ?? null,
    progressPct: source.progressPct ?? 0,
    followThroughPct: source.followThroughPct ?? null,
    missedCount: source.missedCount ?? source.missedDays?.length ?? 0,
  };
}

/**
 * The API has no "not started" flag. Before the start date day 1 is locked with
 * nothing completed or missed, which cannot happen once the program has started.
 */
export function isNotStarted(progress: ProgramProgress): boolean {
  return (
    !progress.isComplete &&
    progress.currentDayNumber === 1 &&
    progress.completedDays.length === 0 &&
    progress.missedDays.length === 0 &&
    progress.nextUnlockAt !== null
  );
}

export function getDayState(
  dayNumber: number,
  hasWorkout: boolean,
  progress: ProgramProgress | null,
): ProgramDayState {
  // A day passed as rest stays rest even if a workout was added to it later.
  if (progress?.restDays.includes(dayNumber) || !hasWorkout) return "rest";
  if (!progress) return "unknown";
  if (progress.missedDays.includes(dayNumber)) return "missed";
  if (progress.completedDays.includes(dayNumber)) return "done";
  if (!progress.isComplete && dayNumber === progress.currentDayNumber) {
    if (isNotStarted(progress)) return "notStarted";
    if (progress.isRestDay) return "rest";
    return progress.nextUnlockAt ? "locked" : "today";
  }
  return progress.isComplete || dayNumber > progress.currentDayNumber ? "upcoming" : "unknown";
}

export function canSkipTo(
  dayNumber: number,
  state: ProgramDayState,
  progress: ProgramProgress | null,
): boolean {
  return (
    !!progress &&
    !progress.isComplete &&
    !isNotStarted(progress) &&
    state === "upcoming" &&
    dayNumber > progress.currentDayNumber
  );
}

export interface SkipPreview {
  missedDays: number[];
  passesRestDays: boolean;
  /** The current day is locked, so the target day keeps that lock. */
  targetLocked: boolean;
}

/** What a skip to `toDay` is expected to do. The server result is authoritative. */
export function getSkipPreview(
  toDay: number,
  workoutDays: ReadonlySet<number>,
  progress: ProgramProgress,
): SkipPreview {
  const missedDays: number[] = [];
  let passesRestDays = false;
  for (let day = progress.currentDayNumber; day < toDay; day++) {
    if (progress.completedDays.includes(day)) continue;
    const isRest =
      !workoutDays.has(day) || (day === progress.currentDayNumber && progress.isRestDay);
    if (isRest) passesRestDays = true;
    else missedDays.push(day);
  }
  return { missedDays, passesRestDays, targetLocked: progress.nextUnlockAt !== null };
}

/** "Day 4", "Days 4, 5" or, for long lists, "Days 4, 5, 6, 7, 8 … 20". */
export function formatDayList(days: number[], shown = 5): string {
  if (days.length === 0) return "";
  if (days.length === 1) return `Day ${days[0]}`;
  if (days.length <= shown + 1) return `Days ${days.join(", ")}`;
  return `Days ${days.slice(0, shown).join(", ")} … ${days[days.length - 1]}`;
}

/** Completed workout days (rest days excluded). */
export function countDoneWorkouts(progress: ProgramProgress): number {
  return progress.completedDays.filter((d) => !progress.restDays.includes(d)).length;
}

export function clampDay(dayNumber: number, durationDays: number): number {
  return Math.min(Math.max(dayNumber, 1), Math.max(durationDays, 1));
}

/** "7h 24m" or "24m", rounded up to whole minutes. */
export function formatTimeLeft(msLeft: number): string {
  const totalMinutes = Math.max(0, Math.ceil(msLeft / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export function formatCountdown(msLeft: number): string {
  return msLeft <= 0 ? "Opening now" : `Opens in ${formatTimeLeft(msLeft)}`;
}

/** What the program workout screen offers for a day. */
export type WorkoutDayStatus =
  | { kind: "open" } // can be submitted
  | { kind: "submitted" }
  | { kind: "locked"; unlockAt: string }
  | { kind: "upcoming"; currentDay: number }
  /** The current day is a rest day, so there is nothing to complete first. */
  | { kind: "afterRest"; tomorrow: boolean }
  | { kind: "notStarted"; startsAt: string }
  | { kind: "missed" }
  | { kind: "rest" }
  | { kind: "programComplete" }
  | { kind: "unavailable" }; // a day the server says nothing about

export function getWorkoutDayStatus(
  dayNumber: number,
  hasSubmitted: boolean,
  progress: ProgramProgress | null,
): WorkoutDayStatus {
  if (hasSubmitted) return { kind: "submitted" };
  // Without progress the server stays the only gate.
  if (!progress) return { kind: "open" };

  const state = getDayState(dayNumber, true, progress);
  if (state === "done") return { kind: "submitted" };
  if (state === "rest" || state === "missed") return { kind: state };
  if (progress.isComplete) return { kind: "programComplete" };
  if (isNotStarted(progress) && progress.nextUnlockAt) {
    return { kind: "notStarted", startsAt: progress.nextUnlockAt };
  }
  if (state === "today") return { kind: "open" };
  if (state === "locked" && progress.nextUnlockAt) {
    return { kind: "locked", unlockAt: progress.nextUnlockAt };
  }
  if (state === "upcoming") {
    if (progress.isRestDay) {
      // "Tomorrow" only when today is the rest day and this day follows it directly.
      const tomorrow =
        progress.nextUnlockAt === null && dayNumber === progress.currentDayNumber + 1;
      return { kind: "afterRest", tomorrow };
    }
    return { kind: "upcoming", currentDay: progress.currentDayNumber };
  }
  return { kind: "unavailable" };
}

/** Message after a program submit, from the progress read after it. */
export function getSubmitMessage(progress: ProgramProgress | null): string {
  if (progress?.isComplete) return "Program complete 🎉";
  if (progress?.nextUnlockAt) {
    return `Workout saved. Day ${progress.currentDayNumber} unlocks tomorrow`;
  }
  return "Workout saved";
}

/**
 * Whether a program day listed in the week feed is the current day and still
 * locked. Before the start date it counts as upcoming, not locked.
 */
export function isLockedFeedDay(
  dayNumber: number | undefined,
  progress: ProgramProgress | null,
  now: number,
): boolean {
  return (
    !!progress &&
    !progress.isComplete &&
    !progress.isRestDay &&
    !isNotStarted(progress) &&
    dayNumber === progress.currentDayNumber &&
    progress.nextUnlockAt !== null &&
    Date.parse(progress.nextUnlockAt) > now
  );
}

/**
 * Toast after joining a program. `sentDate` is the YYYY-MM-DD that was sent,
 * `storedStart` the start date the server answered with.
 */
export function getJoinMessage(
  programName: string,
  restored: boolean,
  storedStart: string | undefined,
  sentDate: string,
): string {
  if (!restored) return `Joined "${programName}"!`;
  const message = "Welcome back, your progress was restored";
  if (!storedStart || Number.isNaN(Date.parse(storedStart))) return message;
  // A stored date is a midnight in the athlete's timezone or a moment of that day.
  const sameDate =
    toLocalDateString(new Date(storedStart)) === sentDate ||
    toLocalDateString(startDateFromUnlock(storedStart)) === sentDate;
  return sameDate ? message : `${message}. Your original start date is kept`;
}

/**
 * Before the start, `nextUnlockAt` is the midnight (athlete timezone) that
 * starts the start date. Reading it 12 hours later gives that calendar date on
 * a phone within 12 hours of the athlete's timezone.
 */
export function startDateFromUnlock(nextUnlockAt: string): Date {
  return new Date(Date.parse(nextUnlockAt) + 12 * 60 * 60 * 1000);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon, 3 Mar" in the phone's timezone. */
export function formatStartDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** The phone-local calendar date as YYYY-MM-DD. */
export function toLocalDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Progress fetched at `fetchedAt` is out of date: the lock ran out or the day changed. */
export function isProgressStale(
  nextUnlockAt: string | null,
  fetchedAt: number,
  now: number,
): boolean {
  if (toLocalDateString(new Date(fetchedAt)) !== toLocalDateString(new Date(now))) return true;
  return nextUnlockAt !== null && Date.parse(nextUnlockAt) <= now;
}
