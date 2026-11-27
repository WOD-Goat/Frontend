import { programsService } from "@/api/services";
import LeaderboardView from "@/components/workouts/LeaderboardView";
import { useLocalSearchParams } from "expo-router";

/** Who submitted a program day-workout, for program admins. */
export default function ProgramLeaderboardScreen() {
  const { programId, workoutId } = useLocalSearchParams<{
    programId: string;
    workoutId: string;
  }>();

  return (
    <LeaderboardView
      resultsKey={programId && workoutId ? `${programId}/${workoutId}` : ""}
      fallbackTitle="Program Workout"
      fetchPage={async (params) => {
        const response = await programsService.getLeaderboard(programId, workoutId, params);
        const data = response.data;
        return {
          success: response.success,
          message: response.message,
          data: data && { ...data, dateLabel: `Day ${data.dayNumber}` },
        };
      }}
    />
  );
}
