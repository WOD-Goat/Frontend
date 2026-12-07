import { usePageScrollToFocused } from "@/components/ui/Page";
import {
  BorderRadius,
  Colors,
  FontFamilies,
  FontSizes,
  Spacing,
} from "@/constants";
import {
  selectIntervalTime,
  selectPrimaryTime,
  useTimerStore,
} from "@/lib/timer/viewmodels/timerStore";
import { describeSetup } from "@/lib/timer/describeSetup";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const NOTE_LINE_HEIGHT = 22;
const NO_TIME = "--:--";
/** Timer modes that have a total time and rounds next to the interval clock. */
const INTERVAL_MODES = ["EMOM", "EXMOM", "TABATA", "CUSTOM"];
/** Per-WOD note limit. The combined comment is capped separately on the results screen. */
export const WOD_NOTE_MAX_LENGTH = 500;
/** The counter only shows this close to the limit. */
const COUNTER_THRESHOLD = 50;

const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

interface NoteInputProps {
  value: string;
  onChange: (text: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onContentSizeChange?: () => void;
  inputRef?: React.Ref<TextInput>;
  autoFocus?: boolean;
  /** Hold three lines; otherwise fit the text, up to three. */
  expanded?: boolean;
}

/** The multiline field and its near-limit counter. */
function NoteInput({
  value,
  inputRef,
  onChange,
  autoFocus = true,
  expanded = true,
  ...events
}: NoteInputProps) {
  return (
    <>
      <TextInput
        ref={inputRef}
        style={[styles.input, expanded && styles.inputExpanded]}
        value={value}
        onChangeText={onChange}
        placeholder="Log your time, rounds, reps or weights"
        placeholderTextColor={Colors.text.secondary}
        multiline
        maxLength={WOD_NOTE_MAX_LENGTH}
        textAlignVertical="top"
        autoFocus={autoFocus}
        {...events}
      />
      {value.length >= WOD_NOTE_MAX_LENGTH - COUNTER_THRESHOLD && (
        <Text style={styles.count}>
          {value.length}/{WOD_NOTE_MAX_LENGTH}
        </Text>
      )}
    </>
  );
}

interface InlineWodNoteProps {
  value: string;
  onChange: (text: string) => void;
  /** Editing ended: save now. */
  onDone: () => void;
  /** Lets the screen move fixed elements out of the way while typing. */
  onEditingChange: (editing: boolean) => void;
}

/** Result note on a WOD card: a quiet line that turns into a field in place. */
export function InlineWodNote({
  value,
  onChange,
  onDone,
  onEditingChange,
}: InlineWodNoteProps) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const scrollToFocused = usePageScrollToFocused();
  const editingChange = useRef(onEditingChange);
  editingChange.current = onEditingChange;

  useEffect(() => {
    if (!editing) return;
    editingChange.current(true);
    // Android's back button hides the keyboard but leaves the field focused.
    const sub = Keyboard.addListener("keyboardDidHide", () =>
      inputRef.current?.blur(),
    );
    return () => {
      sub.remove();
      editingChange.current(false);
    };
  }, [editing]);

