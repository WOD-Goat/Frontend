import { programsService } from "@/api/services";
import { Gap, Page } from "@/components";
import { useToast } from "@/components/lib/toast/ToastProvider";
import Button from "@/components/ui/Button";
import {
  formatDate,
  memberDetailStyles,
  StatCard,
  SubmissionCard,
} from "@/components/workouts/MemberDetailParts";
import { Colors, FontFamilies, FontSizes, Spacing } from "@/constants";
import { useLiveData } from "@/hooks/useLiveData";
import type { ProgramMemberStats, ProgramSkip } from "@/types";
import { parseFirebaseDate } from "@/utils";
import {
  formatStartDate,
  isNotStarted,
  parseProgress,
  startDateFromUnlock,
} from "@/utils/programDays";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const getUnlockAt = (stats: ProgramMemberStats) => stats.nextUnlockAt ?? null;

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={memberDetailStyles.groupStatRow}>
      <Text style={memberDetailStyles.groupStatLabel}>{label}</Text>
      <Text style={memberDetailStyles.groupStatValue}>{value}</Text>
    </View>
  );
}

/** The athlete's progress block, or the reason there is none. */
function ProgramStats({
  stats,
  durationDays,
}: {
  stats: ProgramMemberStats;
  durationDays: number;
}) {
  const progress = parseProgress({
    ...stats,
    currentDayNumber: stats.currentDayNumber ?? undefined,
  });
  if (!progress) {
    return (
      <View style={memberDetailStyles.groupStatsCard}>
        <Text style={memberDetailStyles.groupStatLabel}>
          Progress is not available for program admins.
        </Text>
      </View>
    );
  }

  const notStarted = isNotStarted(progress) && !!progress.nextUnlockAt;
  let position = durationDays
    ? `Day ${progress.currentDayNumber}/${durationDays}`
    : `Day ${progress.currentDayNumber}`;
  if (progress.isComplete) position = "Completed";
  else if (notStarted) position = "Not started";

  let startDate: Date | null = null;
  if (notStarted && progress.nextUnlockAt) startDate = startDateFromUnlock(progress.nextUnlockAt);
  else if (stats.startDate) startDate = new Date(stats.startDate);

  const { followThroughPct } = progress;

  return (
    <View style={memberDetailStyles.groupStatsCard}>
      <StatRow label="Current Day" value={position} />
      {startDate && (
        <StatRow
          label={notStarted ? "Starts" : "Start Date"}
          value={formatStartDate(startDate)}
        />
      )}
      <StatRow label="Progress" value={`${progress.progressPct}%`} />
      <View style={memberDetailStyles.progressBarBg}>
        <View
          style={[
            memberDetailStyles.progressBarFill,
            { width: `${Math.min(100, progress.progressPct)}%` },
          ]}
        />
      </View>
      <StatRow
        label="Workouts Completed"
        value={`${stats.programStats.completedWorkouts} / ${stats.programStats.totalWorkouts}`}
      />
      <StatRow
        label="Consistency"
        value={followThroughPct === null ? "-" : `${followThroughPct}%`}
      />
    </View>
  );
}

