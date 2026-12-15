import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { AppIcon } from "../../src/components/AppIcon";
import { CategoryChip } from "../../src/components/discovery/CategoryChip";
import { LatestJobsPreview } from "../../src/components/jobs/LatestJobsPreview";
import { OFFICIAL_CATEGORIES } from "../../src/constants/categories";
import {
  getPublicReputation,
  listMyJobs,
  SessionExpiredError,
} from "../../src/services/api";
import type { BackendJob } from "../../src/services/apiTypes";
import { useUser } from "../../src/context/UserContext";

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useUser();
  const isClient = user.role === "CLIENT";
  const displayName = user.name?.trim().split(/\s+/)[0] || "there";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.page}>
        <Text style={styles.greeting}>Welcome back, {displayName}</Text>
        <Text style={styles.heading}>
          {isClient ? "Bring your next idea to life" : "Find work that fits you"}
        </Text>
        <Text style={styles.subtitle}>
          {isClient
            ? "Post a brief, connect with skilled freelancers, and keep every project moving."
            : "Explore real opportunities, manage your proposals, and grow your reputation."}
        </Text>

        <View style={styles.actionGrid}>
          <ActionCard
            dark
            icon={isClient ? "add-circle-outline" : "briefcase-outline"}
            title={isClient ? "Post a Job" : "Find Work"}
            description={
              isClient
                ? "Share your project with the SkillNest community."
                : "Browse open jobs posted by SkillNest clients."
            }
            onPress={() => router.push(isClient ? "/jobs/create" : "/jobs")}
          />
          <ActionCard
            icon={isClient ? "clipboard-outline" : "document-text-outline"}
            title={isClient ? "Manage My Jobs" : "My Proposals"}
            description={
              isClient
                ? "Review job posts and the proposals they receive."
                : "Keep track of proposals you have submitted."
            }
            onPress={() => router.push(isClient ? "/jobs" : "/proposals")}
          />
        </View>

        <SectionHeader title="Explore Skills" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {OFFICIAL_CATEGORIES.map((category) => (
            <CategoryChip key={category.label} category={category} />
          ))}
        </ScrollView>

        {isClient ? (
          <View style={styles.section}>
            <SectionHeader title="Featured Talent" />
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <AppIcon name="people-outline" size={20} color="#EC1257" />
              </View>
              <Text style={styles.emptyTitle}>Talent discovery is coming soon</Text>
              <Text style={styles.emptyText}>
                We’ll show verified freelancer profiles here when talent browsing is connected.
              </Text>
            </View>
          </View>
        ) : (
          <FreelancerReputation />
        )}

        {isClient ? <RecentClientJobs /> : <LatestJobsPreview />}
      </View>
    </ScrollView>
  );
}

function ActionCard({
  dark = false,
  icon,
  title,
  description,
  onPress,
}: {
  dark?: boolean;
  icon: "add-circle-outline" | "briefcase-outline" | "clipboard-outline" | "document-text-outline";
  title: string;
  description: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.actionCard, dark ? styles.actionDark : styles.actionPink]}
    >
      <View style={styles.actionTop}>
        <AppIcon name={icon} size={25} color={dark ? "#FFFFFF" : "#EC1257"} />
        <Text style={[styles.actionArrow, dark && styles.actionArrowDark]}>↗</Text>
      </View>
      <Text style={[styles.actionTitle, dark && styles.actionTitleDark]}>{title}</Text>
      <Text style={[styles.actionDescription, dark && styles.actionDescriptionDark]}>
        {description}
      </Text>
    </Pressable>
  );
}

function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

function RecentClientJobs() {
  const router = useRouter();
  const { logout } = useUser();
  const [jobs, setJobs] = useState<BackendJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listMyJobs({ page: 1, pageSize: 3 })
      .then((response) => {
        if (active) setJobs(response.items);
      })
      .catch(async (requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof SessionExpiredError) {
          await logout();
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load your recent jobs.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [logout, retryKey]);

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>My Latest Jobs</Text>
        <Pressable onPress={() => router.push("/jobs")}>
          <Text style={styles.sectionAction}>View all →</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color="#EC1257" />
          <Text style={styles.muted}>Loading your job posts…</Text>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.muted}>{error}</Text>
          <Pressable onPress={() => setRetryKey((current) => current + 1)}>
            <Text style={styles.sectionAction}>Retry</Text>
          </Pressable>
        </View>
      ) : jobs.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.emptyTitle}>No jobs posted yet</Text>
          <Text style={styles.muted}>
            Create a job post to start receiving proposals from freelancers.
          </Text>
          <Pressable
            style={styles.smallButton}
            onPress={() => router.push("/jobs/create")}
          >
            <Text style={styles.smallButtonText}>Post a Job</Text>
          </Pressable>
        </View>
      ) : (
        jobs.map((job) => (
          <Pressable
            key={job.id}
            style={styles.clientJobCard}
            onPress={() => router.push(`/jobs/${job.id}` as never)}
          >
            <View style={styles.clientJobInfo}>
              <Text style={styles.jobMeta}>
                {job.category} · {new Date(job.createdAt).toLocaleDateString()}
              </Text>
              <Text style={styles.jobTitle} numberOfLines={1}>{job.title}</Text>
              <Text style={styles.jobDescription} numberOfLines={2}>
                {job.description}
              </Text>
            </View>
            <View style={styles.jobAside}>
              <Text style={styles.jobStatus}>
                {job.status.replaceAll("_", " ")}
              </Text>
              <Text style={styles.jobBudget}>
                {new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 0,
                }).format(Number(job.budget))}
              </Text>
            </View>
          </Pressable>
        ))
      )}
    </View>
  );
}

