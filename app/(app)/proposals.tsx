import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  ApiError,
  listMyProposals,
  SessionExpiredError,
} from "../../src/services/api";
import type { BackendProposal } from "../../src/services/apiTypes";
import { useUser } from "../../src/context/UserContext";

function money(value: string): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      }).format(amount)
    : `$${value}`;
}

export default function MyProposalsScreen() {
  const router = useRouter();
  const { logout } = useUser();
  const [proposals, setProposals] = useState<BackendProposal[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listMyProposals({ page, pageSize: 10 })
      .then((response) => {
        if (!active) return;
        setProposals(response.items);
        setTotalPages(response.pagination.totalPages);
      })
      .catch(async (requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof SessionExpiredError) {
          await logout();
          return;
        }
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : requestError instanceof Error
              ? requestError.message
              : "Unable to load your proposals.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [logout, page, retryKey]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Proposals</Text>
      <Text style={styles.subtitle}>
        Proposals and statuses returned for your freelancer account.
      </Text>

      {loading ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color="#EC1257" />
          <Text style={styles.muted}>Loading proposals…</Text>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>Proposals could not be loaded</Text>
          <Text style={styles.muted}>{error}</Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => setRetryKey((current) => current + 1)}
          >
            <Text style={styles.primaryText}>Retry</Text>
          </Pressable>
        </View>
      ) : proposals.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>No proposals yet</Text>
          <Text style={styles.muted}>
            Browse open jobs and submit a proposal to see it here.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push("/jobs")}
          >
            <Text style={styles.primaryText}>Find work</Text>
          </Pressable>
        </View>
      ) : (
        proposals.map((proposal) => (
          <Pressable
            key={proposal.id}
            style={styles.card}
            onPress={() => router.push(`/jobs/${proposal.jobId}` as any)}
          >
            <View style={styles.cardHeader}>
              <View style={styles.jobTitleWrap}>
                <Text style={styles.cardTitle}>{proposal.job.title}</Text>
                <Text style={styles.meta}>
                  {proposal.job.category} · Job {proposal.job.status.toLowerCase().replace("_", " ")}
                </Text>
              </View>
              <Text style={styles.status}>{proposal.status}</Text>
            </View>
            <Text style={styles.coverLetter} numberOfLines={3}>
              {proposal.coverLetter}
            </Text>
            <View style={styles.cardFooter}>
              <Text style={styles.bid}>{money(proposal.bidAmount)}</Text>
              <Text style={styles.meta}>
                {proposal.estimatedDeliveryDays} day delivery
              </Text>
            </View>
          </Pressable>
        ))
      )}

      {!loading && !error && totalPages > 1 && (
        <View style={styles.pagination}>
          <Pressable disabled={page <= 1} onPress={() => setPage((value) => value - 1)}>
            <Text style={[styles.pageControl, page <= 1 && styles.disabled]}>
              Previous
            </Text>
          </Pressable>
          <Text style={styles.meta}>Page {page} of {totalPages}</Text>
          <Pressable disabled={page >= totalPages} onPress={() => setPage((value) => value + 1)}>
            <Text style={[styles.pageControl, page >= totalPages && styles.disabled]}>
              Next
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: { padding: 24, paddingBottom: 64, maxWidth: 1080, width: "100%", alignSelf: "center" },
  title: { color: "#10172A", fontSize: 26, fontFamily: "Manrope_800ExtraBold" },
  subtitle: { color: "#5B6472", fontSize: 14, marginTop: 6, marginBottom: 22 },
  card: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 20, marginBottom: 14 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  jobTitleWrap: { flex: 1 },
  cardTitle: { color: "#10172A", fontSize: 16, fontFamily: "Manrope_700Bold" },
  status: { color: "#EC1257", fontSize: 12, fontFamily: "Inter_700Bold" },
  meta: { color: "#5B6472", fontSize: 12.5, marginTop: 6 },
  coverLetter: { color: "#5B6472", fontSize: 13.5, lineHeight: 20, marginTop: 14 },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 12 },
  bid: { color: "#10172A", fontSize: 17, fontFamily: "Manrope_800ExtraBold" },
  stateCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 28, alignItems: "center", gap: 12 },
  muted: { color: "#5B6472", fontSize: 13.5, textAlign: "center" },
  primaryButton: { backgroundColor: "#EC1257", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 9, marginTop: 6 },
  primaryText: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  pagination: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 24, marginTop: 8 },
  pageControl: { color: "#10172A", fontFamily: "Inter_600SemiBold" },
  disabled: { color: "#93A0B4" },
});
