import { programsService } from "@/api/services";
import { Gap, Page } from "@/components";
import { useGlobalState } from "@/components/lib";
import { useToast } from "@/components/lib/toast/ToastProvider";
import JoinCodeCard from "@/components/program/JoinCodeCard";
import ProgramDayCard from "@/components/program/ProgramDayCard";
import ProgramMembersList from "@/components/program/ProgramMembersList";
import ProgramProgressCard from "@/components/program/ProgramProgressCard";
import { dcStyles, styles, W38, wnStyles } from "@/components/program/programScreenStyles";
import ProgramSkeleton from "@/components/program/ProgramSkeleton";
import SkipSheet from "@/components/program/SkipSheet";
import StartDatePicker from "@/components/program/StartDatePicker";
import { Button } from "@/components/ui";
import { Colors, responsiveSize } from "@/constants";
import { useProgramDetail } from "@/hooks/useProgramDetail";
import { useProgramMembers } from "@/hooks/useProgramMembers";
import type { ProgramWorkout } from "@/types";
import {
  canSkipTo,
  clampDay,
  formatStartDate,
  getDayState,
  getSkipPreview,
  isNotStarted,
  startDateFromUnlock,
  toLocalDateString,
  type ProgramDayState,
} from "@/utils/programDays";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface DayVM {
  dayNumber: number;
  workout: ProgramWorkout | null;
  state: ProgramDayState;
  isCurrent: boolean;
}

type DetailTab = "workouts" | "athletes";

/** Tabs of the admin view. */
const DETAIL_TABS: { key: DetailTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "workouts", label: "Workouts", icon: "calendar-outline" },
  { key: "athletes", label: "Athletes", icon: "people-outline" },
];

