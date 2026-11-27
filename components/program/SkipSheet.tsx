import { Colors, FontFamilies, FontSizes, responsiveSize } from "@/constants";
import { formatDayList, type SkipPreview } from "@/utils/programDays";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { BottomSheet as RNBottomSheet } from "react-native-btr";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface SkipSheetProps {
  visible: boolean;
  targetDay: number;
  preview: SkipPreview;
  onClose: () => void;
  /** Rejects with the message to show; resolves once the skip is done. */
  onConfirm: () => Promise<void>;
}

/** Styled like TimerSetupSheet: header, cards and a pinned action. */
export default function SkipSheet({
  visible,
  targetDay,
  preview,
  onClose,
  onConfirm,
}: SkipSheetProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  // Reset on every opening, during render so the old tick is never shown.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setAcknowledged(false);
      setError(null);
    }
  }

  // Keep showing what was confirmed while the request runs and the sheet closes.
  const shownRef = useRef({ targetDay, preview });
  if (visible && !submitting) shownRef.current = { targetDay, preview };
  const shown = shownRef.current;

  const handleClose = () => {
    if (!inFlight.current) onClose();
  };

  const handleConfirm = async () => {
    if (!acknowledged || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to skip");
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const { missedDays, passesRestDays, targetLocked } = shown.preview;
  const missedCount = missedDays.length;
  const dayList = formatDayList(missedDays);
  let skippedText = "No workouts will be skipped or marked as missed.";
  let acknowledgement = "I understand this can't be undone.";
  if (missedCount === 1) {
    skippedText = `1 workout will be skipped: ${dayList}. It will be counted as missed.`;
    acknowledgement =
      "I understand this workout will be marked as missed and this can't be undone.";
  } else if (missedCount > 1) {
    skippedText = `${missedCount} workouts will be skipped: ${dayList}. Skipped workouts are counted as missed.`;
    acknowledgement =
      "I understand these workouts will be marked as missed and this can't be undone.";
  }
  const disabled = !acknowledged;

  return (
    <RNBottomSheet visible={visible} onBackButtonPress={handleClose} onBackdropPress={handleClose}>
      <View
        style={[
          styles.sheet,
          { maxHeight: windowHeight * 0.92, paddingBottom: insets.bottom + 16 },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Skip Workout Days
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerSideBtn}
            onPress={handleClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={responsiveSize(22)} color={Colors.text.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.warningNote} accessibilityRole="alert">
            <Ionicons name="warning" size={responsiveSize(22)} color={Colors.warning[500]} />
            <View style={styles.warningText}>
              <Text style={styles.warningTitle}>Warning</Text>
              <Text style={styles.warningBody}>{skippedText}</Text>
              <Text style={styles.warningBody}>
                You will be on Day {shown.targetDay}.{" "}
                {targetLocked ? "It unlocks tomorrow." : "It opens today."}
              </Text>
            </View>
          </View>

          {passesRestDays && (
            <Text style={styles.note}>Rest days you skip count as completed, not missed.</Text>
          )}

          <TouchableOpacity
            style={styles.checkRow}
            onPress={() => setAcknowledged((value) => !value)}
            disabled={submitting}
            activeOpacity={0.8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acknowledged, disabled: submitting }}
          >
            <Ionicons
              name={acknowledged ? "checkbox" : "square-outline"}
              size={responsiveSize(24)}
              color={acknowledged ? Colors.primary[500] : Colors.neutral[500]}
            />
            <Text style={styles.checkLabel}>{acknowledgement}</Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.footer}>
          {error && <Text style={styles.error}>{error}</Text>}
          <TouchableOpacity
            style={[styles.actionBtn, disabled && styles.actionBtnDisabled]}
            onPress={handleConfirm}
            disabled={disabled || submitting}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: disabled || submitting, busy: submitting }}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={Colors.text.inverse} />
            ) : (
              <Ionicons
                name="play-skip-forward"
                size={responsiveSize(18)}
                color={disabled ? Colors.neutral[500] : Colors.text.inverse}
              />
            )}
            <Text style={[styles.actionBtnText, disabled && styles.actionBtnTextDisabled]}>
              Skip to Day {shown.targetDay}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </RNBottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[700],
    gap: 8,
  },
  headerSideBtn: { width: 32, alignItems: "flex-start" },
  headerCenter: { flex: 1 },
  headerTitle: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: FontSizes.headingLG,
    color: Colors.text.primary,
    lineHeight: 26,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 8, gap: 18 },
  warningNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: Colors.warning[500] + "1A",
    borderWidth: 1,
    borderColor: Colors.warning[500] + "80",
    borderRadius: 16,
    padding: 14,
  },
  warningText: { flex: 1, gap: 6 },
  warningTitle: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: responsiveSize(15),
    color: Colors.warning[500],
    letterSpacing: 0.3,
  },
  warningBody: {
    fontFamily: FontFamilies.poppinsMedium,
    fontSize: FontSizes.bodySM,
    color: Colors.text.primary,
    lineHeight: responsiveSize(20),
  },
  note: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.secondary[600],
    borderRadius: 16,
    padding: 14,
  },
  checkLabel: {
    flex: 1,
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.primary,
    lineHeight: responsiveSize(20),
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.neutral[700],
    gap: 8,
  },
  error: {
    fontFamily: FontFamilies.poppinsMedium,
    fontSize: FontSizes.bodySM,
    color: Colors.error[500],
    textAlign: "center",
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary[500],
    borderRadius: 14,
    paddingVertical: 14,
  },
  actionBtnDisabled: { backgroundColor: Colors.neutral[700] },
  actionBtnTextDisabled: { color: Colors.neutral[500] },
  actionBtnText: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: FontSizes.bodyLG,
    color: Colors.text.inverse,
    letterSpacing: 0.5,
  },
});
