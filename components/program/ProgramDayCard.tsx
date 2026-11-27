import DayWorkoutCard from "@/components/home/DayWorkoutCard";
import Button from "@/components/ui/Button";
import { Colors, FontFamilies, FontSizes, Layout, Spacing } from "@/constants";
import type { AssignedWorkoutData, Program, ProgramWorkout } from "@/types";
import { formatCountdown, type ProgramDayState } from "@/utils/programDays";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

interface ProgramDayCardProps {
  program: Program;
  dayNumber: number;
  workout: ProgramWorkout | null;
  state: ProgramDayState;
  /** Formatted start date; set only before the program starts. */
  opensOn: string | null;
  /** Time left until a locked day opens. */
  msUntilUnlock: number | null;
  /** Set only on days the athlete may skip to. */
  onSkip?: () => void;
}

function getTitle(state: ProgramDayState, opensOn: string | null): string | null {
  switch (state) {
    case "today":
      return "TODAY";
    case "locked":
      return "UNLOCKS TOMORROW";
    case "rest":
      return "REST DAY";
    case "notStarted":
      return opensOn ? `OPENS ${opensOn.toUpperCase()}` : null;
    case "missed":
      return "MISSED";
    case "done":
      return "DONE";
    case "upcoming":
      return "UPCOMING";
    case "unknown":
      return null;
  }
}

const ACCENT: Record<ProgramDayState, string> = {
  today: Colors.primary[500],
  locked: Colors.primary[500],
  notStarted: Colors.primary[500],
  upcoming: Colors.primary[500],
  unknown: Colors.primary[500],
  done: Colors.success[500],
  missed: Colors.error[500],
  rest: Colors.text.secondary,
};

/** Card footer of a locked day: a lock with `label`, and "View details". */
export function LockedFooter({ label }: { label: string | null }) {
  return (
    <View style={programDayCardStyles.lockedFooter}>
      <View style={programDayCardStyles.countdown}>
        <Ionicons name="lock-closed" size={13} color={Colors.text.secondary} />
        {label && <Text style={programDayCardStyles.countdownText}>{label}</Text>}
      </View>
      <ViewDetails />
    </View>
  );
}

function ViewDetails() {
  return (
    <View style={programDayCardStyles.link}>
      <Text style={programDayCardStyles.linkText}>View details</Text>
      <Ionicons name="chevron-forward" size={13} color={Colors.primary[500]} />
    </View>
  );
}

// The card only uses the dates to derive a status, which `accentColor` replaces.
function toCardWorkout(workout: ProgramWorkout, program: Program): AssignedWorkoutData {
  const unused = new Date();
  return {
    id: workout.id,
    title: workout.title,
    assignedBy: "",
    groupId: null,
    programId: program.id,
    programName: program.name,
    dayNumber: workout.dayNumber,
    source: "program",
    assignedAt: unused,
    scheduledFor: unused,
    completed: !!workout.hasSubmitted,
    hasSubmitted: workout.hasSubmitted,
    completedAt: null,
    notes: workout.notes ?? null,
    wodType: workout.wodType,
    wods: workout.wods,
    results: workout.userResult?.results ?? [],
  };
}

export default function ProgramDayCard({
  program,
  dayNumber,
  workout,
  state,
  opensOn,
  msUntilUnlock,
  onSkip,
}: ProgramDayCardProps) {
  const title = getTitle(state, opensOn);

  const openWorkout = () => {
    if (!workout) return;
    router.push({
      pathname: "/program/workout/[workoutId]",
      params: { workoutId: workout.id, programId: program.id },
    });
  };

  // Other states keep the card's own "View details" footer.
  let footer: ReactNode;
  if (state === "locked") {
    footer = (
      <LockedFooter label={msUntilUnlock === null ? null : formatCountdown(msUntilUnlock)} />
    );
  }

  return (
    <View>
      <View style={programDayCardStyles.header}>
        <Text style={[programDayCardStyles.title, { color: ACCENT[state] }]}>
          DAY {dayNumber}
          {title ? ` · ${title}` : ""}
        </Text>
        {onSkip && (
          <Button title="Skip to this day" variant="outline" size="small" onPress={onSkip} rounded />
        )}
      </View>

      {state === "rest" || !workout ? (
        <View style={programDayCardStyles.rest}>
          {/* The app's standard rest day card. */}
          <View style={programDayCardStyles.stretch}>
            <DayWorkoutCard workout={null} selectedDate={new Date()} isToday={false} showEyebrow={false} />
          </View>
          {/* A workout added after the day was passed as rest stays viewable. */}
          {workout && (
            <Pressable onPress={openWorkout} hitSlop={10}>
              <ViewDetails />
            </Pressable>
          )}
        </View>
      ) : (
        <DayWorkoutCard
          workout={toCardWorkout(workout, program)}
          selectedDate={new Date()}
          isToday={false}
          showEyebrow={false}
          // Today keeps the card's standard look.
          accentColor={state === "today" ? undefined : ACCENT[state]}
          footer={footer}
        />
      )}
    </View>
  );
}

export const programDayCardStyles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.sm,
    // The height of the small button, so the card does not move between days.
    minHeight: Layout.buttonHeight.small,
    marginBottom: Spacing.sm,
  },
  title: {
    flex: 1,
    fontFamily: FontFamilies.spartanBold,
    fontSize: FontSizes.headingSM,
    letterSpacing: 0.8,
  },
  rest: { alignItems: "center", gap: Spacing.sm },
  stretch: { alignSelf: "stretch" },
  lockedFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: Colors.neutral[700],
    paddingTop: Spacing.md,
  },
  countdown: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  countdownText: {
    fontFamily: FontFamilies.poppinsMedium,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
  },
  link: { flexDirection: "row", alignItems: "center", gap: 2 },
  linkText: {
    fontFamily: FontFamilies.poppinsMedium,
    fontSize: FontSizes.bodyXS,
    color: Colors.primary[500],
  },
});