  // A filled note stays in the same field instead of switching to a <Text>,
  // which dropped Arabic on Android once the field lost focus.
  if (editing || value.trim() !== "") {
    return (
      <View style={styles.row}>
        <View style={styles.accent}>
          <NoteInput
            inputRef={inputRef}
            value={value}
            onChange={onChange}
            autoFocus={editing}
            expanded={editing}
            onFocus={() => {
              setEditing(true);
              scrollToFocused();
            }}
            onContentSizeChange={editing ? scrollToFocused : undefined}
            onBlur={() => {
              onDone();
              setEditing(false);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => setEditing(true)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel="Add your result"
    >
      <View style={styles.emptyRow}>
        <Ionicons
          name="document-text-outline"
          size={16}
          color={Colors.text.secondary}
        />
        <Text style={styles.emptyText}>Log your time, rounds, reps or weights</Text>
      </View>
    </TouchableOpacity>
  );
}

interface NoteButtonProps {
  hasNote: boolean;
  onPress: () => void;
  /** Icon color, so it fits the dark timer overlay. */
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** Small note icon for the timer header; shows a dot when a note exists. */
export function NoteButton({
  hasNote,
  onPress,
  color = Colors.text.secondary,
  size = 20,
  style,
}: NoteButtonProps) {
  // Green once the timer finishes, as a nudge to log the result.
  const isComplete = useTimerStore((s) => s.isComplete);
  const accent = isComplete ? Colors.success[500] : Colors.primary[500];
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={HIT_SLOP}
      style={[styles.noteButton, style]}
      accessibilityRole="button"
      accessibilityLabel={hasNote ? "Edit note" : "Add note"}
    >
      <Ionicons
        name={hasNote ? "document-text" : "document-text-outline"}
        size={size}
        color={isComplete || hasNote ? accent : color}
      />
      {hasNote && <View style={[styles.dot, { backgroundColor: accent }]} />}
    </TouchableOpacity>
  );
}

/**
 * What the timer screen shows (mode, phase, time, round, total), as a reference
 * while logging. Subscribes on its own so a tick re-renders only this strip.
 */
function TimerReference() {
  const config = useTimerStore((s) => s.config);
  const mode = config?.mode;
  const elapsed = useTimerStore((s) =>
    s.isComplete ? s.display.elapsedSeconds : 0,
  );
  const label = useTimerStore((s) => s.display.label);
  const time = useTimerStore(selectPrimaryTime);
  const totalTime = useTimerStore(selectIntervalTime);
  const round = useTimerStore((s) => s.display.currentRound);
  const totalRounds = useTimerStore((s) => s.display.totalRounds);
  const isComplete = useTimerStore((s) => s.isComplete);
  // Before the workout clock starts there is nothing to reference yet, so the
  // lead-in shows placeholders instead of "Get Ready" and its countdown.
  const waiting = useTimerStore(
    (s) => !s.hasStarted || s.display.phase === "COUNTDOWN",
  );

  const modeName = mode?.replace("_", " ");
  const hasIntervals = mode !== undefined && INTERVAL_MODES.includes(mode);
  const roundText = waiting
    ? hasIntervals
      ? "ROUND – / –"
      : null
    : totalRounds !== undefined
      ? `ROUND ${round} / ${totalRounds}`
      : null;
  const totalText = waiting
    ? hasIntervals
      ? NO_TIME
      : null
    : totalTime;
  // Some modes label the phase with the mode name or the round: show those once.
  const rawPhase = label.toUpperCase();
  const phase =
    waiting || rawPhase === modeName || rawPhase === roundText ? "" : rawPhase;

  // Finished: show what was set up, in green, instead of the stopped clock.
  if (isComplete && config) {
    const setup = describeSetup(config, elapsed);
    return (
      <View style={[styles.reference, styles.referenceDone]}>
        <View style={styles.referenceSide}>
          <Text style={[styles.mode, styles.doneColor]}>{modeName}</Text>
          {setup.detail !== "" && (
            <Text style={styles.details}>{setup.detail}</Text>
          )}
        </View>
        <Text style={[styles.clock, styles.doneColor]}>{setup.main}</Text>
      </View>
    );
  }

  // Two balanced columns: mode and total on the left, time and round on the right.
  return (
    <View style={styles.reference}>
      <View style={styles.referenceSide}>
        <Text style={styles.mode} numberOfLines={2}>
          {[modeName, phase].filter(Boolean).join(" · ")}
        </Text>
        {totalText !== null && (
          <Text style={styles.details}>TOTAL {totalText}</Text>
        )}
      </View>
      <View style={[styles.referenceSide, styles.referenceEnd]}>
        <Text style={styles.clock}>{waiting ? NO_TIME : time}</Text>
        {roundText && <Text style={styles.details}>{roundText}</Text>}
      </View>
    </View>
  );
}

interface TimerNotePanelProps {
  visible: boolean;
  wodName: string;
  value: string;
  onChange: (text: string) => void;
  onClose: () => void;
}

/**
 * Note editor over the running timer. Anchored at the top so the keyboard never
 * covers the clock; its own Modal window, so the timer is not resized.
 */
export function TimerNotePanel({
  visible,
  wodName,
  value,
  onChange,
  onClose,
}: TimerNotePanelProps) {
  const insets = useSafeAreaInsets();
  const isComplete = useTimerStore((s) => s.isComplete);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close note"
      />
      <View style={[styles.panel, { marginTop: insets.top + Spacing.sm }]}>
        <View style={styles.panelHeader}>
          <View style={styles.badge}>
            <Ionicons
              name="stopwatch"
              size={20}
              color={isComplete ? Colors.success[500] : Colors.primary[500]}
            />
          </View>
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>YOUR RESULT</Text>
            <Text style={styles.title} numberOfLines={1}>
              {wodName}
            </Text>
          </View>
        </View>
        <TimerReference />
        <View style={styles.field}>
          <NoteInput
            value={value}
            onChange={onChange}
          />
        </View>
        <View style={styles.panelFooter}>
          <Text style={styles.hint}>Saved as you type</Text>
          <TouchableOpacity
            style={styles.doneButton}
            onPress={onClose}
            hitSlop={HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Close note"
          >
            <Text style={styles.doneText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.neutral[700],
  },
  emptyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  emptyText: {
    fontFamily: FontFamilies.spartanMedium,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.secondary,
  },
  accent: {
    borderLeftWidth: 2,
    borderLeftColor: Colors.primary[500],
    paddingLeft: Spacing.md,
  },
  input: {
    fontFamily: FontFamilies.spartanMedium,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.primary,
    textAlign: "auto",
    writingDirection: "auto",
    padding: 0,
    lineHeight: NOTE_LINE_HEIGHT,
    // Never more than three lines; longer notes scroll inside.
    maxHeight: NOTE_LINE_HEIGHT * 3,
  },
  inputExpanded: {
    height: NOTE_LINE_HEIGHT * 3,
  },
  count: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.tertiary,
    textAlign: "right",
    marginTop: Spacing.xs,
  },
  noteButton: {
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: Spacing.sm,
  },
  dot: {
    position: "absolute",
    top: -2,
    right: -3,
    width: 8,
    height: 8,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary[500],
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.background.overlay,
  },
  panel: {
    backgroundColor: Colors.background.secondary,
    borderRadius: BorderRadius["2xl"],
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    marginHorizontal: Spacing.md,
    padding: Spacing.base,
    gap: Spacing.md,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.background.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { flex: 1 },
  eyebrow: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
    letterSpacing: 2,
  },
  title: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyLG,
    color: Colors.text.primary,
  },
  reference: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  referenceSide: { flex: 1, gap: Spacing.xs },
  referenceEnd: { alignItems: "flex-end" },
  referenceDone: { borderWidth: 1, borderColor: Colors.success[500] },
  doneColor: { color: Colors.success[500] },
  mode: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: FontSizes.bodyLG,
    color: Colors.primary[500],
    letterSpacing: 2,
  },
  details: {
    fontFamily: FontFamilies.spartanMedium,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
  },
  clock: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: FontSizes.heading2XL,
    color: Colors.text.primary,
    fontVariant: ["tabular-nums"],
  },
  field: {
    backgroundColor: Colors.background.primary,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.primary[500],
    padding: Spacing.md,
  },
  panelFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  hint: {
    fontFamily: FontFamilies.spartanMedium,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
  },
  doneButton: {
    backgroundColor: Colors.primary[500],
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  doneText: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.primary,
  },
});