function WeekNavigator({
  week,
  totalWeeks,
  onPrev,
  onNext,
}: {
  week: number;
  totalWeeks: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  const canPrev = week > 1;
  const canNext = week < totalWeeks;
  return (
    <View style={wnStyles.container}>
      <Pressable onPress={onPrev} disabled={!canPrev} hitSlop={10} style={wnStyles.chevron}>
        <Ionicons name="chevron-back" size={18} color={canPrev ? Colors.text.inverse : W38} />
      </Pressable>
      <View style={wnStyles.titleWrap}>
        <Text style={wnStyles.title}>Week {week}</Text>
      </View>
      <Pressable onPress={onNext} disabled={!canNext} hitSlop={10} style={wnStyles.chevron}>
        <Ionicons name="chevron-forward" size={18} color={canNext ? Colors.text.inverse : W38} />
      </Pressable>
    </View>
  );
}

const CHIP_DOT_COLOR: Partial<Record<ProgramDayState, string>> = {
  today: Colors.primary[500],
  upcoming: Colors.primary[500],
  missed: Colors.error[500],
  unknown: Colors.neutral[600],
};

function ChipIndicator({ state, isCurrent }: { state: ProgramDayState; isCurrent: boolean }) {
  if (state === "rest") {
    return <Text style={[dcStyles.restLabel, isCurrent && dcStyles.textWhite]}>REST</Text>;
  }
  if (state === "done") {
    return (
      <Ionicons
        name="checkmark"
        size={responsiveSize(12)}
        color={isCurrent ? Colors.text.inverse : Colors.success[500]}
      />
    );
  }
  if (state === "locked" || state === "notStarted") {
    return (
      <Ionicons
        name="lock-closed"
        size={responsiveSize(10)}
        color={isCurrent ? Colors.text.inverse : Colors.text.secondary}
      />
    );
  }
  return (
    <View style={[dcStyles.dot, { backgroundColor: isCurrent ? Colors.text.inverse : CHIP_DOT_COLOR[state] }]} />
  );
}

function DayChips({
  days,
  selectedDayNumber,
  onSelect,
}: {
  days: DayVM[];
  selectedDayNumber: number;
  onSelect: (dayNumber: number) => void;
}) {
  return (
    <View style={dcStyles.row}>
      {days.map((day) => {
        const isCurrent = day.isCurrent;
        const isSelected = day.dayNumber === selectedDayNumber;
        return (
          <Pressable
            key={day.dayNumber}
            onPress={() => onSelect(day.dayNumber)}
            style={[dcStyles.chip, isCurrent && dcStyles.chipToday, !isCurrent && isSelected && dcStyles.chipSelected]}
          >
            <Text
              style={[
                dcStyles.dayLabel,
                isCurrent && dcStyles.textWhite,
                !isCurrent && isSelected && dcStyles.textOrange,
              ]}
            >
              Day
            </Text>
            <Text
              style={[dcStyles.dayNum, isCurrent && dcStyles.textWhite, !isCurrent && isSelected && dcStyles.textOrange]}
            >
              {day.dayNumber}
            </Text>
            <View style={dcStyles.indicator}>
              <ChipIndicator state={day.state} isCurrent={isCurrent} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ProgramDetailScreen() {
  // `view` is a hint for the loading placeholder only, set by the Groups tab.
  const { id, view } = useLocalSearchParams<{ id: string; view?: "admin" | "adminMember" }>();
  const { data, error, now, reload, refresh, retry, applyProgress, applyJoinCode } =
    useProgramDetail(id);
  const [activeTab, setActiveTab] = useState<DetailTab>("workouts");
  const [regenerating, setRegenerating] = useState(false);
  const isAdmin = !!data?.program.isAdmin;
  const athletes = useProgramMembers(id, isAdmin && activeTab === "athletes");
  // null follows the current day, also after it moves on.
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [skipTarget, setSkipTarget] = useState(1);
  const [skipOpen, setSkipOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [savingStartDate, setSavingStartDate] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const { showToast } = useToast();
  const globalState = useGlobalState();
  const currentUserId = globalState.get("user")?.uid ?? "";

  const handleLeave = () => {
    Alert.alert(
      "Leave Program",
      `Are you sure you want to leave "${data?.program.name}"? Your progress is kept and restored if you rejoin.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Leave",
          style: "destructive",
          onPress: async () => {
            try {
              setLeaving(true);
              const response = await programsService.leaveProgram(id, currentUserId);
              if (response.success) {
                showToast({ type: "success", label: "You have left the program." });
                router.dismissAll();
                router.replace("/(tabs)/groups");
              } else {
                showToast({ type: "error", label: response.message || "Failed to leave program." });
              }
            } catch (err) {
              const message = err instanceof Error ? err.message : "";
              showToast({ type: "error", label: message || "Failed to leave program." });
            } finally {
              setLeaving(false);
            }
          },
        },
      ],
    );
  };

  // Errors are thrown back to the sheet, which stays open and shows them.
  const handleSkip = async () => {
    let response;
    try {
      response = await programsService.skipToDay(id, skipTarget);
      if (!response.success) throw new Error(response.message || "Failed to skip");
    } catch (err) {
      refresh(); // a refusal may mean the screen is out of date
      throw err;
    }
    setSkipOpen(false);
    // Select the day skipped to; when it is the current one, keep following it.
    setPickedDay(response.data.currentDayNumber === skipTarget ? null : skipTarget);
    applyProgress(response.data);
    showToast({ type: "success", label: `Skipped to day ${skipTarget}` });
  };

  const handleStartDate = async (date: Date) => {
    try {
      setSavingStartDate(true);
      const picked = toLocalDateString(date);
      // "Today" is sent as the current moment, so it is the athlete's own today.
      const isToday = picked === toLocalDateString(new Date());
      const response = await programsService.updateStartDate(
        id,
        isToday ? new Date().toISOString() : picked,
      );
      if (!response.success) throw new Error(response.message || "Failed to update start date");
      setPickedDay(null);
      applyProgress(response.data);
      showToast({ type: "success", label: "Start date updated" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      showToast({ type: "error", label: message || "Failed to update start date" });
      // Not `refresh`: a second error toast would replace this one.
      reload();
    } finally {
      setSavingStartDate(false);
    }
  };

  const regenerateCode = async () => {
    try {
      setRegenerating(true);
      const response = await programsService.regenerateCode(id);
      if (!response.success) throw new Error(response.message || "Failed to regenerate code");
      applyJoinCode(response.data.joinCode);
      showToast({ type: "success", label: "New join code generated!" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      showToast({ type: "error", label: message || "Failed to regenerate code" });
    } finally {
      setRegenerating(false);
    }
  };

  const handleRegenerateCode = () => {
    Alert.alert(
      "Regenerate Join Code",
      "The old code stops working immediately. Athletes who already joined are not affected.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Regenerate", style: "destructive", onPress: regenerateCode },
      ],
    );
  };

  if (!data) {
    if (!error) {
      return (
        <ProgramSkeleton
          isAdmin={view === "admin" || view === "adminMember"}
          isMember={view !== "admin"}
        />
      );
    }
    return (
      <Page showBackButton={true} title="Program">
        <View style={styles.stateContainer}>
          <Ionicons name="alert-circle-outline" size={48} color={Colors.error[500]} />
          <Text style={styles.stateText}>{error}</Text>
          <Button title="Try again" onPress={retry} />
        </View>
      </Page>
    );
  }

  const { program, workouts, progress, isMember } = data;
  const totalWeeks = Math.max(1, Math.ceil(program.durationDays / 7));
  const workoutByDay = new Map(workouts.map((w) => [w.dayNumber, w]));
  const currentDay = progress && !progress.isComplete ? progress.currentDayNumber : null;

  const toDayVM = (dayNumber: number): DayVM => {
    const workout = workoutByDay.get(dayNumber) ?? null;
    return {
      dayNumber,
      workout,
      state: getDayState(dayNumber, !!workout, progress),
      isCurrent: dayNumber === currentDay,
    };
  };

  // A finished program is on durationDays + 1, so the selection is clamped.
  const defaultDay = clampDay(progress?.currentDayNumber ?? 1, program.durationDays);
  const selectedDay = clampDay(pickedDay ?? defaultDay, program.durationDays);
  const selectDay = (dayNumber: number) => {
    const day = clampDay(dayNumber, program.durationDays);
    setPickedDay(day === defaultDay ? null : day);
  };

  const selectedWeek = Math.ceil(selectedDay / 7);
  const firstDay = (selectedWeek - 1) * 7 + 1;
  const weekLength = Math.max(1, Math.min(7, program.durationDays - firstDay + 1));
  const weekDays = Array.from({ length: weekLength }, (_, i) => toDayVM(firstDay + i));
  const activeDay = toDayVM(selectedDay);

  const startDate =
    progress && isNotStarted(progress) && progress.nextUnlockAt
      ? startDateFromUnlock(progress.nextUnlockAt)
      : null;
  const msUntilUnlock = progress?.nextUnlockAt ? Date.parse(progress.nextUnlockAt) - now : null;

  const initials = program.name
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 3);

  return (
    <Page showBackButton={true} scrollable={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      <View style={styles.headerRow}>
        <View style={styles.monogram}>
          <Text style={styles.monogramText}>{initials}</Text>
        </View>
        <View style={styles.headerInfo}>
          <Text style={styles.programName} numberOfLines={1}>
            {program.name}
          </Text>
          <Text style={styles.subLine}>
            {totalWeeks} weeks · {program.durationDays} days
            {isAdmin && athletes.total !== null
              ? ` · ${athletes.total} Athlete${athletes.total !== 1 ? "s" : ""}`
              : ""}
          </Text>
        </View>
        {program.isAdmin && (
          <View style={styles.adminPill}>
            <Ionicons name="star" size={12} color={Colors.primary[500]} />
            <Text style={styles.adminPillText}>Admin</Text>
          </View>
        )}
        {isMember && (
          <TouchableOpacity style={styles.leaveButton} onPress={handleLeave} disabled={leaving} activeOpacity={0.8}>
            <Ionicons name="exit-outline" size={14} color={Colors.error[500]} />
            <Text style={styles.leaveButtonText}>Leave</Text>
          </TouchableOpacity>
        )}
      </View>

      {program.isAdmin && program.joinCode && (
        <>
          <Gap size={10} />
          <JoinCodeCard
            code={program.joinCode}
            regenerating={regenerating}
            onRegenerate={handleRegenerateCode}
          />
        </>
      )}

      <Gap size={14} />

      {isAdmin && (
        <>
          <View style={styles.tabRow}>
            {DETAIL_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  style={[styles.tab, active && styles.tabActive]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <Ionicons
                    name={tab.icon}
                    size={14}
                    color={active ? Colors.primary[500] : Colors.text.secondary}
                  />
                  <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Gap size={16} />
        </>
      )}

      {isAdmin && activeTab === "athletes" ? (
        <ProgramMembersList list={athletes} programId={id} durationDays={program.durationDays} />
      ) : (
        <>
          {progress && (
            <ProgramProgressCard
              progress={progress}
              durationDays={program.durationDays}
              onChangeStartDate={() => setDatePickerOpen(true)}
              changingStartDate={savingStartDate}
            />
          )}

          {/* Under the tabs there is already a gap without a progress card. */}
          {(progress || !isAdmin) && <Gap size={16} />}

          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            {workouts.length === 0 ? (
              <View style={styles.stateContainer}>
                <Ionicons name="calendar-outline" size={48} color={Colors.text.secondary} />
                <Text style={styles.stateText}>
                  No workouts have been added to this program yet.
                  {program.isAdmin ? " Add them on the coach dashboard on the web." : ""}
                </Text>
              </View>
            ) : (
              <>
                <WeekNavigator
                  week={selectedWeek}
                  totalWeeks={totalWeeks}
                  onPrev={() => selectDay(selectedDay - 7)}
                  onNext={() => selectDay(selectedDay + 7)}
                />

                <Gap size={12} />

                <DayChips days={weekDays} selectedDayNumber={selectedDay} onSelect={selectDay} />

                <Gap size={14} />

                <ProgramDayCard
                  program={program}
                  dayNumber={activeDay.dayNumber}
                  workout={activeDay.workout}
                  state={activeDay.state}
                  opensOn={startDate ? formatStartDate(startDate) : null}
                  msUntilUnlock={msUntilUnlock}
                  onSkip={
                    canSkipTo(activeDay.dayNumber, activeDay.state, progress)
                      ? () => {
                          setSkipTarget(activeDay.dayNumber);
                          setSkipOpen(true);
                        }
                      : undefined
                  }
                />
              </>
            )}

            <Gap size={120} />
          </ScrollView>
        </>
      )}

      {progress && (
        <SkipSheet
          visible={skipOpen}
          targetDay={skipTarget}
          preview={getSkipPreview(skipTarget, new Set(workoutByDay.keys()), progress)}
          onClose={() => setSkipOpen(false)}
          onConfirm={handleSkip}
        />
      )}

      {datePickerOpen && startDate && (
        <StartDatePicker
          value={startDate}
          onClose={() => setDatePickerOpen(false)}
          onPick={handleStartDate}
        />
      )}
    </Page>
  );
}
