import { dayWorkoutCardStyles as workoutCard } from "@/components/home/DayWorkoutCard";
import { joinCodeStyles } from "@/components/program/JoinCodeCard";
import { programDayCardStyles } from "@/components/program/ProgramDayCard";
import { progressCardStyles } from "@/components/program/ProgramProgressCard";
import { dcStyles, styles, W38, wnStyles } from "@/components/program/programScreenStyles";
import Gap from "@/components/ui/Gap";
import Page from "@/components/ui/Page";
import Skeleton from "@/components/ui/Skeleton";
import { Colors, responsiveSize } from "@/constants";
import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

/**
 * A bar in place of one line of text. The hidden text uses the real style, so
 * the line takes exactly the height it will have once loaded.
 */
function TextLine({
  textStyle,
  width,
  height,
}: {
  textStyle: StyleProp<TextStyle>;
  width: number;
  height: number;
}) {
  return (
    <View style={[local.line, { width }]}>
      <Text style={[textStyle, local.hidden]} numberOfLines={1}>
        0
      </Text>
      <View style={local.bar}>
        <Skeleton width={width} height={height} borderRadius={4} />
      </View>
    </View>
  );
}

/** A block in place of a button; its hidden content gives it the button's size. */
function Block({
  style,
  radius,
  children,
}: {
  style: StyleProp<ViewStyle>;
  radius: number;
  children: ReactNode;
}) {
  return (
    <View>
      <View style={[style, local.hidden]}>{children}</View>
      <Skeleton borderRadius={radius} style={local.fill} />
    </View>
  );
}

/**
 * Skeleton for the program screen: header, progress card, week navigator,
 * day chips, day line and workout card. An admin also gets the join code card
 * and tabs, and has a progress card and Leave only as a member.
 */
export default function ProgramSkeleton({
  isAdmin = false,
  isMember = true,
}: {
  isAdmin?: boolean;
  isMember?: boolean;
}) {
  return (
    <Page showBackButton={true} scrollable={false} contentStyle={{ flex: 1, paddingBottom: 0 }}>
      {/* ── Header ──────────────────────────────────────── */}
      <View style={styles.headerRow}>
        <Skeleton width={40} height={40} borderRadius={11} />
        <View style={styles.headerInfo}>
          <TextLine textStyle={styles.programName} width={170} height={14} />
          <TextLine textStyle={styles.subLine} width={100} height={9} />
        </View>
        {isAdmin && (
          <Block style={styles.adminPill} radius={12}>
            <Ionicons name="star" size={12} />
            <Text style={styles.adminPillText}>Admin</Text>
          </Block>
        )}
        {isMember && (
          <Block style={styles.leaveButton} radius={12}>
            <Ionicons name="exit-outline" size={14} />
            <Text style={styles.leaveButtonText}>Leave</Text>
          </Block>
        )}
      </View>

      {isAdmin && (
        <>
          {/* ── Join code ───────────────────────────────── */}
          <Gap size={10} />
          <View style={[joinCodeStyles.section, local.cardBorder]}>
            <View style={joinCodeStyles.top}>
              <TextLine textStyle={joinCodeStyles.label} width={80} height={10} />
              <Block style={joinCodeStyles.regenerateBtn} radius={8}>
                <Ionicons name="refresh-outline" size={14} />
                <Text style={joinCodeStyles.regenerateText}>Regenerate</Text>
              </Block>
            </View>
            <View style={[joinCodeStyles.codeRow, local.cardBorder]}>
              <TextLine textStyle={joinCodeStyles.code} width={140} height={18} />
              <Skeleton width={18} height={18} borderRadius={4} />
            </View>
          </View>
        </>
      )}

      <Gap size={14} />

      {/* ── Tabs ────────────────────────────────────────── */}
      {isAdmin && (
        <>
          <View style={styles.tabRow}>
            {["Workouts", "Athletes"].map((label) => (
              <View key={label} style={styles.tab}>
                <TextLine textStyle={styles.tabLabel} width={80} height={10} />
              </View>
            ))}
          </View>
          <Gap size={16} />
        </>
      )}

      {/* ── Progress card ───────────────────────────────── */}
      {isMember && (
        <>
          <View style={progressCardStyles.card}>
            <View style={progressCardStyles.top}>
              <TextLine textStyle={progressCardStyles.label} width={90} height={12} />
              <TextLine textStyle={progressCardStyles.pct} width={36} height={11} />
            </View>
            <View style={progressCardStyles.track} />
            <TextLine textStyle={progressCardStyles.stats} width={210} height={10} />
          </View>
          <Gap size={16} />
        </>
      )}

      <View style={local.body}>
        {/* ── Week navigator ────────────────────────────── */}
        <View style={wnStyles.container}>
          <View style={wnStyles.chevron}>
            <Ionicons name="chevron-back" size={18} color={W38} />
          </View>
          <View style={wnStyles.titleWrap}>
            <TextLine textStyle={wnStyles.title} width={64} height={13} />
          </View>
          <View style={wnStyles.chevron}>
            <Ionicons name="chevron-forward" size={18} color={W38} />
          </View>
        </View>

        <Gap size={12} />

        {/* ── Day chips ─────────────────────────────────── */}
        <View style={dcStyles.row}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <View key={i} style={dcStyles.chip}>
              <Text style={dcStyles.dayLabel}>Day</Text>
              <TextLine textStyle={dcStyles.dayNum} width={responsiveSize(20)} height={responsiveSize(20)} />
              <View style={dcStyles.indicator}>
                <Skeleton width={responsiveSize(6)} height={responsiveSize(6)} borderRadius={responsiveSize(3)} />
              </View>
            </View>
          ))}
        </View>

        <Gap size={14} />

        {/* ── Day line ──────────────────────────────────── */}
        <View style={programDayCardStyles.header}>
          <TextLine textStyle={programDayCardStyles.title} width={120} height={11} />
        </View>

        {/* ── Workout card ──────────────────────────────── */}
        <View style={[workoutCard.card, local.cardBorder]}>
          <TextLine textStyle={workoutCard.title} width={190} height={18} />
          <TextLine textStyle={workoutCard.subLine} width={140} height={10} />
          <View style={workoutCard.divider} />
          {[0, 1].map((i) => (
            <View key={i} style={workoutCard.wodRow}>
              <TextLine textStyle={workoutCard.wodNumeral} width={responsiveSize(44)} height={responsiveSize(28)} />
              <View style={workoutCard.wodBody}>
                <TextLine textStyle={workoutCard.wodName} width={130} height={12} />
                <TextLine textStyle={workoutCard.wodBodyText} width={180} height={10} />
                <TextLine textStyle={workoutCard.wodBodyText} width={150} height={10} />
              </View>
            </View>
          ))}
          <View style={[workoutCard.footer, local.footer]}>
            <TextLine textStyle={workoutCard.footerText} width={80} height={10} />
          </View>
        </View>
      </View>
    </Page>
  );
}

const local = StyleSheet.create({
  body: { flex: 1, overflow: "hidden" },
  line: { justifyContent: "center" },
  hidden: { opacity: 0 },
  fill: { ...StyleSheet.absoluteFillObject, height: "100%" },
  bar: { ...StyleSheet.absoluteFillObject, justifyContent: "center" },
  // The loaded card has a tinted border; the placeholder keeps it neutral.
  cardBorder: { borderColor: Colors.neutral[700] },
  footer: { borderTopColor: Colors.neutral[700] },
});
