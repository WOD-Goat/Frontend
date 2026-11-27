import { apiClient } from "@/api/client";
import { API_ENDPOINTS } from "@/api/endpoints";
import type {
  AdminProgramsResponse,
  JoinProgramResponse,
  MemberProgram,
  MemberProgramsResponse,
  ProgramJoinCodeResponse,
  ProgramLeaderboardResponse,
  ProgramLookupResponse,
  ProgramMembersResponse,
  ProgramMemberStatsResponse,
  ProgramProgressResponse,
  ProgramResponse,
  ProgramWorkoutResponse,
  ProgramWorkoutsResponse,
  UpdateProgramWorkoutData,
} from "@/types";
import type { ApiResponse } from "@/types/common";

/**
 * The caller's membership of a program, or `null`. For program admins, whose
 * workout reads carry no progress even when they also joined.
 */
export async function getMembership(id: string): Promise<MemberProgram | null> {
  const response = await programsService.getMemberPrograms();
  if (!response.success || !response.data) {
    throw new Error(response.message || "Failed to load program");
  }
  return response.data.find((program) => program.id === id) ?? null;
}

export const programsService = {
  /**
   * Look up a program by join code without joining (used to preview the
   * program and prompt for a start date before the athlete commits).
   */
  lookupByCode: async (code: string): Promise<ProgramLookupResponse> => {
    const response = await apiClient.get<ProgramLookupResponse>(
      API_ENDPOINTS.PROGRAMS.LOOKUP_BY_CODE(code),
    );
    return response as unknown as ProgramLookupResponse;
  },

  /**
   * Join a program via join code. `startDate` is YYYY-MM-DD; leave it out to
   * start today (the server uses the athlete's own today). Rejoining restores
   * earlier progress.
   */
  joinProgram: async (code: string, startDate?: string): Promise<JoinProgramResponse> => {
    const response = await apiClient.post<JoinProgramResponse>(
      API_ENDPOINTS.PROGRAMS.JOIN,
      { code, startDate },
    );
    return response as unknown as JoinProgramResponse;
  },

  /**
   * Programs the current user is enrolled in as an athlete
   */
  getMemberPrograms: async (): Promise<MemberProgramsResponse> => {
    const response = await apiClient.get<MemberProgramsResponse>(
      API_ENDPOINTS.PROGRAMS.GET_MEMBER_PROGRAMS,
    );
    return response as unknown as MemberProgramsResponse;
  },

  /**
   * Programs the current user administers (coach view)
   */
  getMyPrograms: async (): Promise<AdminProgramsResponse> => {
    const response = await apiClient.get<AdminProgramsResponse>(
      API_ENDPOINTS.PROGRAMS.GET_MY_PROGRAMS,
    );
    return response as unknown as AdminProgramsResponse;
  },

  /**
   * Get a program's summary
   */
  getProgramById: async (id: string): Promise<ProgramResponse> => {
    const response = await apiClient.get<ProgramResponse>(
      API_ENDPOINTS.PROGRAMS.GET_BY_ID(id),
    );
    return response as unknown as ProgramResponse;
  },

  /**
   * Get all day-workouts for a program (full syllabus), with the caller's
   * progress block attached (members only)
   */
  getProgramWorkouts: async (id: string): Promise<ProgramWorkoutsResponse> => {
    const response = await apiClient.get<ProgramWorkoutsResponse>(
      API_ENDPOINTS.PROGRAMS.GET_WORKOUTS(id),
    );
    return response as unknown as ProgramWorkoutsResponse;
  },

  /**
   * Get a specific program day-workout
   */
  getProgramWorkout: async (
    id: string,
    workoutId: string,
  ): Promise<ProgramWorkoutResponse> => {
    const response = await apiClient.get<ProgramWorkoutResponse>(
      API_ENDPOINTS.PROGRAMS.GET_WORKOUT(id, workoutId),
    );
    return response as unknown as ProgramWorkoutResponse;
  },

  /**
   * Submit results for a program day-workout
   */
  submitProgramWorkout: async (
    id: string,
    workoutId: string,
    results: import("@/types").ResultData[],
    comment?: string | null,
  ): Promise<ApiResponse> => {
    const body: Record<string, unknown> = { results };
    if (comment) body.comment = comment;
    const response = await apiClient.post<ApiResponse>(
      API_ENDPOINTS.PROGRAMS.SUBMIT_WORKOUT(id, workoutId),
      body,
    );
    return response as unknown as ApiResponse;
  },

  /**
   * Skip forward to a later day. Uncompleted workout days passed over become
   * missed. Returns the updated progress.
   */
  skipToDay: async (id: string, toDay: number): Promise<ProgramProgressResponse> => {
    const response = await apiClient.post<ProgramProgressResponse>(
      API_ENDPOINTS.PROGRAMS.SKIP(id),
      { toDay },
    );
    return response as unknown as ProgramProgressResponse;
  },

  /**
   * Change the start date of a program that has not started yet
   * (`startDate` as YYYY-MM-DD, or the current moment for "today"). Returns the
   * updated progress.
   */
  updateStartDate: async (
    id: string,
    startDate: string,
  ): Promise<ProgramProgressResponse> => {
    const response = await apiClient.patch<ProgramProgressResponse>(
      API_ENDPOINTS.PROGRAMS.START_DATE(id),
      { startDate },
    );
    return response as unknown as ProgramProgressResponse;
  },

  /**
   * One page of a program's athletes (admins only). `cursor` is the previous
   * page's `nextCursor`.
   */
  getMembers: async (
    id: string,
    limit: number,
    cursor?: string | null,
  ): Promise<ProgramMembersResponse> => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    const response = await apiClient.get<ProgramMembersResponse>(
      `${API_ENDPOINTS.PROGRAMS.GET_MEMBERS(id)}?${params.toString()}`,
    );
    return response as unknown as ProgramMembersResponse;
  },

  /**
   * One athlete's progress in a program (admins only)
   */
  getMemberStats: async (id: string, userId: string): Promise<ProgramMemberStatsResponse> => {
    const response = await apiClient.get<ProgramMemberStatsResponse>(
      API_ENDPOINTS.PROGRAMS.GET_MEMBER(id, userId),
    );
    return response as unknown as ProgramMemberStatsResponse;
  },

  /**
   * Remove an athlete (admins). Their progress is kept and restored on rejoin.
   */
  removeMember: async (id: string, userId: string): Promise<ApiResponse> => {
    const response = await apiClient.delete<ApiResponse>(
      API_ENDPOINTS.PROGRAMS.GET_MEMBER(id, userId),
    );
    return response as unknown as ApiResponse;
  },

  /**
   * Replace the join code (admins). The old code stops working.
   */
  regenerateCode: async (id: string): Promise<ProgramJoinCodeResponse> => {
    const response = await apiClient.post<ProgramJoinCodeResponse>(
      API_ENDPOINTS.PROGRAMS.GENERATE_CODE(id),
    );
    return response as unknown as ProgramJoinCodeResponse;
  },

  /**
   * Change a day-workout's content (admins). Only the fields given are changed.
   */
  updateProgramWorkout: async (
    id: string,
    workoutId: string,
    data: UpdateProgramWorkoutData,
  ): Promise<ApiResponse> => {
    const response = await apiClient.put<ApiResponse>(
      API_ENDPOINTS.PROGRAMS.GET_WORKOUT(id, workoutId),
      data,
    );
    return response as unknown as ApiResponse;
  },

  /**
   * Submitted results of a day-workout, newest first (admins)
   */
  getLeaderboard: async (
    id: string,
    workoutId: string,
    params: { limit: number; startAfter?: string },
  ): Promise<ProgramLeaderboardResponse> => {
    const query = new URLSearchParams({ limit: String(params.limit) });
    if (params.startAfter) query.set("startAfter", params.startAfter);
    const response = await apiClient.get<ProgramLeaderboardResponse>(
      `${API_ENDPOINTS.PROGRAMS.LEADERBOARD(id, workoutId)}?${query.toString()}`,
    );
    return response as unknown as ProgramLeaderboardResponse;
  },

  /**
   * Leave a program
   */
  leaveProgram: async (id: string, userId: string): Promise<ApiResponse> => {
    const response = await apiClient.delete<ApiResponse>(
      API_ENDPOINTS.PROGRAMS.LEAVE(id, userId),
    );
    return response as unknown as ApiResponse;
  },
};