function FreelancerReputation() {
  const { user, logout } = useUser();
  const [summary, setSummary] = useState<{
    averageRating: number | null;
    totalReviews: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  useEffect(() => {
    let active = true;
    void getPublicReputation(user.id)
      .then((result) => {
        if (active) {
          setSummary({
            averageRating: result.averageRating,
            totalReviews: result.totalReviews,
          });
        }
      })
      .catch(async (requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof SessionExpiredError) {
          await logout();
          return;
        }
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not load your reputation.",
        );
      });
    return () => {
      active = false;
    };
  }, [logout, user.id]);

  return (
    <View style={styles.section}>
      <SectionHeader title="Reputation & Reviews" />
      {error ? (
        <View style={styles.stateCard}>
          <Text style={styles.muted}>{error}</Text>
        </View>
      ) : (
        <View style={[styles.reputationCard, width < 600 && styles.reputationCardMobile]}>
          <View style={styles.reputationScore}>
            <Text style={styles.reputationValue}>
              {summary?.averageRating == null
                ? "—"
                : summary.averageRating.toFixed(1)}
            </Text>
            <Text style={styles.reputationStars}>★★★★★</Text>
            <Text style={styles.reputationLabel}>Average rating</Text>
          </View>
          <View style={styles.reputationDivider} />
          <View style={styles.reputationInfo}>
            <Text style={styles.reputationReviews}>
              {summary?.totalReviews ?? "—"}
            </Text>
            <Text style={styles.reputationLabel}>Client reviews</Text>
            <Text style={styles.muted}>
              {summary?.totalReviews
                ? "Your completed project feedback is reflected in your reputation."
                : "Reviews from completed projects will appear here."}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: { paddingBottom: 64 },
  page: { width: "100%", maxWidth: 1180, alignSelf: "center", paddingHorizontal: 24, paddingTop: 36 },
  greeting: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 13.5, marginBottom: 4 },
  heading: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 27, letterSpacing: -0.3 },
  subtitle: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 21, marginTop: 7, maxWidth: 620 },
  actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 20, marginTop: 24, marginBottom: 42 },
  actionCard: { flex: 1, minWidth: 270, minHeight: 178, borderRadius: 18, padding: 28, justifyContent: "space-between" },
  actionDark: { backgroundColor: "#0B1220" },
  actionPink: { backgroundColor: "#FDE8EF" },
  actionTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  actionArrow: { color: "#EC1257", fontFamily: "Manrope_800ExtraBold", fontSize: 20 },
  actionArrowDark: { color: "#FFFFFF" },
  actionTitle: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 22, marginTop: 17, marginBottom: 4 },
  actionTitleDark: { color: "#FFFFFF" },
  actionDescription: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 13.5, lineHeight: 20, maxWidth: 340 },
  actionDescriptionDark: { color: "#D1D5DB" },
  section: { marginTop: 40 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 18 },
  sectionTitle: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 21 },
  sectionAction: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 12.5 },
  categoryRow: { gap: 12, paddingBottom: 4 },
  emptyState: { backgroundColor: "#FFFFFF", borderWidth: 1, borderStyle: "dashed", borderColor: "#D5D9E4", borderRadius: 14, alignItems: "center", padding: 28 },
  emptyIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#FDE8EF", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { color: "#10172A", fontFamily: "Manrope_700Bold", fontSize: 15, textAlign: "center" },
  emptyText: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 20, maxWidth: 460, textAlign: "center", marginTop: 6 },
  stateCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, alignItems: "center", gap: 10 },
  muted: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 19, textAlign: "center" },
  smallButton: { backgroundColor: "#EC1257", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, marginTop: 5 },
  smallButtonText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 12.5 },
  clientJobCard: { flexDirection: "row", justifyContent: "space-between", gap: 14, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 20, marginBottom: 12 },
  clientJobInfo: { flex: 1, minWidth: 0 },
  jobMeta: { color: "#93A0B4", fontFamily: "Inter_500Medium", fontSize: 11.5, marginBottom: 6 },
  jobTitle: { color: "#10172A", fontFamily: "Manrope_700Bold", fontSize: 15 },
  jobDescription: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 12.5, lineHeight: 18, marginTop: 6 },
  jobAside: { alignItems: "flex-end", gap: 7 },
  jobStatus: { color: "#C10E48", backgroundColor: "#FDE8EF", borderRadius: 99, paddingHorizontal: 9, paddingVertical: 4, fontFamily: "Inter_700Bold", fontSize: 10, overflow: "hidden" },
  jobBudget: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 15 },
  reputationCard: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, gap: 24 },
  reputationCardMobile: { flexDirection: "column", alignItems: "stretch", gap: 16 },
  reputationScore: { alignItems: "center", minWidth: 110 },
  reputationValue: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 30 },
  reputationStars: { color: "#EC1257", fontSize: 14, letterSpacing: 2, marginTop: 2 },
  reputationLabel: { color: "#93A0B4", fontFamily: "Inter_600SemiBold", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.4, marginTop: 4 },
  reputationDivider: { width: 1, height: 58, backgroundColor: "#E7E9F1" },
  reputationInfo: { flex: 1, alignItems: "flex-start" },
  reputationReviews: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 22 },
});
