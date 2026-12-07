import {
  BorderRadius,
  Colors,
  FontFamilies,
  FontSizes,
  Spacing,
} from "@/constants";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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

/** Per-WOD note limit. The combined comment is capped separately on the results screen. */
export const WOD_NOTE_MAX_LENGTH = 500;

interface NoteButtonProps {
  hasNote: boolean;
  onPress: () => void;
  /** Icon color, so it fits both the light cards and the dark timer overlay. */
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** Small note icon; shows a dot when a note exists. */
export function NoteButton({
  hasNote,
  onPress,
  color = Colors.text.secondary,
  size = 20,
  style,
}: NoteButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      style={[styles.noteButton, style]}
      accessibilityRole="button"
      accessibilityLabel={hasNote ? "Edit note" : "Add note"}
    >
      <Ionicons
        name={hasNote ? "document-text" : "document-text-outline"}
        size={size}
        color={hasNote ? Colors.primary[500] : color}
      />
      {hasNote && <View style={styles.dot} />}
    </TouchableOpacity>
  );
}

interface WodNoteSheetProps {
  visible: boolean;
  wodName: string;
  value: string;
  onChange: (text: string) => void;
  onClose: () => void;
}

/**
 * Small bottom sheet with a multiline note for one WOD. Rendered in its own
 * Modal window, so it overlays the timer instead of resizing it.
 */
export function WodNoteSheet({
  visible,
  wodName,
  value,
  onChange,
  onClose,
}: WodNoteSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.base }]}
        >
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {wodName}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Close note"
            >
              <Text style={styles.done}>Done</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            value={value}
            onChangeText={onChange}
            placeholder="Weights, scaling, how it felt…"
            placeholderTextColor={Colors.text.secondary}
            multiline
            maxLength={WOD_NOTE_MAX_LENGTH}
            textAlignVertical="top"
            autoFocus
          />
          <Text style={styles.count}>
            {value.length}/{WOD_NOTE_MAX_LENGTH}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.background.overlay,
  },
  sheet: {
    backgroundColor: Colors.background.secondary,
    borderTopLeftRadius: BorderRadius["2xl"],
    borderTopRightRadius: BorderRadius["2xl"],
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.base,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  title: {
    flex: 1,
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyLG,
    color: Colors.text.primary,
  },
  done: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.primary[500],
  },
  input: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.primary,
    textAlign: "auto",
    writingDirection: "auto",
    minHeight: 120,
    maxHeight: 220,
    padding: 0,
  },
  count: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.tertiary,
    textAlign: "right",
    marginTop: Spacing.sm,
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
});
