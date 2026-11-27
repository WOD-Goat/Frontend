// Program Types (athlete view and read-only coach view — program management happens in CoachDashboard web)
import type { ResultData, WODData } from "./workout";
import type { LeaderboardUserResult, VideoLibraryEntry } from "./group";

export interface Program {
  id: string;
  name: string;
  description?: string | null;
  durationDays: number;
  createdBy?: string;
  adminIds?: string[];
  joinCode?: string;
  createdAt?: Date;
  isAdmin?: boolean;
  /** Admins only: someone has joined, so days and WOD lists are fixed. */
  editLocked?: boolean;
}

export interface ProgramResponse {
  success: boolean;
  data: Program;
  message?: string;
}

// Row shape returned by GET /api/programs/member-programs (Groups-tab list, joined programs).
// It also carries the progress block.
export interface MemberProgram
  extends Partial<Omit<ProgramProgress, "currentDayNumber" | "isComplete">> {
  id: string;
  name: string;
  description?: string | null;
  durationDays: number;
  startDate: Date;
  currentDayNumber: number;
  isComplete: boolean;
}

export interface MemberProgramsResponse {
  success: boolean;
  data: MemberProgram[];
  message?: string;
}

// Row shape returned by GET /api/programs/my-programs (programs the caller administers).
export interface AdminProgram {
  id: string;
  name: string;
  description?: string | null;
  durationDays: number;
  createdBy: string;
  adminIds: string[];
  joinCode: string;
  createdAt: string;
  memberCount: number;
}

export interface AdminProgramsResponse {
  success: boolean;
  data: AdminProgram[];
  message?: string;
}

/** A row of GET /api/programs/:id/members. */
export interface ProgramMember extends ProgramProgress {
  userId: string;
  name: string | null;
  profilePictureUrl: string | null;
  startDate: string;
  joinedAt: string;
}

export interface ProgramMembersResponse {
  success: boolean;
  data: ProgramMember[];
  nextCursor: string | null;
  message?: string;
}

export interface ProgramSkip {
  fromDay: number;
  toDay: number;
  at: string;
  /** "migration" marks days passed before progress was tracked. */
  reason?: string;
}

export interface ProgramSubmission {
  workoutId: string;
  workoutTitle: string | null;
  dayNumber: number;
  submittedAt: string | null;
  results: ResultData[];
}

/**
 * GET /api/programs/:id/members/:userId. For a program admin there is no
 * progress: `startDate` and `currentDayNumber` are `null` and the rest of the
 * progress block and `skips` are missing.
 */
export interface ProgramMemberStats
  extends Partial<Omit<ProgramProgress, "currentDayNumber">> {
  member: {
    uid: string;
    name: string | null;
    nickname: string | null;
    profilePictureUrl: string | null;
  };
  personalStats: { currentStreak: number; longestStreak: number };
  programStats: {
    totalWorkouts: number;
    completedWorkouts: number;
    completionRate: number | null;
  };
  startDate: string | null;
  currentDayNumber: number | null;
  skips?: ProgramSkip[];
  recentSubmissions: ProgramSubmission[];
}

export interface ProgramMemberStatsResponse {
  success: boolean;
  data: ProgramMemberStats;
  message?: string;
}

export interface ProgramJoinCodeResponse {
  success: boolean;
  data: { joinCode: string };
  message?: string;
}

/** Fields of PUT /api/programs/:id/workouts/:workoutId the app changes. */
export interface UpdateProgramWorkoutData {
  title?: string | null;
  notes?: string | null;
  wods?: WODData[];
}

export interface ProgramLeaderboardResponse {
  success: boolean;
  data: {
    workoutId: string;
    workoutTitle: string | null;
    dayNumber: number;
    nextCursor: string | null;
    results: LeaderboardUserResult[];
  };
  message?: string;
}

export interface JoinProgramResponse {
  success: boolean;
  data?: {
    programId: string;
    programName: string;
    startDate: string;
    /** Progress from an earlier membership came back. */
    restored?: boolean;
  };
  message?: string;
}

export interface ProgramLookup {
  id: string;
  name: string;
  description?: string | null;
  durationDays: number;
}

export interface ProgramLookupResponse {
  success: boolean;
  data: ProgramLookup;
  message?: string;
}

// Result of POST /api/join/resolve — Group codes join immediately,
// Program codes only preview (client still picks a start date before
// actually joining via POST /api/programs/join)
export type ResolveJoinCode =
  | { type: "group"; groupId: string; groupName: string }
  | { type: "program"; id: string; name: string; description?: string | null; durationDays: number };

export interface ResolveJoinCodeResponse {
  success: boolean;
  data: ResolveJoinCode;
  message?: string;
}

export interface ProgramWorkout {
  id: string;
  programId: string;
  dayNumber: number; // 1-based. week = ceil(dayNumber/7), weekday = ((dayNumber-1)%7)+1
  title?: string | null;
  notes?: string | null;
  wodType?: "structured" | "raw";
  wods: WODData[];
  referenceLinks?: VideoLibraryEntry[];
  createdBy?: string;
  createdAt?: Date;
  hasSubmitted?: boolean;
  userResult?: {
    userId: string;
    userName: string;
    submittedAt: Date;
    results: ResultData[];
    comment?: string | null;
  } | null;
  /** The caller's progress; only on get by id, and omitted for program admins. */
  progress?: ProgramProgress;
}

export interface ProgramWorkoutResponse {
  success: boolean;
  data: ProgramWorkout;
  message?: string;
}

/** The caller's progress in a program (see "Progress block" in the API spec). */
export interface ProgramProgress {
  currentDayNumber: number; // durationDays + 1 once finished
  isComplete: boolean;
  isRestDay: boolean;
  completedDays: number[]; // includes rest days
  restDays: number[]; // subset of completedDays
  missedDays: number[];
  nextUnlockAt: string | null; // ISO instant while the current day is locked
  progressPct: number;
  followThroughPct: number | null;
  missedCount: number;
}

export interface ProgramProgressResponse {
  success: boolean;
  data: ProgramProgress;
  message?: string;
}

// The progress fields are top level, and omitted for program admins
export interface ProgramWorkoutsResponse extends Partial<ProgramProgress> {
  success: boolean;
  count: number;
  data: ProgramWorkout[];
  message?: string;
}
