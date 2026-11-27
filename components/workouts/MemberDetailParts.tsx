// Parts shared by the group and program member screens.
import { Colors, FontFamilies, FontSizes, responsiveSize } from "@/constants";
import type { ResultData, WODData } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

function formatResult(result: ResultData): string {
  if (result.weight != null && result.reps != null)
    return `${result.weight}kg × ${result.reps}`;
  if (result.reps != null) return `${result.reps} reps`;
  if (result.timeInSeconds != null) {
    const m = Math.floor(result.timeInSeconds / 60);
    const s = result.timeInSeconds % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }
  if (result.distanceMeters != null) {
    return result.distanceMeters >= 1000
      ? `${(result.distanceMeters / 1000).toFixed(2)}km`
      : `${result.distanceMeters}m`;
  }
  if (result.calories != null) return `${result.calories} cal`;
  return "—";
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View style={memberDetailStyles.statCard}>
      <View style={[memberDetailStyles.statIconBg, { backgroundColor: color + "20" }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={memberDetailStyles.statValue}>{value}</Text>
      <Text style={memberDetailStyles.statLabel}>{label}</Text>
    </View>
  );
}

function getExerciseName(
  wods: WODData[] | undefined,
  r: ResultData,
): string | null {
  if (r.exerciseName) return r.exerciseName;
  return wods?.[r.wodIndex]?.exercises?.[r.exerciseIndex]?.name ?? null;
}

export function SubmissionCard({
  title,
  dateLabel,
  results: allResults,
  wods,
}: {
  title: string;
  dateLabel: string;
  results: ResultData[];
  /** Used to name results that carry no exercise name. */
  wods?: WODData[];
}) {
  const results = allResults.filter(
    (r) =>
      r.weight != null ||
      r.reps != null ||
      r.timeInSeconds != null ||
      r.distanceMeters != null ||
      r.calories != null,
  );

  return (
    <View style={memberDetailStyles.submissionCard}>
      <View style={memberDetailStyles.submissionHeader}>
        <Text style={memberDetailStyles.submissionTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={memberDetailStyles.submissionDate}>{dateLabel}</Text>
      </View>

      {results.length > 0 ? (
        <View style={memberDetailStyles.resultsRow}>
          {results.map((r, i) => {
            const exName = getExerciseName(wods, r);
            return (
              <View key={i} style={memberDetailStyles.resultChip}>
                {exName ? (
                  <Text style={memberDetailStyles.resultChipText}>
                    <Text style={memberDetailStyles.resultChipLabel}>{exName}: </Text>
                    {formatResult(r)}
                  </Text>
                ) : (
                  <Text style={memberDetailStyles.resultChipText}>{formatResult(r)}</Text>
                )}
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={memberDetailStyles.noResultsText}>Completed (no tracked results)</Text>
      )}
    </View>
  );
}

export const memberDetailStyles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  errorText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.secondary,
    textAlign: "center",
  },
  profileHeader: { alignItems: "center", paddingTop: 12 },
  avatarRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary[500] + "20",
    borderWidth: 2,
    borderColor: Colors.primary[500] + "50",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: responsiveSize(28),
    color: Colors.primary[500],
  },
  memberName: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: FontSizes.headingXL,
    color: Colors.text.primary,
  },
  memberNickname: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.primary[500],
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.primary,
  },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
  },
  statIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: FontSizes.headingXL,
    color: Colors.text.primary,
  },
  statLabel: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
  },
  groupStatsCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
  },
  groupStatRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  groupStatLabel: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
  },
  groupStatValue: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: FontSizes.headingMD,
    color: Colors.text.primary,
  },
  groupStatTotal: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: Colors.neutral[700],
    borderRadius: 3,
    overflow: "hidden",
  },
  progressBarFill: {
    height: 6,
    backgroundColor: Colors.primary[500],
    borderRadius: 3,
  },
  completionRate: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
    textAlign: "right",
  },
  submissionCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    gap: 10,
  },
  submissionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  submissionTitle: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodySM,
    color: Colors.text.primary,
    flex: 1,
  },
  submissionDate: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
    marginLeft: 8,
  },
  resultsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  resultChip: {
    backgroundColor: Colors.primary[500] + "15",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  resultChipText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: responsiveSize(11),
    color: Colors.primary[500],
  },
  resultChipLabel: {
    fontFamily: FontFamilies.poppinsRegular,
    color: Colors.text.secondary,
  },
  noResultsText: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
    fontStyle: "italic",
  },
  removeHeaderBtn: { padding: 4 },
  emptyState: { alignItems: "center", paddingVertical: 32 },
  emptyText: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
  },
});
