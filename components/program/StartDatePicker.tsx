import { BottomSheet } from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import { Spacing } from "@/constants";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useCallback, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";

interface StartDatePickerProps {
  /** The current start date. */
  value: Date;
  onClose: () => void;
  onPick: (date: Date) => void;
}

/**
 * Mount it to open it. Android shows the native date dialog; iOS shows the
 * spinner in a sheet.
 */
export default function StartDatePicker({ value, onClose, onPick }: StartDatePickerProps) {
  // Held in state so a parent re-render does not reset the picker.
  const [initial] = useState(value);
  const [date, setDate] = useState(value);

  // The Android picker reopens its dialog whenever `onChange` is a new function,
  // so it gets a stable one that reads the latest callbacks.
  const callbacks = useRef({ onClose, onPick });
  callbacks.current = { onClose, onPick };
  const onAndroidChange = useCallback((event: DateTimePickerEvent, selected?: Date) => {
    callbacks.current.onClose();
    if (event.type === "set" && selected) callbacks.current.onPick(selected);
  }, []);

  if (Platform.OS === "android") {
    return (
      <DateTimePicker
        value={initial}
        mode="date"
        display="default"
        minimumDate={new Date()}
        onChange={onAndroidChange}
      />
    );
  }

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title="Change start date"
      minHeight={0}
      footer={
        <View style={styles.footer}>
          <Button
            title="Save"
            size="large"
            fullWidth
            onPress={() => {
              onClose();
              onPick(date);
            }}
          />
          <Button title="Cancel" variant="outline" fullWidth onPress={onClose} />
        </View>
      }
    >
      <DateTimePicker
        value={date}
        mode="date"
        display="spinner"
        themeVariant="dark"
        minimumDate={new Date()}
        onChange={(_, selected) => {
          if (selected) setDate(selected);
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, gap: Spacing.sm },
});
