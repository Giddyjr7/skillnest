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
  getPayment,
  listMyFinancialTransactions,
  listMyOrders,
  listMyPayments,
  SessionExpiredError,
} from "../../../src/services/api";
import type {
  BackendOrder,
  FinancialTransactionItem,
  OrderStatus,
  SimulatedPaymentSummary,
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

function orderStatus(status: BackendOrder["status"]): string {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

export default function MyOrdersScreen() {
  const router = useRouter();
  const { user, logout } = useUser();
  const isClient = user.role === "CLIENT";
  const [activeTab, setActiveTab] = useState<
    "orders" | "transactions" | "payments"
  >("orders");
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransactionItem[]>(
    [],
  );
  const [payments, setPayments] = useState<SimulatedPaymentSummary[]>([]);
  const [selectedPayment, setSelectedPayment] =
    useState<SimulatedPaymentSummary | null>(null);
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

    const load = async () => {
      if (activeTab === "orders") {
        const response = await listMyOrders({
          page,
          pageSize: 10,
          ...(status ? { status } : {}),
        });
        if (!active) return;
        setOrders(response.items);
        setTotalPages(response.pagination.totalPages);
      } else if (activeTab === "transactions") {
        const response = await listMyFinancialTransactions({
          page,
          pageSize: 10,
        });
        if (!active) return;
        setTransactions(response.items);
        setTotalPages(response.pagination.totalPages);
      } else if (isClient) {
        const response = await listMyPayments({ page, pageSize: 10 });
        if (!active) return;
        setPayments(response.items);
        setTotalPages(response.pagination.totalPages);
      }
    };

    void load()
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
              : "Unable to load your records.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, isClient, logout, page, retryKey, status]);

  const handleInspectPayment = async (paymentId: string) => {
    try {
      const detail = await getPayment(paymentId);
      setSelectedPayment(detail);
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Could not load payment details.",
      );
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Orders</Text>
      <Text style={styles.subtitle}>
        Orders shared between you and the other marketplace participant, plus simulated escrow ledger history.
      </Text>

      <View style={styles.viewTabs}>
        {(
          [
            { id: "orders", label: "Orders" },
            { id: "transactions", label: "Simulated Transactions" },
            ...(isClient
              ? [{ id: "payments" as const, label: "Simulated Payments" }]
              : []),
          ] as Array<{
            id: "orders" | "transactions" | "payments";
            label: string;
          }>
        ).map((tab) => (
          <Pressable
            key={tab.id}
            accessibilityRole="button"
            accessibilityState={{ selected: activeTab === tab.id }}
            onPress={() => {
              setPage(1);
              setSelectedPayment(null);
              setActiveTab(tab.id);
            }}
            style={[
              styles.viewTab,
              activeTab === tab.id && styles.viewTabActive,
            ]}
          >
            <Text
              style={[
                styles.viewTabText,
                activeTab === tab.id && styles.viewTabTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {activeTab === "orders" && (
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
      )}

      {activeTab !== "orders" && (
        <View style={styles.simBanner}>
          <Text style={styles.simBannerText}>
            Simulation Only: Records below reflect simulated USD escrow operations. No real money, card, or bank transfer occurred.
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color="#EC1257" />
          <Text style={styles.muted}>Loading…</Text>
        </View>
      ) : error ? (
        <View style={styles.stateCard}>
          <Text style={styles.cardTitle}>Could not load records</Text>
          <Text style={styles.muted}>{error}</Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => setRetryKey((current) => current + 1)}
          >
            <Text style={styles.primaryText}>Retry</Text>
          </Pressable>
        </View>
      ) : activeTab === "transactions" ? (
        transactions.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.cardTitle}>No simulated transactions yet</Text>
            <Text style={styles.muted}>
              Simulated funding, escrow release, and pre-start refund entries will appear here.
            </Text>
          </View>
        ) : (
          transactions.map((tx) => (
            <Pressable
              key={tx.id}
              style={styles.card}
              onPress={() => {
                if (tx.orderId) router.push(`/orders/${tx.orderId}` as never);
              }}
            >
              <View style={styles.cardHeader}>
                <View style={styles.jobTitleWrap}>
                  <Text style={styles.meta}>
                    {tx.reference} · {new Date(tx.createdAt).toLocaleString()}
                  </Text>
                  <Text style={styles.cardTitle}>
                    {tx.type.replaceAll("_", " ")}
                  </Text>
                  {!!tx.description && (
                    <Text style={styles.meta}>{tx.description}</Text>
                  )}
                </View>
                <View style={styles.amountStatus}>
                  <Text style={styles.status}>{tx.status}</Text>
                  <Text style={styles.amount}>{money(tx.amount)}</Text>
                </View>
              </View>
            </Pressable>
          ))
        )
      ) : activeTab === "payments" ? (
        <>
          {selectedPayment && (
            <View style={styles.detailCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Simulated Payment Detail</Text>
                <Pressable onPress={() => setSelectedPayment(null)}>
                  <Text style={styles.status}>Close</Text>
                </Pressable>
              </View>
              <Text style={styles.meta}>Reference: {selectedPayment.reference}</Text>
              <Text style={styles.meta}>
                Status: {selectedPayment.status} · Amount: {money(selectedPayment.amount)} {selectedPayment.currency}
              </Text>
              <Text style={styles.meta}>
                Provider: {selectedPayment.providerIdentifier}
              </Text>
              {!!selectedPayment.failureReason && (
                <Text style={styles.meta}>
                  Failure reason: {selectedPayment.failureReason}
                </Text>
              )}
              {selectedPayment.orderId && (
                <Pressable
                  style={styles.primaryButton}
                  onPress={() =>
                    router.push(`/orders/${selectedPayment.orderId}` as never)
                  }
                >
                  <Text style={styles.primaryText}>Open Order</Text>
                </Pressable>
              )}
            </View>
          )}
          {payments.length === 0 ? (
            <View style={styles.stateCard}>
              <Text style={styles.cardTitle}>No simulated payments yet</Text>
              <Text style={styles.muted}>
                Simulated payment attempts you initiate as a client will appear here.
              </Text>
            </View>
          ) : (
            payments.map((payment) => (
              <Pressable
                key={payment.id}
                style={styles.card}
                onPress={() => void handleInspectPayment(payment.id)}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.jobTitleWrap}>
                    <Text style={styles.meta}>
                      {payment.reference} · {new Date(payment.createdAt).toLocaleString()}
                    </Text>
                    <Text style={styles.cardTitle}>
                      {payment.providerIdentifier.replaceAll("_", " ")}
                    </Text>
                    {!!payment.failureReason && (
                      <Text style={styles.meta}>{payment.failureReason}</Text>
                    )}
                  </View>
                  <View style={styles.amountStatus}>
                    <Text style={styles.status}>{payment.status}</Text>
                    <Text style={styles.amount}>{money(payment.amount)}</Text>
                  </View>
                </View>
              </Pressable>
            ))
          )}
        </>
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
  viewTabs: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  viewTab: { backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#E7E9F1", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  viewTabActive: { backgroundColor: "#0B1220", borderColor: "#0B1220" },
  viewTabText: { color: "#5B6472", fontFamily: "Inter_600SemiBold", fontSize: 13 },
  viewTabTextActive: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  simBanner: { backgroundColor: "#FDE8EF", borderRadius: 10, padding: 12, marginBottom: 16 },
  simBannerText: { color: "#C10E48", fontSize: 12.5, fontFamily: "Inter_500Medium", lineHeight: 18 },
  detailCard: { backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#EC1257", borderRadius: 14, padding: 18, marginBottom: 16, gap: 6 },
});