function SkipRow({ skip }: { skip: ProgramSkip }) {
  const reason = skip.reason === "migration" ? "Before progress tracking" : skip.reason;
  return (
    <View style={memberDetailStyles.submissionCard}>
      <View style={memberDetailStyles.submissionHeader}>
        <Text style={memberDetailStyles.submissionTitle}>
          Day {skip.fromDay} → Day {skip.toDay}
        </Text>
        <Text style={memberDetailStyles.submissionDate}>
          {formatDate(parseFirebaseDate(skip.at))}
        </Text>
      </View>
      {!!reason && <Text style={memberDetailStyles.groupStatLabel}>{reason}</Text>}
    </View>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <Text style={memberDetailStyles.emptyText}>{text}</Text>;
}

export default function ProgramMemberScreen() {
  const { userId, programId, durationDays } = useLocalSearchParams<{
    userId: string;
    programId: string;
    durationDays?: string;
  }>();
  const fetchStats = useCallback(async (): Promise<ProgramMemberStats> => {
    const response = await programsService.getMemberStats(programId, userId);
    if (!response.success || !response.data) {
      throw new Error(response.message || "Failed to load member details");
    }
    return response.data;
  }, [programId, userId]);
  const { data, error, retry } = useLiveData(
    fetchStats,
    getUnlockAt,
    "Failed to load member details",
  );
  const [removing, setRemoving] = useState(false);
  const { showToast } = useToast();

  if (!data) {
    return (
      <Page showBackButton title="Athlete">
        <View style={memberDetailStyles.center}>
          {error ? (
            <>
              <Ionicons name="alert-circle-outline" size={48} color={Colors.error[500]} />
              <Gap size={12} />
              <Text style={memberDetailStyles.errorText}>{error}</Text>
              <Gap size={16} />
              <Button title="Try again" onPress={retry} />
            </>
          ) : (
            <ActivityIndicator size="large" color={Colors.primary[500]} />
          )}
        </View>
      </Page>
    );
  }

  const { member, personalStats, recentSubmissions } = data;
  const name = member.name || member.nickname || "Athlete";
  const missedDays = data.missedDays ?? [];
  // The API returns the oldest skip first.
  const skips = [...(data.skips ?? [])].reverse();

  const handleRemoveMember = () => {
    Alert.alert(
      "Remove Member",
      `Remove ${name} from the program? Their progress is kept and restored if they rejoin.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              setRemoving(true);
              const response = await programsService.removeMember(programId, userId);
              if (response.success) {
                showToast({ type: "success", label: `${name} removed from program` });
                // The list reloads because the data changed.
                router.back();
              } else {
                showToast({ type: "error", label: response.message || "Failed to remove member" });
                setRemoving(false);
              }
            } catch (err) {
              const message = err instanceof Error ? err.message : "";
              showToast({ type: "error", label: message || "Failed to remove member" });
              setRemoving(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Page
      showBackButton
      title={name}
      headerRight={
        <TouchableOpacity
          onPress={handleRemoveMember}
          disabled={removing}
          style={memberDetailStyles.removeHeaderBtn}
          accessibilityRole="button"
          accessibilityLabel="Remove athlete from program"
        >
          {removing ? (
            <ActivityIndicator size="small" color={Colors.error[500]} />
          ) : (
            <Ionicons name="person-remove-outline" size={22} color={Colors.error[500]} />
          )}
        </TouchableOpacity>
      }
    >
      {/* ── Profile header ─────────────────────────────── */}
      <View style={memberDetailStyles.profileHeader}>
        <View style={[memberDetailStyles.avatarRing, styles.avatarClip]}>
          {member.profilePictureUrl ? (
            <Image source={{ uri: member.profilePictureUrl }} style={styles.avatarImage} contentFit="cover" />
          ) : (
            <Text style={memberDetailStyles.avatarText}>{name[0].toUpperCase()}</Text>
          )}
        </View>
        <Gap size={12} />
        <Text style={memberDetailStyles.memberName}>{name}</Text>
        {member.nickname && member.name && (
          <Text style={memberDetailStyles.memberNickname}>@{member.nickname}</Text>
        )}
      </View>

      <Gap size={20} />

      {/* ── Personal stats ──────────────────────────────── */}
      <Text style={memberDetailStyles.sectionTitle}>Personal</Text>
      <Gap size={10} />
      <View style={memberDetailStyles.statsRow}>
        <StatCard
          icon="flame"
          label="Streak"
          value={String(personalStats.currentStreak)}
          color={Colors.primary[500]}
        />
        <StatCard
          icon="trophy"
          label="Best Streak"
          value={String(personalStats.longestStreak)}
          color={Colors.warning[500]}
        />
      </View>

      <Gap size={20} />

      {/* ── Program progress ────────────────────────────── */}
      <Text style={memberDetailStyles.sectionTitle}>In This Program</Text>
      <Gap size={10} />
      <ProgramStats stats={data} durationDays={Number(durationDays) || 0} />

      {data.currentDayNumber !== null && (
        <>
          <Gap size={20} />

          <Text style={memberDetailStyles.sectionTitle}>Missed Days</Text>
          <Gap size={10} />
          {missedDays.length === 0 ? (
            <EmptyLine text="No missed days" />
          ) : (
            <View style={memberDetailStyles.resultsRow}>
              {missedDays.map((day) => (
                <View key={day} style={styles.missedChip}>
                  <Text style={styles.missedChipText}>Day {day}</Text>
                </View>
              ))}
            </View>
          )}

          <Gap size={20} />

          <Text style={memberDetailStyles.sectionTitle}>Skip History</Text>
          <Gap size={10} />
          {skips.length === 0 ? (
            <EmptyLine text="No skips" />
          ) : (
            skips.map((skip, i) => <SkipRow key={i} skip={skip} />)
          )}
        </>
      )}

      <Gap size={20} />

      {/* ── Recent submissions ──────────────────────────── */}
      <Text style={memberDetailStyles.sectionTitle}>Recent Submissions</Text>
      <Gap size={10} />
      {recentSubmissions.length === 0 ? (
        <View style={memberDetailStyles.emptyState}>
          <Ionicons name="barbell-outline" size={36} color={Colors.text.secondary} />
          <Gap size={8} />
          <Text style={memberDetailStyles.emptyText}>No submissions yet</Text>
        </View>
      ) : (
        recentSubmissions.map((sub) => (
          <SubmissionCard
            key={sub.workoutId}
            title={sub.workoutTitle || "Program Workout"}
            dateLabel={
              sub.submittedAt
                ? `Day ${sub.dayNumber} · ${formatDate(parseFirebaseDate(sub.submittedAt))}`
                : `Day ${sub.dayNumber}`
            }
            results={sub.results}
          />
        ))
      )}

      <Gap size={80} />
    </Page>
  );
}

const styles = StyleSheet.create({
  avatarClip: { overflow: "hidden" },
  avatarImage: { width: "100%", height: "100%" },
  missedChip: {
    backgroundColor: Colors.error[500] + "15",
    borderRadius: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  missedChipText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyXS,
    color: Colors.error[500],
  },
});
