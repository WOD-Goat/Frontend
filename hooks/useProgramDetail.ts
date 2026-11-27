import { getMembership, programsService } from "@/api/services/programs";
import { useLiveData } from "@/hooks/useLiveData";
import type { Program, ProgramProgress, ProgramWorkout } from "@/types";
import { parseProgress } from "@/utils/programDays";
import { useCallback } from "react";

export interface ProgramDetail {
  program: Program;
  workouts: ProgramWorkout[];
  progress: ProgramProgress | null;
  /** False only for an admin who has not joined the program. */
  isMember: boolean;
}

const getUnlockAt = (detail: ProgramDetail) => detail.progress?.nextUnlockAt ?? null;

/** Data of the program screen, kept fresh while it is focused. */
export function useProgramDetail(id: string) {
  const fetchDetail = useCallback(async (): Promise<ProgramDetail> => {
    const [programRes, workoutsRes] = await Promise.all([
      programsService.getProgramById(id),
      programsService.getProgramWorkouts(id),
    ]);
    if (!programRes.success || !programRes.data) {
      throw new Error(programRes.message || "Program not found");
    }
    if (!workoutsRes.success || !workoutsRes.data) {
      throw new Error(workoutsRes.message || "Failed to load program");
    }
    const program = programRes.data;
    const workouts = workoutsRes.data;
    if (!program.isAdmin) {
      return { program, workouts, progress: parseProgress(workoutsRes), isMember: true };
    }
    const membership = await getMembership(id);
    return {
      program,
      workouts,
      progress: membership ? parseProgress(membership) : null,
      isMember: !!membership,
    };
  }, [id]);

  const { update, ...live } = useLiveData(fetchDetail, getUnlockAt, "Failed to load program");

  /** Shows progress returned by a write right away, then reloads everything. */
  const applyProgress = useCallback(
    (progress: ProgramProgress) => update((detail) => ({ ...detail, progress })),
    [update],
  );

  const applyJoinCode = useCallback(
    (joinCode: string) =>
      update((detail) => ({ ...detail, program: { ...detail.program, joinCode } })),
    [update],
  );

  return { ...live, applyProgress, applyJoinCode };
}
