import Button from "@/components/ui/Button";
import Gap from "@/components/ui/Gap";
import { Colors, FontFamilies, FontSizes } from "@/constants";
import type { useProgramMembers } from "@/hooks/useProgramMembers";
import type { ProgramMember } from "@/types";
import { formatStartDate, isNotStarted, startDateFromUnlock } from "@/utils/programDays";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

/** "Day 5/84", "Starts <date>" or "Completed". */
function getDayLabel(member: ProgramMember, durationDays: number): string {
  if (member.isComplete) return "Completed";
  if (isNotStarted(member) && member.nextUnlockAt) {
    return `Starts ${formatStartDate(startDateFromUnlock(member.nextUnlockAt))}`;
  }
  return `Day ${member.currentDayNumber}/${durationDays}`;
}

function MemberRow({
  member,
  programId,
  durationDays,
}: {
  member: ProgramMember;
  programId: string;
  durationDays: number;
}) {
  const name = member.name || "Athlete";
  return (
    <Pressable
      style={styles.row}
      onPress={() =>
        router.push({
          pathname: "/program/member/[userId]",
          params: { userId: member.userId, programId, durationDays: String(durationDays) },
        })
      }
    >
      <View style={styles.avatar}>
        {member.profilePictureUrl ? (
          <Image source={{ uri: member.profilePictureUrl }} style={styles.avatarImage} contentFit="cover" />
        ) : (
          <Text style={styles.avatarText}>{name[0].toUpperCase()}</Text>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.detail}>
          {getDayLabel(member, durationDays)} · {member.progressPct}%
          {member.missedCount > 0 && (
            <Text style={styles.missed}> · {member.missedCount} missed</Text>
          )}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={Colors.neutral[600]} />
    </Pressable>
  );
}

/** The Athletes tab of the program screen. */
export default function ProgramMembersList({
  list,
  programId,
  durationDays,
}: {
  list: ReturnType<typeof useProgramMembers>;
  programId: string;
  durationDays: number;
}) {
  const { members, error, loadingMore, loadMore, retry } = list;

  if (!members) {
    return (
      <View style={styles.center}>
        {error ? (
          <>
            <Ionicons name="alert-circle-outline" size={48} color={Colors.error[500]} />
            <Gap size={12} />
            <Text style={styles.emptySubtext}>{error}</Text>
            <Gap size={16} />
            <Button title="Try again" onPress={retry} />
          </>
        ) : (
          <ActivityIndicator size="large" color={Colors.primary[500]} />
        )}
      </View>
    );
  }

  if (members.length === 0) {
    return (
      <View style={styles.center}>
        <Ionicons name="people-outline" size={40} color={Colors.text.secondary} />
        <Gap size={12} />
        <Text style={styles.emptyTitle}>No athletes yet</Text>
        <Text style={styles.emptySubtext}>Share the join code so athletes can join.</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.list}
      data={members}
      keyExtractor={(member) => member.userId}
      renderItem={({ item }) => (
        <MemberRow member={item} programId={programId} durationDays={durationDays} />
      )}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        loadingMore ? (
          <View style={styles.footerLoading}>
            <ActivityIndicator size="small" color={Colors.primary[500]} />
          </View>
        ) : (
          <Gap size={120} />
        )
      }
      showsVerticalScrollIndicator={false}
    />
  );
}

// The row matches the athlete row of the group screen.
const styles = StyleSheet.create({
  list: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  footerLoading: { paddingVertical: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.background.secondary,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.neutral[700],
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary[500] + "20",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: 44, height: 44 },
  avatarText: {
    fontFamily: FontFamilies.poppinsBold,
    fontSize: FontSizes.bodyMD,
    color: Colors.primary[500],
  },
  info: { flex: 1 },
  name: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.bodySM,
    color: Colors.text.primary,
  },
  detail: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodyXS,
    color: Colors.text.secondary,
    marginTop: 1,
  },
  missed: { color: Colors.error[500] },
  emptyTitle: {
    fontFamily: FontFamilies.poppinsSemiBold,
    fontSize: FontSizes.headingMD,
    color: Colors.text.primary,
    textAlign: "center",
  },
  emptySubtext: {
    fontFamily: FontFamilies.poppinsRegular,
    fontSize: FontSizes.bodySM,
    color: Colors.text.secondary,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
});
