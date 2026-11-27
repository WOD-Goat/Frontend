import { Colors, FontFamilies, FontSizes, responsiveSize } from "@/constants";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";

/** A program's join code for its admins, like on the group screen. Tap to share. */
export default function JoinCodeCard({
  code,
  regenerating,
  onRegenerate,
}: {
  code: string;
  regenerating: boolean;
  onRegenerate: () => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.top}>
        <Text style={styles.label}>Join Code</Text>
        <TouchableOpacity style={styles.regenerateBtn} onPress={onRegenerate} disabled={regenerating}>
          {regenerating ? (
            <ActivityIndicator size="small" color={Colors.primary[500]} />
          ) : (
            <>
              <Ionicons name="refresh-outline" size={14} color={Colors.primary[500]} />
              <Text style={styles.regenerateText}>Regenerate</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={styles.codeRow}
        onPress={() => Share.share({ message: code })}
        accessibilityRole="button"
        accessibilityLabel={`Share join code ${code}`}
      >
        <Text style={styles.code}>{code}</Text>
        <Ionicons name="copy-outline" size={18} color={Colors.primary[500]} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.primary[500] + "30",
    gap: 10,
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  regenerateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.primary[500] + "40",
    backgroundColor: Colors.primary[500] + "10",
  },
  regenerateText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: responsiveSize(11),
    color: Colors.primary[500],
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.background.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.primary[500] + "25",
  },
  code: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: responsiveSize(22),
    color: Colors.primary[500],
    letterSpacing: 5,
  },
});

/** For the loading placeholder that mirrors this card. */
export { styles as joinCodeStyles };
