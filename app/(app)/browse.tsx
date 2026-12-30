import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useUser } from "../../src/context/UserContext";
import {
  ApiError,
  listFreelancers,
  SessionExpiredError,
} from "../../src/services/api";
import type { FreelancerDirectoryItem } from "../../src/services/apiTypes";

export default function BrowseTalentScreen() {
  const { logout } = useUser();
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [freelancers, setFreelancers] = useState<FreelancerDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFreelancers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listFreelancers({
        search: submittedSearch || undefined,
        page,
        limit: 20,
      });
      setFreelancers(response.data);
      setTotalPages(response.pagination.totalPages);
      setTotal(response.pagination.total);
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
  }, [logout, page, submittedSearch]);

  useEffect(() => {
    void loadFreelancers();
  }, [loadFreelancers]);

  const handleSearchSubmit = () => {
    setPage(1);
    setSubmittedSearch(search.trim());
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Browse Talent</Text>
        <Text style={styles.subtitle}>
          Discover active freelancers on NavoNext ({total} available).
        </Text>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search freelancers by name..."
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={handleSearchSubmit}
          returnKeyType="search"
        />
        <Pressable style={styles.searchButton} onPress={handleSearchSubmit}>
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      </View>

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
        <View style={styles.grid}>
          {freelancers.map((freelancer) => {
            const initial = (freelancer.displayName || "F")
              .trim()
              .charAt(0)
              .toUpperCase();
            return (
              <View key={freelancer.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initial}</Text>
                  </View>
                  <View style={styles.cardInfo}>
                    <Text style={styles.name} numberOfLines={1}>
                      {freelancer.displayName}
                    </Text>
                    <Text style={styles.meta}>
                      Joined{" "}
                      {new Date(freelancer.joinedAt).toLocaleDateString()}
                    </Text>
                  </View>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statPill}>
                    <Text style={styles.statText}>
                      {freelancer.ordersCount}{" "}
                      {freelancer.ordersCount === 1 ? "Order" : "Orders"}
                    </Text>
                  </View>
                  <View style={styles.statPill}>
                    <Text style={styles.statText}>
                      {freelancer.reviewsCount}{" "}
                      {freelancer.reviewsCount === 1 ? "Review" : "Reviews"}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {!loading && !error && totalPages > 1 && (
        <View style={styles.paginationRow}>
          <Pressable
            style={[styles.pageButton, page <= 1 && styles.pageButtonDisabled]}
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
            onPress={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          >
            <Text style={styles.pageButtonText}>Next</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    maxWidth: 1120,
    width: "100%",
    alignSelf: "center",
    padding: 24,
    gap: 20,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#0F172A",
  },
  subtitle: {
    fontSize: 15,
    color: "#64748B",
  },
  searchRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#0F172A",
  },
  searchButton: {
    backgroundColor: "#EC1257",
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  searchButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 14,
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
    backgroundColor: "#0F172A",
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
    borderColor: "#E2E8F0",
    borderRadius: 16,
    padding: 36,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#0F172A",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 16,
    padding: 18,
    minWidth: 260,
    flexGrow: 1,
    flexBasis: 280,
    gap: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
  cardInfo: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  meta: {
    fontSize: 13,
    color: "#64748B",
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  statPill: {
    backgroundColor: "#F1F5F9",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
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
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pageButtonDisabled: {
    opacity: 0.45,
  },
  pageButtonText: {
    color: "#0F172A",
    fontWeight: "600",
    fontSize: 14,
  },
  pageInfo: {
    fontSize: 14,
    color: "#475569",
  },
});
