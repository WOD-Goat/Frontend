// Shared by the program screen and its loading skeleton, so their layouts match.
import { Colors, FontFamilies, FontSizes, responsiveSize } from "@/constants";
import { StyleSheet } from "react-native";

const ORANGE = Colors.primary[500];
const W62 = "rgba(255,255,255,0.62)";
export const W38 = "rgba(255,255,255,0.38)";

export const wnStyles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Colors.background.secondary,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  chevron: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  titleWrap: { flex: 1, height: 34, alignItems: "center", justifyContent: "center" },
  title: { textAlign: "center", fontFamily: FontFamilies.spartanBold, fontSize: responsiveSize(17), color: Colors.text.inverse },
});

export const dcStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: Colors.secondary[700],
    borderRadius: responsiveSize(20),
    paddingHorizontal: responsiveSize(6),
    paddingVertical: responsiveSize(6),
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    gap: responsiveSize(4),
  },
  chip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: responsiveSize(8),
    paddingHorizontal: responsiveSize(2),
    borderRadius: responsiveSize(14),
    gap: responsiveSize(3),
    borderWidth: 1,
    borderColor: "transparent",
  },
  chipToday: { backgroundColor: Colors.primary[500] },
  chipSelected: { backgroundColor: Colors.primary[500] + "18", borderColor: Colors.primary[500] },
  dayLabel: {
    fontFamily: FontFamilies.spartanMedium,
    fontSize: responsiveSize(10),
    color: Colors.text.secondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  dayNum: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: responsiveSize(26),
    color: Colors.text.inverse,
    lineHeight: responsiveSize(28),
  },
  indicator: { height: responsiveSize(12), alignItems: "center", justifyContent: "center" },
  dot: { width: responsiveSize(6), height: responsiveSize(6), borderRadius: responsiveSize(3) },
  restLabel: {
    fontFamily: FontFamilies.spartanBold,
    fontSize: responsiveSize(8),
    color: Colors.text.secondary,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  textWhite: { color: Colors.text.inverse },
  textOrange: { color: Colors.primary[500] },
});

export const styles = StyleSheet.create({
  stateContainer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingVertical: 48 },
  stateText: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.text.secondary,
    textAlign: "center",
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  monogram: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  monogramText: { fontFamily: FontFamilies.poppinsBold, fontSize: responsiveSize(14), color: Colors.text.inverse, letterSpacing: 0.5 },
  headerInfo: { flex: 1 },
  programName: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: responsiveSize(18), color: Colors.text.inverse, lineHeight: responsiveSize(22) },
  subLine: { fontFamily: FontFamilies.poppinsRegular, fontSize: responsiveSize(11.5), color: W62, marginTop: 1 },
  adminPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.primary[500] + "18",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  adminPillText: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: responsiveSize(11), color: Colors.primary[500] },
  // The tabs of the group screen.
  tabRow: {
    flexDirection: "row",
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: Colors.primary[500] + "22",
    borderWidth: 1,
    borderColor: Colors.primary[500] + "50",
  },
  tabLabel: { fontFamily: FontFamilies.poppinsMedium, fontSize: FontSizes.bodySM, color: Colors.text.secondary },
  tabLabelActive: { color: Colors.primary[500], fontFamily: FontFamilies.poppinsSemiBold },
  leaveButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.error[500] + "15",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.error[500] + "40",
  },
  leaveButtonText: { fontFamily: FontFamilies.poppinsSemiBold, fontSize: responsiveSize(11), color: Colors.error[500] },
});
