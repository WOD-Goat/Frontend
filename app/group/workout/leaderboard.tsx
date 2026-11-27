import { groupsService } from "@/api/services";
import LeaderboardView from "@/components/workouts/LeaderboardView";
import { useLocalSearchParams } from "expo-router";

export default function LeaderboardScreen() {
  const { groupId, workoutId } = useLocalSearchParams<{
    groupId: string;
    workoutId: string;
  }>();

  return (
    <LeaderboardView
      resultsKey={groupId && workoutId ? `${groupId}/${workoutId}` : ""}
      fallbackTitle="Group Workout"
      fetchPage={async (params) => {
        const response = await groupsService.getLeaderboard(groupId, workoutId, params);
        const data = response.data;
        return {
          success: response.success,
          message: response.message,
          data: data && {
            ...data,
            dateLabel: data.scheduledFor
              ? new Date(data.scheduledFor).toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })
              : null,
          },
        };
      }}
    />
  );
}
