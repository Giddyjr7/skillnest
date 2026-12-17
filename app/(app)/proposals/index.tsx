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
  listMyOrders,
  listMyProposals,
  SessionExpiredError,
} from "../../../src/services/api";
import type {
  BackendProposal,
  ProposalStatus,
} from "../../../src/services/apiTypes";
import { useUser } from "../../../src/context/UserContext";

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

function statusPillStyle(status: ProposalStatus) {
  switch (status) {
    case "ACCEPTED":
      return { bg: "#DCFCE7", text: "#166534", label: "Accepted" };
    case "PENDING":
      return { bg: "#FDE8EF", text: "#C10E48", label: "Pending" };
    case "REJECTED":
      return { bg: "#FEE2E2", text: "#DC2626", label: "Rejected" };
    case "WITHDRAWN":
      return { bg: "#F6F7FB", text: "#5B6472", label: "Withdrawn" };
  }
}

export default function MyProposalsScreen() {
  const router = useRouter();
  const { logout } = useUser();
  const [proposals, setProposals] = useState<BackendProposal[]>([]);
  const [orderByProposalId, setOrderByProposalId] = useState<
    Record<string, string>
  >({});
  const [statusFilter, setStatusFilter] = useState<ProposalStatus | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listMyProposals({
      page,
      pageSize: 10,
      ...(statusFilter ? { status: statusFilter } : {}),
    })
      .then(async (response) => {
        if (!active) return;
        setProposals(response.items);
        setTotalPages(response.pagination.totalPages);

        if (response.items.some((item) => item.status === "ACCEPTED")) {
          try {
            const firstOrders = await listMyOrders({ page: 1, pageSize: 100 });
            if (!active) return;
            const mapping: Record<string, string> = {};
            for (const order of firstOrders.items) {
              mapping[order.proposal.id] = order.id;
            }
            for (
              let nextPage = 2;
              nextPage <= firstOrders.pagination.totalPages &&
              response.items.some(
                (p) => p.status === "ACCEPTED" && !mapping[p.id],
              );
              nextPage += 1
            ) {
              const moreOrders = await listMyOrders({
                page: nextPage,
                pageSize: 100,
              });
              if (!active) return;
              for (const order of moreOrders.items) {
                mapping[order.proposal.id] = order.id;
              }
            }
            setOrderByProposalId(mapping);
          } catch (ordersErr) {
            if (ordersErr instanceof SessionExpiredError) {
              await logout();
              return;
            }
            // Keep proposal history accessible even if order lookup fails.
            setOrderByProposalId({});
          }
        } else {
          setOrderByProposalId({});
        }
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
  }, [logout, page, retryKey, statusFilter]);

  const openProposalDestination = (proposal: BackendProposal) => {
    if (proposal.status === "ACCEPTED") {
      const orderId = orderByProposalId[proposal.id];
      router.push(
        (orderId ? `/orders/${orderId}` : `/proposals/${proposal.id}`) as never,
      );
      return;
    }
    if (proposal.status === "PENDING" && proposal.job.status === "OPEN") {
      router.push(`/jobs/${proposal.jobId}` as never);
      return;
    }
    router.push(`/proposals/${proposal.id}` as never);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Proposals</Text>
      <Text style={styles.subtitle}>
        Track every proposal you submitted, view outcomes, and open active orders.
      </Text>

      <View style={styles.filters}>
        {(
          [
            { label: "All", value: null },
            { label: "Pending", value: "PENDING" },
            { label: "Accepted", value: "ACCEPTED" },
            { label: "Rejected", value: "REJECTED" },
            { label: "Withdrawn", value: "WITHDRAWN" },
          ] as const
        ).map((filter) => (
          <Pressable
            key={filter.label}
            accessibilityRole="button"
            accessibilityState={{ selected: statusFilter === filter.value }}
            onPress={() => {
              setPage(1);
              setStatusFilter(filter.value);
            }}
            style={[
              styles.filterPill,
              statusFilter === filter.value && styles.filterPillActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                statusFilter === filter.value && styles.filterTextActive,
              ]}
            >
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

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
          <Text style={styles.cardTitle}>
            {statusFilter
              ? `No ${statusFilter.toLowerCase()} proposals`
              : "No proposals yet"}
          </Text>
          <Text style={styles.muted}>
            {statusFilter
              ? "Try switching the filter above or browse open jobs."
              : "Browse open jobs and submit a proposal to see it here."}
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push("/jobs")}
          >
            <Text style={styles.primaryText}>Find work</Text>
          </Pressable>
        </View>
      ) : (
        proposals.map((proposal) => {
          const pill = statusPillStyle(proposal.status);
          const linkedOrderId = orderByProposalId[proposal.id];
          const actionLabel =
            proposal.status === "ACCEPTED"
              ? linkedOrderId
                ? "View Order →"
                : "View Accepted Proposal →"
              : proposal.status === "PENDING" && proposal.job.status === "OPEN"
                ? "View Job & Proposal →"
                : "View Proposal Details →";

          return (
            <Pressable
              key={proposal.id}
              accessibilityRole="button"
              style={styles.card}
              onPress={() => openProposalDestination(proposal)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.jobTitleWrap}>
                  <Text style={styles.cardTitle}>{proposal.job.title}</Text>
                  <Text style={styles.meta}>
                    {proposal.job.category} · Job{" "}
                    {proposal.job.status.toLowerCase().replaceAll("_", " ")}
                  </Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
                  <Text style={[styles.statusText, { color: pill.text }]}>
                    {pill.label}
                  </Text>
                </View>
              </View>
              <Text style={styles.coverLetter} numberOfLines={3}>
                {proposal.coverLetter}
              </Text>
              <View style={styles.cardFooter}>
                <View>
                  <Text style={styles.bid}>{money(proposal.bidAmount)}</Text>
                  <Text style={styles.meta}>
                    {proposal.estimatedDeliveryDays} day delivery
                  </Text>
                </View>
                <View style={styles.footerActions}>
                  {proposal.status === "PENDING" &&
                    proposal.job.status === "OPEN" && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={(e) => {
                          e.stopPropagation();
                          router.push(`/proposals/${proposal.id}` as never);
                        }}
                        style={styles.secondaryChip}
                      >
                        <Text style={styles.secondaryChipText}>
                          Proposal details
                        </Text>
                      </Pressable>
                    )}
                  <Text style={styles.actionLink}>{actionLabel}</Text>
                </View>
              </View>
            </Pressable>
          );
        })
      )}

      {!loading && !error && totalPages > 1 && (
        <View style={styles.pagination}>
          <Pressable
            disabled={page <= 1}
            onPress={() => setPage((value) => value - 1)}
          >
            <Text style={[styles.pageControl, page <= 1 && styles.disabled]}>
              Previous
            </Text>
          </Pressable>
          <Text style={styles.meta}>
            Page {page} of {totalPages}
          </Text>
          <Pressable
            disabled={page >= totalPages}
            onPress={() => setPage((value) => value + 1)}
          >
            <Text
              style={[
                styles.pageControl,
                page >= totalPages && styles.disabled,
              ]}
            >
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
  content: {
    padding: 24,
    paddingBottom: 64,
    maxWidth: 1080,
    width: "100%",
    alignSelf: "center",
  },
  title: {
    color: "#10172A",
    fontSize: 26,
    fontFamily: "Manrope_800ExtraBold",
  },
  subtitle: {
    color: "#5B6472",
    fontSize: 14,
    marginTop: 6,
    marginBottom: 18,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  filterPill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    borderRadius: 99,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  filterPillActive: {
    backgroundColor: "#EC1257",
    borderColor: "#EC1257",
  },
  filterText: {
    color: "#5B6472",
    fontFamily: "Inter_600SemiBold",
    fontSize: 12.5,
  },
  filterTextActive: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  jobTitleWrap: { flex: 1, minWidth: 0 },
  cardTitle: {
    color: "#10172A",
    fontSize: 16,
    fontFamily: "Manrope_700Bold",
  },
  statusPill: {
    borderRadius: 100,
    paddingHorizontal: 11,
    paddingVertical: 5,
    flexShrink: 0,
  },
  statusText: { fontSize: 11.5, fontFamily: "Inter_700Bold" },
  meta: { color: "#5B6472", fontSize: 12.5, marginTop: 6 },
  coverLetter: {
    color: "#5B6472",
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 14,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F6F7FB",
  },
  bid: {
    color: "#10172A",
    fontSize: 17,
    fontFamily: "Manrope_800ExtraBold",
  },
  footerActions: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  secondaryChip: {
    backgroundColor: "#F6F7FB",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  secondaryChipText: {
    color: "#10172A",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  actionLink: {
    color: "#EC1257",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  stateCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 28,
    alignItems: "center",
    gap: 12,
  },
  muted: { color: "#5B6472", fontSize: 13.5, textAlign: "center" },
  primaryButton: {
    backgroundColor: "#EC1257",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 9,
    marginTop: 6,
  },
  primaryText: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 24,
    marginTop: 8,
  },
  pageControl: { color: "#10172A", fontFamily: "Inter_600SemiBold" },
  disabled: { color: "#93A0B4" },
});
