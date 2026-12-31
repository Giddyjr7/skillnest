import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useUser } from "../../../src/context/UserContext";
import {
  ApiError,
  getFreelancerProfile,
  SessionExpiredError,
} from "../../../src/services/api";
import type { FreelancerPublicProfile } from "../../../src/services/apiTypes";

export default function TalentProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { logout } = useUser();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [profile, setProfile] = useState<FreelancerPublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const data = await getFreelancerProfile(id);
      setProfile(data);
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      if (requestError instanceof ApiError && requestError.status === 404) {
        setNotFound(true);
      } else {
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : "Unable to load freelancer profile.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [id, logout]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color="#EC1257" />
      </View>
    );
  }

  if (notFound || !profile) {
    return (
      <View style={styles.centerScreen}>
        <Text style={styles.emptyTitle}>Freelancer profile not found</Text>
        <Text style={styles.emptySub}>
          This account may be unavailable or no longer active.
        </Text>
        <Pressable
          style={styles.btnPink}
          onPress={() => router.push("/browse")}
        >
          <Text style={styles.btnPinkText}>Back to Browse Talent</Text>
        </Pressable>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerScreen}>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.btnPink} onPress={() => void loadProfile()}>
          <Text style={styles.btnPinkText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const initial = (profile.displayName || "F").trim().charAt(0).toUpperCase();
  const rateText =
    profile.hourlyRateCents !== null
      ? `$${Math.round(profile.hourlyRateCents / 100)}/hr`
      : "Rate TBD";
  const availLabel =
    profile.availabilityStatus === "AVAILABLE"
      ? "Available"
      : profile.availabilityStatus === "BUSY"
        ? "Busy"
        : "Away";
  const dotColor =
    profile.availabilityStatus === "AVAILABLE"
      ? "#17A34A"
      : profile.availabilityStatus === "BUSY"
        ? "#F5A623"
        : "#94A3B8";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable
        style={styles.backLink}
        onPress={() => router.push("/browse")}
      >
        <Text style={styles.backLinkText}>← Back to Browse Talent</Text>
      </Pressable>

      <View
        style={[
          styles.banner,
          Platform.OS === "web" &&
            ({
              backgroundImage: "linear-gradient(120deg, #0B1220, #EC1257)",
            } as object),
        ]}
      />

      <View style={[styles.profileHead, !isWide && styles.profileHeadStacked]}>
        <View style={styles.avatarLg}>
          <Text style={styles.avatarLgText}>{initial}</Text>
        </View>
        <View style={styles.profileInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{profile.displayName}</Text>
            {profile.isVerified && <Text style={styles.verifiedTick}>✓</Text>}
          </View>
          <Text style={styles.sub}>
            {[profile.headline, profile.location].filter(Boolean).join(" · ") ||
              "NavoNext Freelancer"}
          </Text>
        </View>
        <View style={styles.profileActions}>
          <Pressable
            style={styles.btnOutline}
            onPress={() =>
              setActionNotice(
                "Direct messaging is not yet connected. Post a job or invite via Jobs.",
              )
            }
          >
            <Text style={styles.btnOutlineText}>Message</Text>
          </Pressable>
          <Pressable
            style={styles.btnPink}
            onPress={() => router.push("/jobs/create")}
          >
            <Text style={styles.btnPinkText}>Hire {profile.displayName.split(" ")[0]}</Text>
          </Pressable>
        </View>
      </View>

      {actionNotice ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{actionNotice}</Text>
        </View>
      ) : null}

      <View style={[styles.statBar, !isWide && styles.statBarStacked]}>
        <View style={styles.statCell}>
          <Text style={styles.statVal}>
            {profile.averageRating !== null ? `★ ${profile.averageRating}` : "—"}
          </Text>
          <Text style={styles.statLbl}>Rating</Text>
        </View>
        <View style={[styles.statCell, isWide && styles.statCellDivider]}>
          <Text style={styles.statVal}>
            {profile.ordersCount > 0 ? `${profile.ordersCount} orders` : "—"}
          </Text>
          <Text style={styles.statLbl}>Completion</Text>
        </View>
        <View style={[styles.statCell, isWide && styles.statCellDivider]}>
          <Text style={styles.statVal}>{rateText}</Text>
          <Text style={styles.statLbl}>Rate</Text>
        </View>
        <View style={[styles.statCell, isWide && styles.statCellDivider]}>
          <View style={styles.availInline}>
            <View style={[styles.dot, { backgroundColor: dotColor }]} />
            <Text style={styles.statVal}>{availLabel}</Text>
          </View>
          <Text style={styles.statLbl}>Status</Text>
        </View>
        <View style={[styles.statCell, isWide && styles.statCellDivider]}>
          <Text style={styles.statVal}>
            {profile.isVerified ? "✓ Verified" : "Unverified"}
          </Text>
          <Text style={styles.statLbl}>Identity</Text>
        </View>
      </View>

      <View style={[styles.layout, isWide && styles.layoutWide]}>
        <View style={styles.mainCol}>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.bioText}>
              {profile.bio || "No biography added yet."}
            </Text>
            {profile.skills.length > 0 && (
              <View style={styles.tagsRow}>
                {profile.skills.map((skill) => (
                  <View key={skill} style={styles.ttag}>
                    <Text style={styles.ttagText}>{skill}</Text>
                  </View>
                ))}
              </View>
            )}
            {profile.externalLinks.length > 0 && (
              <View style={styles.linkRow}>
                {profile.externalLinks.map((link) => (
                  <Pressable
                    key={link.id}
                    style={styles.linkPill}
                    onPress={() => void Linking.openURL(link.url)}
                  >
                    <Text style={styles.linkPillText}>{link.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <View style={[styles.sectionCard, { marginTop: 20 }]}>
            <View style={styles.portfolioHeader}>
              <Text style={styles.sectionTitle}>Portfolio</Text>
            </View>
            {profile.portfolioItems.length === 0 ? (
              <Text style={styles.emptyReview}>
                No portfolio projects published yet.
              </Text>
            ) : (
              <View style={styles.portfolioGrid}>
                {profile.portfolioItems.map((item) => (
                  <Pressable
                    key={item.id}
                    style={styles.portfolioItem}
                    onPress={() => {
                      if (item.projectUrl) void Linking.openURL(item.projectUrl);
                    }}
                  >
                    {item.mediaUrl && item.mediaType === "IMAGE" ? (
                      <Image
                        source={{ uri: item.mediaUrl }}
                        style={styles.portfolioImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={styles.portfolioIcon}>
                        {item.mediaType === "VIDEO" ? "🎬" : "🖼️"}
                      </Text>
                    )}
                    <View style={styles.portfolioCaption}>
                      <Text style={styles.portfolioTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>

        <View style={[styles.sideCol, isWide && styles.sideColWide]}>
          <View style={[styles.sectionCard, { marginBottom: 20 }]}>
            <View style={styles.portfolioHeader}>
              <Text style={styles.sideTitle}>Services</Text>
              <Text style={styles.previewTag}>Preview</Text>
            </View>
            <Text style={styles.serviceTitle}>
              {profile.headline || "Custom freelance package"}
            </Text>
            <Text style={styles.serviceMeta}>
              {profile.averageRating !== null
                ? `★ ${profile.averageRating} (${profile.reviewsCount})`
                : "New service"}{" "}
              · 3-day delivery
            </Text>
            <Text style={styles.servicePrice}>
              {profile.hourlyRateCents !== null
                ? `Starting at $${Math.round((profile.hourlyRateCents / 100) * 5)}`
                : "Custom quote"}
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sideTitle}>
              Reviews ({profile.reviewsCount})
            </Text>
            {profile.reviews.length === 0 ? (
              <Text style={styles.emptyReview}>No reviews yet.</Text>
            ) : (
              profile.reviews.map((review) => (
                <View key={review.id} style={styles.reviewItem}>
                  <Text style={styles.reviewWho}>{review.reviewerName}</Text>
                  <Text style={styles.reviewStars}>
                    {"★".repeat(review.rating)}
                  </Text>
                  {review.comment ? (
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: {
    maxWidth: 1180,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 64,
  },
  centerScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
    backgroundColor: "#F6F7FB",
  },
  backLink: { marginBottom: 16 },
  backLinkText: { color: "#EC1257", fontWeight: "700", fontSize: 14 },
  banner: {
    height: 150,
    borderRadius: 18,
    backgroundColor: "#0B1220",
    marginBottom: -46,
  },
  profileHead: {
    flexDirection: "row",
    gap: 20,
    alignItems: "flex-end",
    paddingHorizontal: 8,
    marginBottom: 24,
  },
  profileHeadStacked: {
    flexDirection: "column",
    alignItems: "flex-start",
  },
  avatarLg: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: "#0B1220",
    borderWidth: 4,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLgText: { color: "#FFFFFF", fontSize: 30, fontWeight: "800" },
  profileInfo: { flex: 1, paddingBottom: 6 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: 24, fontWeight: "800", color: "#10172A" },
  verifiedTick: { color: "#EC1257", fontSize: 16, fontWeight: "700" },
  sub: { fontSize: 14, color: "#5B6472", marginTop: 4 },
  profileActions: { flexDirection: "row", gap: 10, paddingBottom: 6 },
  btnOutline: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
  },
  btnOutlineText: { fontWeight: "700", fontSize: 14, color: "#10172A" },
  btnPink: {
    backgroundColor: "#EC1257",
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 10,
  },
  btnPinkText: { color: "#FFFFFF", fontWeight: "700", fontSize: 14 },
  noticeBox: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  noticeText: { color: "#991B1B", fontSize: 13 },
  statBar: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    paddingVertical: 20,
    marginBottom: 32,
  },
  statBarStacked: { flexWrap: "wrap", gap: 16, paddingHorizontal: 16 },
  statCell: { flex: 1, alignItems: "center", minWidth: 100 },
  statCellDivider: { borderLeftWidth: 1, borderLeftColor: "#E7E9F1" },
  statVal: { fontWeight: "800", fontSize: 18, color: "#10172A" },
  statLbl: {
    fontSize: 11.5,
    color: "#93A0B4",
    textTransform: "uppercase",
    marginTop: 3,
  },
  availInline: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  layout: { gap: 24 },
  layoutWide: { flexDirection: "row", alignItems: "flex-start" },
  mainCol: { flex: 1 },
  sideCol: { width: "100%" },
  sideColWide: { width: 320 },
  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#10172A",
    marginBottom: 12,
  },
  bioText: { fontSize: 14.5, color: "#5B6472", lineHeight: 22 },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  ttag: {
    backgroundColor: "#FDE8EF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
  },
  ttagText: { color: "#C10E48", fontSize: 12, fontWeight: "700" },
  linkRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 18,
  },
  linkPill: {
    backgroundColor: "#F6F7FB",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
  },
  linkPillText: { fontSize: 13, fontWeight: "600", color: "#10172A" },
  portfolioHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  previewTag: {
    fontSize: 11,
    fontWeight: "600",
    color: "#93A0B4",
    textTransform: "uppercase",
  },
  portfolioGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  portfolioItem: {
    width: "31%",
    minWidth: 96,
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: "#F6F7FB",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  portfolioImage: { width: "100%", height: "100%" },
  portfolioCaption: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(11, 18, 32, 0.72)",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  portfolioTitle: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  portfolioIcon: { fontSize: 22, color: "#93A0B4" },
  durBadge: {
    position: "absolute",
    bottom: 8,
    right: 8,
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durText: { color: "#FFFFFF", fontSize: 10, fontWeight: "600" },
  serviceTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#10172A",
    marginBottom: 4,
  },
  serviceMeta: { fontSize: 12.5, color: "#5B6472", marginBottom: 10 },
  servicePrice: { fontSize: 15, fontWeight: "800", color: "#10172A" },
  sideTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#10172A",
    marginBottom: 14,
  },
  emptyReview: { fontSize: 13.5, color: "#5B6472" },
  reviewItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#E7E9F1",
    paddingBottom: 12,
    marginBottom: 12,
  },
  reviewWho: { fontSize: 13, fontWeight: "700", color: "#10172A" },
  reviewStars: { color: "#F5A623", fontSize: 12, marginVertical: 4 },
  reviewComment: { fontSize: 12.5, color: "#5B6472" },
  emptyTitle: { fontSize: 20, fontWeight: "700", color: "#10172A" },
  emptySub: { fontSize: 14, color: "#5B6472", textAlign: "center" },
  errorText: { fontSize: 15, color: "#DC2626", textAlign: "center" },
});
