import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useUser } from "../../src/context/UserContext";
import {
  ApiError,
  listFreelancers,
  SessionExpiredError,
} from "../../src/services/api";
import type { FreelancerDirectoryItem } from "../../src/services/apiTypes";

const CATEGORIES = [
  "Graphic Design",
  "Web Design",
  "Video Editing",
  "Software Development",
] as const;

export default function BrowseTalentScreen() {
  const router = useRouter();
  const { logout } = useUser();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxRateDollars, setMaxRateDollars] = useState<number | null>(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [freelancers, setFreelancers] = useState<FreelancerDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFreelancers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listFreelancers({
        search: submittedSearch || undefined,
        category: selectedCategories.length === 1 ? selectedCategories[0] : undefined,
        availableOnly,
        verifiedOnly,
        maxHourlyRateCents:
          maxRateDollars !== null ? maxRateDollars * 100 : undefined,
        page,
        limit: 20,
      });
      setFreelancers(response.data);
      setTotalPages(response.pagination.totalPages);
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Unable to load talent directory.",
      );
    } finally {
      setLoading(false);
    }
  }, [availableOnly, logout, maxRateDollars, page, selectedCategories, submittedSearch, verifiedOnly]);

  useEffect(() => {
    void loadFreelancers();
  }, [loadFreelancers]);

  const handleSearchSubmit = () => {
    setPage(1);
    setSubmittedSearch(search.trim());
  };

  const toggleCategory = (category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category],
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.browseHead}>
        <Text style={styles.title}>Browse Talent</Text>
        <Text style={styles.subtitle}>
          Every freelancer below has completed identity checks or is in review.
        </Text>
      </View>

      <View
        style={[
          styles.browseLayout,
          isWide ? styles.browseLayoutWide : styles.browseLayoutStacked,
        ]}
      >
        <View style={[styles.filterBox, isWide && styles.filterBoxWide]}>
          <Text style={styles.filterHeading}>Search</Text>
          <TextInput
            style={styles.filterSearch}
            placeholder="Search by skill or name"
            placeholderTextColor="#93A0B4"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
          />

          <Text style={styles.filterHeading}>Category</Text>
          <View style={styles.filterGroup}>
            {CATEGORIES.map((category) => {
              const checked = selectedCategories.includes(category);
              return (
                <Pressable
                  key={category}
                  style={styles.checkboxRow}
                  onPress={() => toggleCategory(category)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      checked && styles.checkboxChecked,
                    ]}
                  >
                    {checked && <Text style={styles.checkboxMark}>✓</Text>}
                  </View>
                  <Text style={styles.checkboxLabel}>{category}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.filterHeading}>Max Hourly Rate</Text>
          <View style={styles.rateRow}>
            {[
              { label: "Any", value: null },
              { label: "$50", value: 50 },
              { label: "$100", value: 100 },
              { label: "$150", value: 150 },
            ].map((opt) => {
              const active = maxRateDollars === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => {
                    setPage(1);
                    setMaxRateDollars(opt.value);
                  }}
                  style={[styles.ratePill, active && styles.ratePillActive]}
                >
                  <Text
                    style={[
                      styles.ratePillText,
                      active && styles.ratePillTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.filterHeading}>Preferences</Text>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Available now</Text>
            <Switch
              value={availableOnly}
              onValueChange={setAvailableOnly}
              trackColor={{ false: "#E7E9F1", true: "#EC1257" }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>KYC-verified only</Text>
            <Switch
              value={verifiedOnly}
              onValueChange={setVerifiedOnly}
              trackColor={{ false: "#E7E9F1", true: "#EC1257" }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.talentColumn}>
          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#EC1257" />
            </View>
          ) : error ? (
            <View style={styles.centerBox}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                onPress={() => void loadFreelancers()}
              >
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            </View>
          ) : freelancers.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No freelancers found</Text>
              <Text style={styles.emptySubtitle}>
                {submittedSearch
                  ? `No active freelancers matched "${submittedSearch}".`
                  : "Active freelancer accounts will appear here."}
              </Text>
            </View>
          ) : (
            <View style={styles.talentList}>
              {freelancers.map((freelancer) => {
                const initial = (freelancer.displayName || "F")
                  .trim()
                  .charAt(0)
                  .toUpperCase();
                const rateText =
                  freelancer.hourlyRateCents !== null
                    ? `$${Math.round(freelancer.hourlyRateCents / 100)}/hr`
                    : "Rate TBD";
                const availLabel =
                  freelancer.availabilityStatus === "AVAILABLE"
                    ? "Available"
                    : freelancer.availabilityStatus === "BUSY"
                      ? "Busy"
                      : "Away";
                const dotColor =
                  freelancer.availabilityStatus === "AVAILABLE"
                    ? "#17A34A"
                    : freelancer.availabilityStatus === "BUSY"
                      ? "#F5A623"
                      : "#94A3B8";
                return (
                  <Pressable
                    key={freelancer.id}
                    style={styles.talentRowCard}
                    onPress={() => router.push(`/talent/${freelancer.id}`)}
                  >
                    <View style={styles.avatarMd}>
                      <Text style={styles.avatarText}>{initial}</Text>
                    </View>

                    <View style={styles.trcBody}>
                      <View style={styles.talentNameRow}>
                        <Text style={styles.talentName}>
                          {freelancer.displayName}
                        </Text>
                        {freelancer.isVerified && (
                          <Text style={styles.verifiedTick}>✓</Text>
                        )}
                        <View style={styles.availBadge}>
                          <View
                            style={[
                              styles.dotAvailable,
                              { backgroundColor: dotColor },
                            ]}
                          />
                          <Text style={styles.availText}>{availLabel}</Text>
                        </View>
                      </View>
                      <Text style={styles.talentRole}>
                        {[freelancer.headline, freelancer.location]
                          .filter(Boolean)
                          .join(" · ") ||
                          `Freelancer · Joined ${new Date(
                            freelancer.joinedAt,
                          ).toLocaleDateString()}`}
                      </Text>
                      {freelancer.bio ? (
                        <Text style={styles.bioPreview} numberOfLines={2}>
                          {freelancer.bio}
                        </Text>
                      ) : null}
                      <View style={styles.talentTags}>
                        {freelancer.skills.length > 0 ? (
                          freelancer.skills.slice(0, 4).map((skill) => (
                            <View key={skill} style={styles.ttag}>
                              <Text style={styles.ttagText}>{skill}</Text>
                            </View>
                          ))
                        ) : (
                          <View style={styles.ttag}>
                            <Text style={styles.ttagText}>
                              {freelancer.ordersCount}{" "}
                              {freelancer.ordersCount === 1 ? "Order" : "Orders"}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>

                    <View style={styles.trcPrice}>
                      <Text style={styles.priceAmt}>{rateText}</Text>
                      <Text style={styles.ratingText}>
                        ★{" "}
                        {freelancer.averageRating !== null
                          ? `${freelancer.averageRating} (${freelancer.reviewsCount})`
                          : `${freelancer.reviewsCount} reviews`}
                      </Text>
                      <Pressable
                        style={styles.btnMini}
                        onPress={() => router.push(`/talent/${freelancer.id}`)}
                      >
                        <Text style={styles.btnMiniText}>View Profile</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {!loading && !error && totalPages > 1 && (
            <View style={styles.paginationRow}>
              <Pressable
                style={[
                  styles.pageButton,
                  page <= 1 && styles.pageButtonDisabled,
                ]}
                disabled={page <= 1}
                onPress={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                <Text style={styles.pageButtonText}>Previous</Text>
              </Pressable>
              <Text style={styles.pageInfo}>
                Page {page} of {totalPages}
              </Text>
              <Pressable
                style={[
                  styles.pageButton,
                  page >= totalPages && styles.pageButtonDisabled,
                ]}
                disabled={page >= totalPages}
                onPress={() =>
                  setPage((prev) => Math.min(totalPages, prev + 1))
                }
              >
                <Text style={styles.pageButtonText}>Next</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F6F7FB",
  },
  content: {
    maxWidth: 1180,
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingTop: 36,
    paddingBottom: 64,
  },
  browseHead: {
    marginBottom: 28,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#10172A",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14.5,
    color: "#5B6472",
  },
  browseLayout: {
    gap: 32,
  },
  browseLayoutWide: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  browseLayoutStacked: {
    flexDirection: "column",
  },
  filterBox: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
  },
  filterBoxWide: {
    width: 260,
    flexShrink: 0,
  },
  filterHeading: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: "#93A0B4",
    marginBottom: 12,
  },
  filterSearch: {
    width: "100%",
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: "#10172A",
    marginBottom: 22,
  },
  filterGroup: {
    marginBottom: 22,
    gap: 10,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  checkboxChecked: {
    backgroundColor: "#EC1257",
    borderColor: "#EC1257",
  },
  checkboxMark: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  checkboxLabel: {
    fontSize: 13.5,
    color: "#10172A",
  },
  rateRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 22,
  },
  ratePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E7E9F1",
    backgroundColor: "#FFFFFF",
  },
  ratePillActive: {
    backgroundColor: "#FDE8EF",
    borderColor: "#EC1257",
  },
  ratePillText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#5B6472",
  },
  ratePillTextActive: {
    color: "#C10E48",
    fontWeight: "700",
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  toggleLabel: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#10172A",
  },
  talentColumn: {
    flex: 1,
    gap: 16,
  },
  talentList: {
    gap: 16,
  },
  talentRowCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
    flexDirection: "row",
    gap: 16,
    alignItems: "flex-start",
  },
  avatarMd: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#0B1220",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  avatarText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 17,
  },
  trcBody: {
    flex: 1,
  },
  talentNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  talentName: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#10172A",
  },
  verifiedTick: {
    color: "#EC1257",
    fontSize: 12,
    fontWeight: "700",
  },
  availBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F6F7FB",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 100,
  },
  dotAvailable: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#17A34A",
  },
  availText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#10172A",
  },
  talentRole: {
    fontSize: 12.5,
    color: "#5B6472",
    marginTop: 4,
  },
  talentTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
  },
  ttag: {
    backgroundColor: "#FDE8EF",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 100,
  },
  ttagText: {
    color: "#C10E48",
    fontSize: 11,
    fontWeight: "700",
  },
  trcPrice: {
    alignItems: "flex-end",
    flexShrink: 0,
  },
  priceAmt: {
    fontSize: 18,
    fontWeight: "800",
    color: "#10172A",
  },
  bioPreview: {
    fontSize: 13,
    color: "#5B6472",
    marginTop: 6,
  },
  ratingText: {
    fontSize: 12,
    color: "#5B6472",
  },
  btnMini: {
    marginTop: 10,
    backgroundColor: "#0B1220",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnMiniText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700",
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: "center",
    gap: 12,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 15,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#0B1220",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 36,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#10172A",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#5B6472",
    textAlign: "center",
  },
  paginationRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    paddingTop: 8,
  },
  pageButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pageButtonDisabled: {
    opacity: 0.45,
  },
  pageButtonText: {
    color: "#10172A",
    fontWeight: "600",
    fontSize: 14,
  },
  pageInfo: {
    fontSize: 14,
    color: "#5B6472",
  },
});
