import { BottomSheet } from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import { Colors, FontFamilies, FontSizes, Spacing } from "@/constants";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

interface CreateSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateGroup: () => void;
}

/** The coach's menu behind the + button on the Groups tab. */
export default function CreateSheet({ visible, onClose, onCreateGroup }: CreateSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Create" minHeight={0}>
      <View style={styles.content}>
        <Button title="Create group" onPress={onCreateGroup} fullWidth />
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={16} color={Colors.text.secondary} />
          <Text style={styles.noteText}>Programs are created on the coach dashboard on the web.</Text>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md },
  note: { flexDirection: "row", alignItems: "flex-start", gap: Spacing.sm },
  noteText: {
    flex: 1,
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
  },
});
