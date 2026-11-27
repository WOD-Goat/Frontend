import { ApiError } from "@/api/errors";
import { programsService } from "@/api/services/programs";
import { useToast } from "@/components/lib/toast/ToastProvider";
import BulletTextArea from "@/components/ui/BulletTextArea";
import Button from "@/components/ui/Button";
import Page from "@/components/ui/Page";
import { Colors, FontFamilies, FontSizes, responsiveSize } from "@/constants";
import type { ProgramWorkout, UpdateProgramWorkoutData, WODData } from "@/types";
import { useRef, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

interface DraftWod {
  key: string;
  name: string;
  rawText: string;
  /** The stored WOD, so fields the form does not show are kept. */
  source?: WODData;
}

const toDraft = (wods: WODData[]): DraftWod[] =>
  wods.map((wod, i) => ({
    key: `wod-${i}`,
    name: wod.name ?? "",
    rawText: wod.rawText ?? "",
    source: wod,
  }));

/** The same checks the server makes when a raw workout is created. */
function validateWods(wods: DraftWod[]): string | null {
  if (wods.length === 0) return "You must have at least one WOD";
  if (wods.some((wod) => !wod.name.trim())) return "Each WOD must have a name";
  if (wods.some((wod) => !wod.rawText.trim())) return "Each WOD must have a description";
  return null;
}

/**
 * Edit mode of a program day-workout, laid out like the group workout's. Title
 * and notes can always be changed, WODs only for free text workouts. While
 * `wodsLocked`, WODs cannot be added or removed (results are linked to their
 * position). The day cannot be changed, and only changed fields are sent.
 */
export default function ProgramWorkoutEditor({
  programId,
  workout,
  wodsLocked,
  onCancel,
  onSaved,
}: {
  programId: string;
  workout: ProgramWorkout;
  wodsLocked: boolean;
  onCancel: () => void;
  onSaved: (changes: UpdateProgramWorkoutData) => void;
}) {
  // What the form started from; a reload while editing does not change it.
  const [original] = useState(workout);
  const [title, setTitle] = useState(original.title ?? "");
  const [notes, setNotes] = useState(original.notes ?? "");
  const [wods, setWods] = useState(() => toDraft(original.wods));
  const [saving, setSaving] = useState(false);
  const nextKey = useRef(0);
  const { showToast } = useToast();
  const isRaw = original.wodType === "raw";

  const updateWod = (key: string, change: Partial<DraftWod>) =>
    setWods((prev) => prev.map((wod) => (wod.key === key ? { ...wod, ...change } : wod)));

  const addWod = () => {
    nextKey.current += 1;
    setWods((prev) => [...prev, { key: `new-${nextKey.current}`, name: "", rawText: "" }]);
  };

  const removeWod = (key: string) => {
    if (wods.length <= 1) {
      showToast({ type: "error", label: "You must have at least one WOD" });
      return;
    }
    setWods((prev) => prev.filter((wod) => wod.key !== key));
  };

  const getChanges = (): UpdateProgramWorkoutData => {
    const changes: UpdateProgramWorkoutData = {};
    if (title !== (original.title ?? "")) changes.title = title.trim() || null;
    if (notes !== (original.notes ?? "")) changes.notes = notes.trim() || null;
    const wodsChanged =
      isRaw &&
      (wods.length !== original.wods.length ||
        wods.some((wod, i) => {
          const before = original.wods[i];
          return (
            wod.source !== before ||
            wod.name !== (before.name ?? "") ||
            wod.rawText !== (before.rawText ?? "")
          );
        }));
    if (wodsChanged) {
      changes.wods = wods.map((wod) => ({
        ...wod.source,
        name: wod.name.trim(),
        rawText: wod.rawText,
        exercises: wod.source?.exercises ?? [],
      }));
    }
    return changes;
  };

  const handleSave = async () => {
    const changes = getChanges();
    if (Object.keys(changes).length === 0) {
      onCancel();
      return;
    }
    // The lock can arrive after a WOD was already added or removed here.
    const listChanged =
      !!changes.wods &&
      (wods.length !== original.wods.length ||
        wods.some((wod, i) => wod.source !== original.wods[i]));
    if (wodsLocked && listChanged) {
      showToast({
        type: "error",
        label: "Athletes have joined, so WODs cannot be added or removed. Cancel and edit again.",
      });
      return;
    }
    const invalid = changes.wods ? validateWods(wods) : null;
    if (invalid) {
      showToast({ type: "error", label: invalid });
      return;
    }
    try {
      setSaving(true);
      const response = await programsService.updateProgramWorkout(programId, original.id, changes);
      if (!response.success) throw new Error(response.message || "Failed to update workout");
      showToast({ type: "success", label: "Workout updated successfully!" });
      onSaved(changes);
    } catch (err) {
      let message = (err instanceof Error && err.message) || "Failed to update workout";
      if (err instanceof ApiError && err.code) message = `${message} (${err.code})`;
      showToast({ type: "error", label: message });
      setSaving(false);
    }
  };

  const footer = (
    <View style={styles.footer}>
      <View style={styles.footerButton}>
        <Button title="Cancel" size="large" onPress={onCancel} variant="secondary" disabled={saving} />
      </View>
      <View style={styles.footerButton}>
        <Button title="Save" size="large" onPress={handleSave} loading={saving} />
      </View>
    </View>
  );

  return (
    <Page showBackButton title="Workout Details" scrollable footer={footer}>
      <View style={styles.metaCard}>
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Workout Title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Monday Strength"
            placeholderTextColor={Colors.text.tertiary}
          />
        </View>
        <View style={styles.lastInputGroup}>
          <Text style={styles.inputLabel}>Notes</Text>
          <TextInput
            style={[styles.input, styles.notesInput]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Add notes for this workout..."
            placeholderTextColor={Colors.text.tertiary}
            multiline
          />
        </View>
      </View>

      {isRaw ? (
        <View style={styles.wods}>
          {wodsLocked && (
            <Text style={styles.lockedNote}>
              WODs cannot be added or removed once athletes have joined, because their results are
              linked to each WOD&apos;s position. Names and descriptions can be edited.
            </Text>
          )}
          {wods.map((wod, i) => (
            <View key={wod.key} style={styles.wodCard}>
              <View style={styles.wodHeader}>
                <Text style={styles.wodLabel}>WOD {i + 1}</Text>
                {!wodsLocked && wods.length > 1 && (
                  <TouchableOpacity style={styles.removeWodBtn} onPress={() => removeWod(wod.key)}>
                    <Text style={styles.removeWodText}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>WOD Name</Text>
                <TextInput
                  style={styles.input}
                  value={wod.name}
                  onChangeText={(name) => updateWod(wod.key, { name })}
                  placeholder='e.g., "Metcon" or "Strength"'
                  placeholderTextColor={Colors.text.tertiary}
                />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Workout Description</Text>
                <BulletTextArea
                  inputContainerStyle={styles.textarea}
                  inputStyle={styles.textareaInput}
                  value={wod.rawText}
                  onChangeText={(rawText) => updateWod(wod.key, { rawText })}
                  placeholder="Describe this WOD..."
                  minHeight={160}
                />
              </View>
            </View>
          ))}
          {!wodsLocked && (
            <TouchableOpacity style={styles.addWodBtn} onPress={addWod}>
              <Text style={styles.addWodText}>+ Add WOD</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <Text style={styles.structuredNote}>
          This workout has an exercise list. Edit its WODs and exercises on the coach dashboard
          on the web.
        </Text>
      )}
    </Page>
  );
}

// Matches the edit mode of the group workout screen.
const styles = StyleSheet.create({
  footer: { flexDirection: "row", gap: 12 },
  footerButton: { flex: 1 },
  metaCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
  },
  inputGroup: { marginBottom: 12 },
  lastInputGroup: { marginBottom: 0 },
  inputLabel: {
    fontFamily: FontFamilies.poppinsMedium,
    fontSize: responsiveSize(12),
    color: Colors.text.secondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.background.primary,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Colors.text.primary,
    fontSize: FontSizes.bodySM,
    fontFamily: FontFamilies.poppinsRegular,
  },
  notesInput: { minHeight: 80, textAlignVertical: "top", paddingTop: 10 },
  wods: { paddingTop: 8 },
  wodCard: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    borderLeftWidth: 3,
    borderLeftColor: Colors.primary[500],
  },
  wodHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  wodLabel: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.primary,
  },
  removeWodBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: Colors.error[500],
    borderRadius: 6,
  },
  removeWodText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: responsiveSize(12),
    color: Colors.text.inverse,
  },
  textarea: { minHeight: 160 },
  textareaInput: {
    color: Colors.text.primary,
    fontSize: FontSizes.bodySM,
    fontFamily: FontFamilies.poppinsRegular,
  },
  addWodBtn: {
    backgroundColor: Colors.primary[500],
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  addWodText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.inverse,
  },
  lockedNote: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  structuredNote: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
