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
  SessionExpiredError,
} from "../../../src/services/api";
import type { BackendOrder, OrderStatus } from "../../../src/services/apiTypes";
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

function orderStatus(status: BackendOrder["status"]): string {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

export default function MyOrdersScreen() {
  const router = useRouter();
  const { user, logout } = useUser();
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listMyOrders({ page, pageSize: 10, ...(status ? { status } : {}) })
      .then((response) => {
        if (!active) return;
        setOrders(response.items);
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
              : "Unable to load your orders.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [logout, page, retryKey, status]);

  const isClient = user.role === "CLIENT";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Orders</Text>
      <Text style={styles.subtitle}>
        Orders shared between you and the other marketplace participant.
      </Text>

      <View style={styles.filters}>
        {(
          [
            { label: "All", value: null },
            { label: "Awaiting Funding", value: "AWAITING_FUNDING" },
            { label: "In Progress", value: "IN_PROGRESS" },
            { label: "Completed", value: "COMPLETED" },
          ] as const
        ).map((filter) => (
          <Pressable
            key={filter.label}
            accessibilityRole="button"
            accessibilityState={{ selected: status === filter.value }}
            onPress={() => {
              setPage(1);
              setStatus(filter.value);
            }}
            style={[
              styles.filterPill,
              status === filter.value && styles.filterPillActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                status === filter.value && styles.filterTextActive,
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
          <Text style={styles.muted}>Loading orders…</Text>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>Orders could not be loaded</Text>
          <Text style={styles.muted}>{error}</Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => setRetryKey((current) => current + 1)}
          >
            <Text style={styles.primaryText}>Retry</Text>
          </Pressable>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>No orders yet</Text>
          <Text style={styles.muted}>
            {isClient
              ? "Orders created from accepted proposals will appear here."
              : "Orders assigned to you will appear here."}
          </Text>
        </View>
      ) : (
        orders.map((order) => {
          const counterpart = isClient
            ? order.freelancer.freelancerProfile?.displayName
            : order.client.clientProfile?.displayName;
          const progress = order.progress;
          return (
            <Pressable
              key={order.id}
              style={styles.card}
              onPress={() => router.push(`/orders/${order.id}` as any)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.jobTitleWrap}>
                  <Text style={styles.meta}>
                    {order.job.category} · {new Date(order.createdAt).toLocaleDateString()}
                  </Text>
                  <Text style={styles.cardTitle}>{order.job.title}</Text>
                  <Text style={styles.meta}>
                    {isClient ? "Freelancer" : "Client"}: {counterpart || "SkillNest member"}
                  </Text>
                </View>
                <View style={styles.amountStatus}>
                  <Text style={styles.status}>{orderStatus(order.status)}</Text>
                  <Text style={styles.amount}>{money(order.proposal.bidAmount)}</Text>
                </View>
              </View>
              <View style={styles.progressRow}>
                <Text style={styles.meta}>
                  {progress?.approvedMilestones ?? 0} of {progress?.totalMilestones ?? 0} milestones approved
                </Text>
                <Text style={styles.meta}>{progress?.percentage ?? 0}%</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${progress?.percentage ?? 0}%` }]} />
              </View>
            </Pressable>
          );
        })
      )}

      {!loading && !error && totalPages > 1 && (
        <View style={styles.pagination}>
          <Pressable disabled={page <= 1} onPress={() => setPage((value) => value - 1)}>
            <Text style={[styles.pageControl, page <= 1 && styles.disabled]}>Previous</Text>
          </Pressable>
          <Text style={styles.meta}>Page {page} of {totalPages}</Text>
          <Pressable disabled={page >= totalPages} onPress={() => setPage((value) => value + 1)}>
            <Text style={[styles.pageControl, page >= totalPages && styles.disabled]}>Next</Text>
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
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 },
  filterPill: { backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#E7E9F1", borderRadius: 99, paddingHorizontal: 16, paddingVertical: 9 },
  filterPillActive: { backgroundColor: "#EC1257", borderColor: "#EC1257" },
  filterText: { color: "#5B6472", fontFamily: "Inter_600SemiBold", fontSize: 12.5 },
  filterTextActive: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  card: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 20, marginBottom: 14 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 14, flexWrap: "wrap" },
  jobTitleWrap: { flex: 1, minWidth: 220 },
  amountStatus: { alignItems: "flex-end", gap: 8 },
  cardTitle: { color: "#10172A", fontSize: 16, fontFamily: "Manrope_700Bold", marginTop: 5 },
  meta: { color: "#5B6472", fontSize: 12.5, marginTop: 5 },
  status: { color: "#EC1257", fontSize: 12, fontFamily: "Inter_700Bold" },
  amount: { color: "#10172A", fontSize: 17, fontFamily: "Manrope_800ExtraBold" },
  progressRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, marginBottom: 7 },
  track: { height: 6, borderRadius: 4, backgroundColor: "#F6F7FB", overflow: "hidden" },
  fill: { height: "100%", backgroundColor: "#EC1257" },
  stateCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 28, alignItems: "center", gap: 12 },
  muted: { color: "#5B6472", fontSize: 13.5, textAlign: "center" },
  primaryButton: { backgroundColor: "#EC1257", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 9, marginTop: 6 },
  primaryText: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  pagination: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 24, marginTop: 8 },
  pageControl: { color: "#10172A", fontFamily: "Inter_600SemiBold" },
  disabled: { color: "#93A0B4" },
});
