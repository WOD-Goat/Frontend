import Button from "@/components/ui/Button";
import { Colors, FontFamilies, FontSizes, responsiveSize, Spacing } from "@/constants";
import type { ProgramProgress } from "@/types";
import {
  countDoneWorkouts,
  formatStartDate,
  isNotStarted,
  startDateFromUnlock,
} from "@/utils/programDays";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

interface ProgramProgressCardProps {
  progress: ProgramProgress;
  durationDays: number;
  onChangeStartDate: () => void;
  changingStartDate: boolean;
}

export default function ProgramProgressCard({
  progress,
  durationDays,
  onChangeStartDate,
  changingStartDate,
}: ProgramProgressCardProps) {
  const notStarted = isNotStarted(progress);
  const pct = Math.min(100, Math.max(0, progress.progressPct));
  const consistency =
    progress.followThroughPct === null ? "-" : `${progress.followThroughPct}%`;

  let label = `Day ${progress.currentDayNumber} of ${durationDays}`;
  if (progress.isComplete) label = "Program complete";
  else if (notStarted && progress.nextUnlockAt) {
    label = `Starts ${formatStartDate(startDateFromUnlock(progress.nextUnlockAt))}`;
  }

  return (
    <View style={progressCardStyles.card}>
      <View style={progressCardStyles.top}>
        <Text style={progressCardStyles.label}>{label}</Text>
        <Text style={progressCardStyles.pct}>{pct}%</Text>
      </View>
      <View style={progressCardStyles.track}>
        <View style={[progressCardStyles.fill, { width: `${pct}%` }]} />
      </View>
      <Text style={progressCardStyles.stats}>
        {countDoneWorkouts(progress)} done · {progress.missedCount} missed · Consistency {consistency}
      </Text>
      {notStarted && (
        // Not `loading`: the shared Button's loading spinner is hard to see on dark screens.
        <Button
          title="Change start date"
          variant="outline"
          size="small"
          onPress={() => {
            if (!changingStartDate) onChangeStartDate();
          }}
          icon={
            changingStartDate ? (
              <ActivityIndicator size="small" color={Colors.primary[500]} />
            ) : undefined
          }
        />
      )}
    </View>
  );
}

export const progressCardStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.primary[500] + "30",
    gap: Spacing.sm,
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: FontSizes.bodySM, color: Colors.text.primary },
  pct: { fontFamily: FontFamilies.spartanBold, fontSize: responsiveSize(13), color: Colors.primary[500] },
  track: { height: 5, backgroundColor: Colors.neutral[700], borderRadius: 3, overflow: "hidden" },
  fill: { height: 5, backgroundColor: Colors.primary[500], borderRadius: 3 },
  stats: { fontFamily: FontFamilies.poppinsRegular, fontSize: FontSizes.bodyXS, color: Colors.text.secondary },
});
