import { programsService } from "@/api/services";
import { getMembership } from "@/api/services/programs";
import { tabIcons } from "@/assets/images";
import { Button, Gap, Page } from "@/components";
import ProgramWorkoutEditor from "@/components/program/ProgramWorkoutEditor";
import { MiniTimer } from "@/components/timer/MiniTimer";
import { TimerSetupSheet } from "@/components/timer/TimerSetupSheet";
import { WorkoutTimerOverlay } from "@/components/timer/WorkoutTimerOverlay";
import type { TimerWOD } from "@/components/timer/WorkoutTimerOverlay";
import { Colors, FontFamilies, FontSizes, responsiveSize } from "@/constants";
import { useLiveData } from "@/hooks/useLiveData";
import { audioService } from "@/lib/timer/services/AudioService";
import type { WODConfig } from "@/lib/timer/types";
import { useTimerStore } from "@/lib/timer/viewmodels/timerStore";
import type { ProgramWorkout, ResultData, WODData } from "@/types";
import {
  formatStartDate,
  formatTimeLeft,
  getWorkoutDayStatus,
  parseProgress,
  startDateFromUnlock,
  type WorkoutDayStatus,
} from "@/utils/programDays";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { InlineWodNote, TimerNotePanel } from "@/components/workout/WodNote";
import { formatWodNotes, useWorkoutDraft } from "@/lib/workoutDraft";
import {
  ActivityIndicator,
  Animated,
  Image,
  LayoutAnimation,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from "react-native";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface Exercise {
  name: string;
  instructions?: string[];
  exerciseId?: string;
  trackingType?: string;
}

interface WOD {
  id: string;
  title: string;
  exercises: Exercise[];
  rawText?: string;
  completed: boolean;
}

function ExerciseCard({
  wod,
  wodIndex,
  isExpanded,
  isCompleted,
  hideMarkComplete,
  onToggle,
  onMarkComplete,
  onOpenTimer,
  note,
}: {
  wod: WODData;
  wodIndex: number;
  isExpanded: boolean;
  isCompleted: boolean;
  hideMarkComplete?: boolean;
  onToggle: () => void;
  onMarkComplete: () => void;
  onOpenTimer?: () => void;
  /** Result note field; omitted when notes cannot be written. */
  note?: React.ReactNode;
}) {
  const rotateAnim = useRef(new Animated.Value(isExpanded ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(rotateAnim, { toValue: isExpanded ? 1 : 0, duration: 240, useNativeDriver: true }).start();
  }, [isExpanded]);

  const chevronRotation = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] });
  const accentColor = isCompleted ? Colors.success[500] : Colors.primary[500];

  return (
    <View style={styles.wodCardWrapper}>
      <View style={[styles.wodCard, { borderLeftColor: accentColor }, isCompleted && styles.wodCardCompleted]}>
        {!hideMarkComplete && (
          <TouchableOpacity
            style={[styles.markCompleteRow, isCompleted && styles.markCompleteRowDone]}
            onPress={onMarkComplete}
            activeOpacity={0.75}
          >
            <Ionicons
              name={isCompleted ? "checkmark-circle" : "ellipse-outline"}
              size={17}
              color={isCompleted ? Colors.success[500] : Colors.text.secondary}
            />
            <Text style={[styles.markCompleteText, isCompleted && styles.markCompleteTextDone]}>
              {isCompleted ? "Completed" : "Mark as Completed"}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.wodCardHeader,
            !hideMarkComplete && { borderTopColor: Colors.neutral[700] },
            // Without the row above, the timer button would cover the chevron.
            hideMarkComplete && !!onOpenTimer && styles.wodCardHeaderBesideTimer,
          ]}
          onPress={onToggle}
          activeOpacity={0.7}
        >
          <Text style={[styles.wodCardTitle, isCompleted && { color: Colors.success[500] }]}>
            {wod.name || `WOD ${wodIndex + 1}`}
          </Text>
          <Animated.View style={{ transform: [{ rotate: chevronRotation }] }}>
            <Ionicons name="chevron-down" size={20} color={isCompleted ? Colors.success[500] : Colors.text.secondary} />
          </Animated.View>
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.wodCardContent}>
            {wod.rawText ? (
              <Text style={styles.wodRawText}>{wod.rawText}</Text>
            ) : (
              wod.exercises.map((ex, i) => (
                <View key={i} style={[styles.exerciseRow, i < wod.exercises.length - 1 && styles.exerciseRowBorder]}>
                  <View style={[styles.exerciseNumBadge, { backgroundColor: accentColor + "20" }]}>
                    <Text style={[styles.exerciseNumText, { color: accentColor }]}>
                      {String(i + 1).padStart(2, "0")}
                    </Text>
                  </View>
                  <View style={styles.exerciseInfo}>
                    <Text style={styles.exerciseName}>{ex.name}</Text>
                    {ex.instructions ? <Text style={styles.exerciseInstructions}>{ex.instructions}</Text> : null}
                    <View style={[styles.trackingBadge, { backgroundColor: accentColor + "18" }]}>
                      <Text style={[styles.trackingBadgeText, { color: accentColor }]}>
                        {ex.trackingType?.replace("_", " ")}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
        {note}
      </View>

      {onOpenTimer && (
        <TouchableOpacity style={styles.timerCornerBtn} onPress={onOpenTimer} activeOpacity={0.85} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Image source={tabIcons.timer} style={styles.timerCornerIcon} resizeMode="contain" />
        </TouchableOpacity>
      )}
    </View>
  );
}

type ViewedWorkout = ProgramWorkout & {
  /** False only for a program admin who has not joined: nothing to submit. */
  isMember: boolean;
  /** Program admins can edit the workout and see everyone's results. */
  isAdmin: boolean;
  /** Whether WODs may not be added or removed. Unknown counts as locked. */
  editLocked: boolean;
};

const getUnlockAt = (workout: ProgramWorkout) => workout.progress?.nextUnlockAt ?? null;

/** The bottom bar for a day that cannot be submitted (or already was). */
function DayStatusBar({ status, now }: { status: WorkoutDayStatus; now: number }) {
  if (status.kind === "open") return null;
  if (status.kind === "submitted") {
    return (
      <View style={styles.completedFooterButton}>
        <Ionicons name="checkmark-circle" size={18} color="#fff" />
        <Text style={styles.footerButtonText}>Completed</Text>
      </View>
    );
  }

  let icon: keyof typeof Ionicons.glyphMap = "lock-closed";
  let label = "Not available";
  switch (status.kind) {
    case "locked": {
      const msLeft = Date.parse(status.unlockAt) - now;
      label = msLeft > 0 ? `Unlocks in ${formatTimeLeft(msLeft)}` : "Unlocking now";
      break;
    }
    case "upcoming":
      label = `Complete Day ${status.currentDay} first`;
      break;
    case "afterRest":
      label = status.tomorrow ? "Unlocks tomorrow" : "Unlocks after your rest day";
      break;
    case "notStarted":
      icon = "calendar-outline";
      label = `Starts ${formatStartDate(startDateFromUnlock(status.startsAt))}`;
      break;
    case "missed":
      icon = "close-circle";
      label = "Missed";
      break;
    case "rest":
      icon = "moon";
      label = "Rest day";
      break;
    case "programComplete":
      icon = "trophy-outline";
      label = "Program complete";
      break;
  }

  const missed = status.kind === "missed";
  const color = missed ? Colors.error[500] : Colors.text.secondary;
  return (
    <View
      style={[styles.footerButton, missed ? styles.footerButtonMissed : styles.footerButtonDisabled]}
      accessibilityRole="button"
      accessibilityState={{ disabled: true }}
    >
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[styles.footerButtonText, { color }]}>{label}</Text>
    </View>
  );
}

const formatResultValue = (r: ResultData): string => {
  if (r.weight != null && r.reps != null) return `${r.weight} kg × ${r.reps} reps`;
  const parts: string[] = [];
  if (r.weight != null) parts.push(`${r.weight} kg`);
  if (r.reps != null) parts.push(`${r.reps} reps`);
  if (r.timeInSeconds != null) {
    const m = Math.floor(r.timeInSeconds / 60);
    const s = r.timeInSeconds % 60;
    parts.push(m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`);
  }
  if (r.distanceMeters != null) parts.push(`${r.distanceMeters} m`);
  if (r.calories != null) parts.push(`${r.calories} cal`);
  return parts.join(" · ") || "—";
};

export default function ProgramWorkoutDetailScreen() {
  const { workoutId, programId } = useLocalSearchParams<{ workoutId: string; programId: string }>();
  const navigation = useNavigation();
  const fetchWorkout = useCallback(async (): Promise<ViewedWorkout> => {
    const response = await programsService.getProgramWorkout(programId, workoutId);
    if (!response.success || !response.data) {
      throw new Error(response.message || "Workout not found");
    }
    // Members get their progress with the workout; program admins never do.
    if (response.data.progress) {
      return { ...response.data, isMember: true, isAdmin: false, editLocked: true };
    }
    const [program, membership] = await Promise.all([
      programsService.getProgramById(programId),
      getMembership(programId),
    ]);
    if (!program.success || !program.data) {
      throw new Error(program.message || "Failed to load workout");
    }
    return {
      ...response.data,
      progress: (membership && parseProgress(membership)) || undefined,
      isMember: !!membership,
      isAdmin: !!program.data.isAdmin,
      editLocked: program.data.editLocked !== false,
    };
  }, [programId, workoutId]);
  const { data: workout, error, now, retry, update } = useLiveData(
    fetchWorkout,
    getUnlockAt,
    "Failed to load workout",
  );
  // Notes and completed ticks survive leaving the screen or an app kill.
  const draft = useWorkoutDraft("program", workoutId);
  const [noteWodIndex, setNoteWodIndex] = useState<number | null>(null);
  // The card being typed in: fixed elements are hidden meanwhile.
  const [editingNoteIndex, setEditingNoteIndex] = useState<number | null>(null);
  const renderNote = (index: number) =>
    draft.loaded ? (
      <InlineWodNote
        value={draft.notes[index] ?? ""}
        onChange={(text) => draft.setNote(index, text)}
        onDone={draft.flush}
        onEditingChange={(editing) =>
          setEditingNoteIndex((prev) =>
            editing ? index : prev === index ? null : prev,
          )
        }
      />
    ) : undefined;
  const draftCompleted = draft.completed;
  const completedWods = useMemo<Record<number, boolean>>(
    () => Object.fromEntries(draftCompleted.map((i) => [i, true])),
    [draftCompleted],
  );
  const [expandedWods, setExpandedWods] = useState<Record<number, boolean>>({});
  const [editing, setEditing] = useState(false);

  const status = workout
    ? getWorkoutDayStatus(
        workout.dayNumber,
        workout.hasSubmitted ?? false,
        parseProgress(workout.progress ?? {}),
      )
    : null;
  const submitted = status?.kind === "submitted";
  const isMember = workout?.isMember ?? false;
  const canSubmit = isMember && status?.kind === "open";
  const wodCount = workout?.wods.length ?? 0;

  // A submitted workout opens with every WOD expanded.
  useEffect(() => {
    if (!submitted) return;
    setExpandedWods(Object.fromEntries(Array.from({ length: wodCount }, (_, i) => [i, true])));
  }, [submitted, wodCount]);

  // Which WODs are marked is kept across reloads.
  const wods: WOD[] = (workout?.wods ?? []).map((wod, index) => ({
    id: `wod-${index}`,
    title: wod.name,
    rawText: wod.rawText ?? undefined,
    exercises: wod.exercises.map((ex) => ({
      name: ex.name,
      instructions: ex.instructions ? [ex.instructions] : undefined,
      exerciseId: ex.exerciseId || "",
      trackingType: ex.trackingType || "reps",
    })),
    completed: completedWods[index] ?? false,
  }));

  const [timerSetupVisible, setTimerSetupVisible] = useState(false);
  const [timerOverlayVisible, setTimerOverlayVisible] = useState(false);
  const [timerMinimized, setTimerMinimized] = useState(false);
  const [activeTimerWod, setActiveTimerWod] = useState<TimerWOD | null>(null);
  const timerIsRunning = useTimerStore((s) => s.isRunning);
  const timerHasStarted = useTimerStore((s) => s.hasStarted);
  const timerIsComplete = useTimerStore((s) => s.isComplete);
  const timerConfigure = useTimerStore((s) => s.configure);
  const timerStart = useTimerStore((s) => s.start);
  const timerStop = useTimerStore((s) => s.stop);
  const timerReset = useTimerStore((s) => s.reset);
  const timerPause = useTimerStore((s) => s.pause);
  const timerResume = useTimerStore((s) => s.resume);

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !timerOverlayVisible });
  }, [timerOverlayVisible, navigation]);

  const handleOpenTimerSetup = useCallback(
    (wod: WOD) => {
      const timerWod: TimerWOD = { id: wod.id, title: wod.title, exercises: wod.exercises, rawText: wod.rawText, completed: wod.completed };
      if ((timerIsRunning || timerHasStarted) && !timerIsComplete) {
        timerStop();
      }
      setActiveTimerWod(timerWod);
      setTimerSetupVisible(true);
    },
    [timerIsRunning, timerHasStarted, timerIsComplete, timerStop],
  );

  const handleTimerStart = useCallback(
    async (config: WODConfig) => {
      await audioService.init();
      timerConfigure(config);
      timerStart();
      setTimerSetupVisible(false);
      setTimerOverlayVisible(true);
      setTimerMinimized(false);
    },
    [timerConfigure, timerStart],
  );

  const handleTimerStop = useCallback(() => {
    timerStop();
    timerReset();
    setTimerOverlayVisible(false);
    setTimerMinimized(false);
    setActiveTimerWod(null);
  }, [timerStop, timerReset]);

  const handleMinimize = useCallback(() => {
    setTimerOverlayVisible(false);
    setTimerMinimized(true);
  }, []);

  const handleExpand = useCallback(() => {
    setTimerOverlayVisible(true);
    setTimerMinimized(false);
  }, []);

  if (!workout || !status) {
    return (
      <Page showBackButton={true} title="Workout Details">
        <View style={styles.centerContainer}>
          {error ? (
            <>
              <Ionicons name="alert-circle-outline" size={48} color={Colors.error[500]} />
              <Gap size={16} />
              <Text style={styles.errorText}>{error}</Text>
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

  if (editing && workout.isAdmin) {
    return (
      <ProgramWorkoutEditor
        programId={programId}
        workout={workout}
        wodsLocked={workout.editLocked}
        onCancel={() => setEditing(false)}
        onSaved={(changes) => {
          setEditing(false);
          // Marked WODs belong to the old list.
          if (changes.wods) draft.clearCompleted();
          update((current) => ({ ...current, ...changes }));
        }}
      />
    );
  }

  const headerRight = workout.isAdmin ? (
    <View style={styles.headerActions}>
      <TouchableOpacity
        style={styles.headerIconBtn}
        onPress={() =>
          router.push({ pathname: "/program/workout/leaderboard", params: { programId, workoutId } })
        }
        accessibilityRole="button"
        accessibilityLabel="Leaderboard"
      >
        <Ionicons name="trophy-outline" size={22} color={Colors.text.primary} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.headerIconBtn}
        onPress={() => setEditing(true)}
        accessibilityRole="button"
        accessibilityLabel="Edit workout"
      >
        <Ionicons name="create-outline" size={22} color={Colors.text.primary} />
      </TouchableOpacity>
    </View>
  ) : undefined;

  const week = Math.ceil(workout.dayNumber / 7);
  const dayOfWeek = ((workout.dayNumber - 1) % 7) + 1;
  const allWodsCompleted = wods.length > 0 && wods.every((w) => w.completed);
  const activeNoteIndex = activeTimerWod
    ? wods.findIndex((w) => w.id === activeTimerWod.id)
    : -1;
  const draftComment = formatWodNotes(
    workout.wods.map((w) => w.name),
    draft.notes,
    1000,
  );

  const toggleWodExpanded = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedWods((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const toggleWodCompleted = (index: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const nowCompleted = !completedWods[index];
    if (nowCompleted) setExpandedWods((e) => ({ ...e, [index]: false }));
    draft.setCompleted(index, nowCompleted);
  };

  const handleCompleteRaw = () => {
    router.push({
      pathname: "/workout/results",
      params: {
        workoutData: JSON.stringify(workout),
        type: "program",
        workoutId,
        programId,
        ...(draftComment ? { draftComment } : {}),
      },
    });
  };

  // An admin who is not a member has nothing to complete, so no bottom bar.
  const footer = !isMember ? undefined : !canSubmit ? (
    <DayStatusBar status={status} now={now} />
  ) : (
    <TouchableOpacity
      style={[styles.footerButton, !allWodsCompleted && styles.footerButtonDisabled]}
      activeOpacity={allWodsCompleted ? 0.85 : 1}
      disabled={!allWodsCompleted}
      onPress={() =>
        workout.wodType === "raw"
          ? handleCompleteRaw()
          : router.push({
              pathname: "/workout/results",
              params: {
        workoutData: JSON.stringify(workout),
        type: "program",
        workoutId,
        programId,
        ...(draftComment ? { draftComment } : {}),
      },
            })
      }
    >
      <Ionicons name="barbell-outline" size={18} color={allWodsCompleted ? "#fff" : Colors.text.secondary} />
      <Text style={[styles.footerButtonText, !allWodsCompleted && { color: Colors.text.secondary }]}>
        {allWodsCompleted ? "Complete Workout" : `Complete Workout (${wods.filter((w) => w.completed).length}/${wods.length})`}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1 }}>
      <Page showBackButton={true} title="Workout Details" scrollable={true} footer={editingNoteIndex === null ? footer : undefined} headerRight={headerRight}>
        <View style={styles.workoutHeader}>
          <View style={styles.workoutHeaderTop}>
            <View style={styles.programBadge}>
              <Ionicons name="calendar" size={12} color={Colors.primary[500]} />
              <Text style={styles.programBadgeText}>Week {week}, Day {dayOfWeek}</Text>
            </View>
          </View>
          {workout.title ? <Text style={styles.workoutTitle}>{workout.title}</Text> : null}
          <Text style={styles.workoutDate}>
            Day {workout.dayNumber} of {isMember ? "your" : "the"} program
          </Text>
          {workout.notes && (
            <View style={styles.notesBox}>
              <Ionicons name="document-text-outline" size={14} color={Colors.text.secondary} />
              <Text style={styles.notesText}>{workout.notes}</Text>
            </View>
          )}

          {workout.referenceLinks && workout.referenceLinks.length > 0 && (
            <View style={styles.refVideosBox}>
              <View style={styles.refVideosHeader}>
                <Ionicons name="play-circle-outline" size={14} color={Colors.primary[500]} />
                <Text style={styles.refVideosTitle}>Reference Videos</Text>
              </View>
              {workout.referenceLinks.map((link, i) => (
                <TouchableOpacity key={i} style={styles.refVideoRow} onPress={() => Linking.openURL(link.videoLink)} activeOpacity={0.7}>
                  <Ionicons name="logo-youtube" size={16} color="#FF0000" />
                  <Text style={styles.refVideoText} numberOfLines={1}>
                    {link.exerciseName}
                  </Text>
                  <Ionicons name="open-outline" size={14} color={Colors.text.secondary} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <Gap size={20} />

        {wods.length > 0 && canSubmit && (
          <>
            <View style={styles.progressRow}>
              <Text style={styles.sectionHeader}>WODs &amp; Exercises</Text>
              <View style={styles.progressBadge}>
                <Text style={styles.progressBadgeText}>{wods.filter((w) => w.completed).length}/{wods.length} done</Text>
              </View>
            </View>
            <Gap size={4} />
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${(wods.filter((w) => w.completed).length / wods.length) * 100}%` }]} />
            </View>
            <Gap size={24} />
          </>
        )}

        {workout.wods.map((wod, i) => {
          const wodState = wods[i];
          return (
            <ExerciseCard
              key={i}
              wod={wod}
              wodIndex={i}
              isExpanded={expandedWods[i] ?? false}
              isCompleted={canSubmit && (wodState?.completed ?? false)}
              hideMarkComplete={!canSubmit}
              onToggle={() => toggleWodExpanded(i)}
              onMarkComplete={() => toggleWodCompleted(i)}
              note={canSubmit ? renderNote(i) : undefined}
              onOpenTimer={wodState ? () => handleOpenTimerSetup(wodState) : undefined}
            />
          );
        })}

        {submitted && workout.userResult && (workout.userResult.results?.length > 0 || workout.userResult.comment) && (
          <>
            <Gap size={4} />
            <View style={styles.resultsSection}>
              <View style={styles.resultsSectionHeader}>
                <Ionicons name="trophy-outline" size={15} color={Colors.primary[500]} />
                <Text style={styles.resultsSectionTitle}>My Results</Text>
              </View>
              {workout.userResult.comment ? (
                <View style={styles.resultCommentRow}>
                  <Ionicons name="chatbubble-outline" size={13} color={Colors.text.secondary} />
                  <Text style={styles.resultCommentText}>{workout.userResult.comment}</Text>
                </View>
              ) : null}
              {workout.userResult.results?.map((r, i) => (
                <View key={i} style={[styles.resultRow, i < (workout.userResult?.results?.length ?? 0) - 1 && styles.resultRowBorder]}>
                  <Text style={styles.resultExerciseName} numberOfLines={1}>
                    {r.exerciseName ?? `Exercise ${i + 1}`}
                  </Text>
                  <Text style={styles.resultValue}>{formatResultValue(r)}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Gap size={24} />
      </Page>

      <TimerSetupSheet visible={timerSetupVisible} onClose={() => setTimerSetupVisible(false)} onConfirm={handleTimerStart} />

      {(timerOverlayVisible || timerMinimized) && (
        <WorkoutTimerOverlay
          visible={timerOverlayVisible}
          wod={activeTimerWod}
          onMinimize={handleMinimize}
          onStop={handleTimerStop}
          onOpenNote={canSubmit && activeNoteIndex >= 0 ? () => setNoteWodIndex(activeNoteIndex) : undefined}
          hasNote={!!draft.notes[activeNoteIndex]?.trim()}
        />
      )}
      <TimerNotePanel
        visible={noteWodIndex !== null}
        wodName={
          noteWodIndex !== null
            ? workout.wods[noteWodIndex]?.name || `WOD ${noteWodIndex + 1}`
            : ""
        }
        value={noteWodIndex !== null ? (draft.notes[noteWodIndex] ?? "") : ""}
        onChange={(text) => {
          if (noteWodIndex !== null) draft.setNote(noteWodIndex, text);
        }}
        onClose={() => {
          draft.flush();
          setNoteWodIndex(null);
        }}
      />
      {timerMinimized && editingNoteIndex === null && (
        <MiniTimer onExpand={handleExpand} onPlayPause={timerIsRunning ? timerPause : timerResume} onStop={handleTimerStop} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  workoutHeader: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.primary[500] + "30",
    gap: 8,
    marginTop: 8,
  },
  workoutHeaderTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  programBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.primary[500] + "18",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  programBadgeText: { fontFamily: FontFamilies.spartanSemiBold, fontSize: responsiveSize(11), color: Colors.primary[500] },
  workoutTitle: { fontFamily: FontFamilies.poppinsBold, fontSize: FontSizes.headingLG, color: Colors.text.primary },
  workoutDate: { fontFamily: FontFamilies.spartanRegular, fontSize: FontSizes.bodyMD, color: Colors.text.primary },
  notesBox: { flexDirection: "row", gap: 8, alignItems: "flex-start", paddingTop: 4 },
  notesText: { fontFamily: FontFamilies.spartanRegular, fontSize: FontSizes.bodySM, color: Colors.text.secondary, flex: 1, lineHeight: 18 },
  refVideosBox: { marginTop: 12, gap: 8 },
  refVideosHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  refVideosTitle: { fontFamily: FontFamilies.spartanBold, fontSize: FontSizes.bodySM, color: Colors.primary[500], textTransform: "uppercase", letterSpacing: 0.5 },
  refVideoRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: Colors.neutral[700] },
  refVideoText: { fontFamily: FontFamilies.spartanRegular, fontSize: FontSizes.bodySM, color: Colors.text.primary, flex: 1 },
  progressRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionHeader: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: FontSizes.bodyMD, color: Colors.text.primary },
  progressBadge: { backgroundColor: Colors.primary[500] + "20", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  progressBadgeText: { fontFamily: FontFamilies.spartanSemiBold, fontSize: responsiveSize(11), color: Colors.primary[500] },
  progressBarTrack: { height: 4, backgroundColor: Colors.neutral[700], borderRadius: 2, overflow: "hidden" },
  progressBarFill: { height: 4, backgroundColor: Colors.primary[500], borderRadius: 2 },
  wodCardWrapper: { marginBottom: 28 },
  wodCard: { backgroundColor: Colors.background.secondary, borderRadius: 14, borderWidth: 1, borderColor: Colors.neutral[700], borderLeftWidth: 3, overflow: "hidden" },
  timerCornerBtn: {
    position: "absolute",
    top: -16,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary[500],
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
  },
  timerCornerIcon: { width: 20, height: 20 },
  wodCardCompleted: { borderColor: Colors.success[500] + "35" },
  markCompleteRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: Colors.neutral[800] + "60" },
  markCompleteRowDone: { backgroundColor: Colors.success[500] + "12" },
  markCompleteText: { fontFamily: FontFamilies.spartanMedium, fontSize: responsiveSize(12), color: Colors.text.secondary },
  markCompleteTextDone: { color: Colors.success[500] },
  wodCardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 14, borderTopWidth: 1, borderTopColor: Colors.neutral[700] },
  wodCardHeaderBesideTimer: { paddingRight: 56 },
  wodCardTitle: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: FontSizes.bodyMD, color: Colors.text.primary, flex: 1, marginRight: 8 },
  wodCardContent: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 2, borderTopWidth: 1, borderTopColor: Colors.neutral[700] },
  wodRawText: { fontFamily: FontFamilies.spartanRegular, fontSize: FontSizes.bodySM, color: Colors.text.primary, lineHeight: 22, paddingTop: 10 },
  exerciseRow: { flexDirection: "row", gap: 12, paddingVertical: 11, alignItems: "flex-start" },
  exerciseRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.neutral[700] + "70" },
  exerciseNumBadge: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", marginTop: 1 },
  exerciseNumText: { fontFamily: FontFamilies.spartanSemiBold, fontSize: responsiveSize(11) },
  exerciseInfo: { flex: 1, gap: 4 },
  exerciseName: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: FontSizes.bodySM, color: Colors.text.primary },
  exerciseInstructions: { fontFamily: FontFamilies.spartanRegular, fontSize: FontSizes.bodyXS, color: Colors.text.secondary, lineHeight: 16 },
  trackingBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: "flex-start" },
  trackingBadgeText: { fontFamily: FontFamilies.spartanSemiBold, fontSize: responsiveSize(10), textTransform: "capitalize" },
  footerButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary[500], borderRadius: 14, paddingVertical: 14 },
  footerButtonDisabled: { backgroundColor: Colors.neutral[700] },
  footerButtonMissed: { backgroundColor: Colors.error[500] + "20" },
  completedFooterButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.success[500], borderRadius: 14, paddingVertical: 14 },
  footerButtonText: { fontFamily: FontFamilies.spartanSemiBold, fontSize: FontSizes.bodyMD, color: "#fff" },
  resultsSection: { backgroundColor: Colors.background.secondary, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.primary[500] + "30", gap: 10 },
  resultsSectionHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  resultsSectionTitle: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: FontSizes.bodySM, color: Colors.primary[500] },
  resultCommentRow: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: Colors.neutral[700] + "80" },
  resultCommentText: {
    textAlign: "auto",
    writingDirection: "auto",
 fontFamily: FontFamilies.spartanRegular, fontSize: FontSizes.bodySM, color: Colors.text.secondary, flex: 1, lineHeight: 18 },
  resultRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  resultRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.neutral[700] + "60", paddingBottom: 8, marginBottom: 2 },
  resultExerciseName: { fontFamily: FontFamilies.spartanMedium, fontSize: FontSizes.bodySM, color: Colors.text.primary, flex: 1, marginRight: 12 },
  resultValue: { fontFamily: FontFamilies.spartanSemiBold, fontSize: FontSizes.bodySM, color: Colors.primary[500] },
  centerContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerActions: { flexDirection: "row", gap: 12 },
  headerIconBtn: { padding: 4 },
  errorText: { fontFamily: FontFamilies.spartanMedium, fontSize: FontSizes.bodyMD, color: Colors.text.secondary },
});
