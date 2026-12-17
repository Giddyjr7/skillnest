import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { AppIcon } from "../../../src/components/AppIcon";
import {
  ApiError,
  createIdempotencyKey,
  getOrder,
  getOrderEscrows,
  SessionExpiredError,
  simulateOrderPayment,
} from "../../../src/services/api";
import type {
  BackendOrder,
  OrderEscrowResponse,
  SimulatedPaymentSummary,
  SimulationOutcome,
} from "../../../src/services/apiTypes";
import { useUser } from "../../../src/context/UserContext";

function money(value: string | undefined, currency = "USD"): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(amount)
    : "$0.00";
}

export default function CheckoutScreen() {
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId?: string }>();
  const { user, logout } = useUser();
  const { width } = useWindowDimensions();

  const [order, setOrder] = useState<BackendOrder | null>(null);
  const [escrowData, setEscrowData] = useState<OrderEscrowResponse | null>(null);
  const [outcome, setOutcome] = useState<SimulationOutcome>("SUCCESS");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedPayment, setFailedPayment] =
    useState<SimulatedPaymentSummary | null>(null);
  const idempotencyKeyRef = useRef<{
    outcome: SimulationOutcome;
    key: string;
  } | null>(null);

  const load = useCallback(async () => {
    if (!orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [loadedOrder, loadedEscrows] = await Promise.all([
        getOrder(orderId),
        getOrderEscrows(orderId),
      ]);
      setOrder(loadedOrder);
      setEscrowData(loadedEscrows);
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : "Could not load order for simulated funding.",
      );
    } finally {
      setLoading(false);
    }
  }, [logout, orderId]);

  useEffect(() => {
    if (user.role === "CLIENT") {
      void load();
    }
  }, [load, user.role]);

  if (user.role !== "CLIENT") {
    return <Redirect href="/orders" />;
  }

  if (!orderId) {
    return (
      <View style={styles.center}>
        <Text style={styles.checkoutTitle}>No order selected</Text>
        <Text style={styles.muted}>
          Choose an awaiting-funding order from My Orders to run simulated
          funding.
        </Text>
        <Pressable
          style={styles.btnPink}
          onPress={() => router.replace("/orders")}
        >
          <Text style={styles.btnPinkText}>Back to My Orders</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#EC1257" />
        <Text style={styles.muted}>Loading simulated funding details…</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <Text style={styles.checkoutTitle}>Unable to load order</Text>
        <Text style={styles.muted}>{error || "Order not found."}</Text>
        <Pressable style={styles.btnPink} onPress={() => void load()}>
          <Text style={styles.btnPinkText}>Retry</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/orders")}>
          <Text style={styles.backLink}>← Back to My Orders</Text>
        </Pressable>
      </View>
    );
  }

  const alreadyHeld = escrowData?.active !== null;
  const canSimulate =
    order.status === "AWAITING_FUNDING" && !alreadyHeld && !submitting;

  const handleSimulateFunding = async () => {
    if (!canSimulate) return;
    setSubmitting(true);
    setError(null);
    setFailedPayment(null);

    if (
      !idempotencyKeyRef.current ||
      idempotencyKeyRef.current.outcome !== outcome
    ) {
      idempotencyKeyRef.current = {
        outcome,
        key: createIdempotencyKey("fund"),
      };
    }

    try {
      const response = await simulateOrderPayment(
        order.id,
        outcome,
        idempotencyKeyRef.current.key,
      );
      idempotencyKeyRef.current = null;

      if (response.payment.status === "SUCCEEDED") {
        router.replace(
          `/orders/confirmation?orderId=${encodeURIComponent(order.id)}&paymentId=${encodeURIComponent(response.payment.id)}` as never,
        );
        return;
      }

      setFailedPayment(response.payment);
      await load();
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      if (
        requestError instanceof ApiError &&
        requestError.status >= 400 &&
        requestError.status < 500
      ) {
        idempotencyKeyRef.current = null;
      }
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : requestError instanceof Error
            ? requestError.message
            : "Simulated funding request failed.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.page}>
        <Pressable
          onPress={() => router.push(`/orders/${order.id}` as never)}
          style={styles.backButton}
        >
          <Text style={styles.backLink}>← Back to Order</Text>
        </Pressable>

        <View style={styles.titleRow}>
          <Text style={styles.checkoutTitle}>Simulated Order Funding</Text>
          <View style={styles.simBadge}>
            <Text style={styles.simBadgeText}>SIMULATION ONLY</Text>
          </View>
        </View>

        <View
          style={[
            styles.checkoutLayout,
            width < 900 && styles.checkoutLayoutMobile,
          ]}
        >
          <View style={styles.formCol}>
            <View style={styles.coSection}>
              <Text style={styles.sectionTitle}>Simulated Payment Outcome</Text>
              <Text style={styles.sectionDesc}>
                Choose the mock provider outcome to record for this order. No
                real card, bank transfer, or money movement occurs.
              </Text>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: outcome === "SUCCESS" }}
                style={[
                  styles.payMethod,
                  outcome === "SUCCESS" && styles.payMethodSelected,
                ]}
                onPress={() => setOutcome("SUCCESS")}
              >
                <View
                  style={[
                    styles.radio,
                    outcome === "SUCCESS" && styles.radioSelected,
                  ]}
                />
                <AppIcon
                  name="checkmark-circle-outline"
                  size={18}
                  color={outcome === "SUCCESS" ? "#C10E48" : "#5B6472"}
                />
                <View style={styles.methodBody}>
                  <Text style={styles.payMethodText}>
                    Simulate Successful Funding (SUCCESS)
                  </Text>
                  <Text style={styles.payMethodSub}>
                    Records a mock SUCCEEDED payment and creates a HELD
                    simulated escrow.
                  </Text>
                </View>
              </Pressable>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: outcome === "FAILURE" }}
                style={[
                  styles.payMethod,
                  outcome === "FAILURE" && styles.payMethodSelected,
                ]}
                onPress={() => setOutcome("FAILURE")}
              >
                <View
                  style={[
                    styles.radio,
                    outcome === "FAILURE" && styles.radioSelected,
                  ]}
                />
                <AppIcon
                  name="close-circle-outline"
                  size={18}
                  color={outcome === "FAILURE" ? "#C10E48" : "#5B6472"}
                />
                <View style={styles.methodBody}>
                  <Text style={styles.payMethodText}>
                    Simulate Failed Payment (FAILURE)
                  </Text>
                  <Text style={styles.payMethodSub}>
                    Records a mock FAILED transaction without creating an escrow
                    hold.
                  </Text>
                </View>
              </Pressable>

              <View style={styles.escrowNote}>
                <AppIcon
                  name="lock-closed-outline"
                  size={18}
                  color="#EC1257"
                />
                <Text style={styles.escrowNoteText}>
                  Payments are simulated for workflow verification only. No real
                  money is transferred and no payment method is processed.
                </Text>
              </View>

              {failedPayment && (
                <View style={styles.failedBox}>
                  <Text style={styles.failedTitle}>
                    Simulated Payment Failed ({failedPayment.reference})
                  </Text>
                  <Text style={styles.failedBody}>
                    {failedPayment.failureReason ||
                      "The mock provider returned a FAILED outcome. No simulated escrow was held."}
                  </Text>
                </View>
              )}

              {alreadyHeld && (
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>
                    Simulated escrow is already held
                  </Text>
                  <Text style={styles.infoBody}>
                    This order already has an active HELD simulated escrow.
                    Return to the order detail page to manage start agreement or
                    pre-start refund.
                  </Text>
                </View>
              )}

              {order.status !== "AWAITING_FUNDING" && (
                <View style={styles.infoBox}>
                  <Text style={styles.infoTitle}>
                    Order is not awaiting funding
                  </Text>
                  <Text style={styles.infoBody}>
                    Simulated funding is only permitted while the order status
                    is Awaiting Funding.
                  </Text>
                </View>
              )}

              {error && <Text style={styles.errorText}>{error}</Text>}
            </View>
          </View>

          <View
            style={[
              styles.summaryCol,
              width < 900 && styles.summaryColMobile,
            ]}
          >
            <View style={styles.coSummary}>
              <Text style={styles.summaryTitle}>Order Summary</Text>

              <View style={styles.coItemTitle}>
                <Text style={styles.coItemTitleText}>{order.job.title}</Text>
                <Text style={styles.coItemSub}>
                  Freelancer:{" "}
                  {order.freelancer.freelancerProfile?.displayName ||
                    "SkillNest member"}
                </Text>
              </View>

              {order.milestones
                .slice()
                .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
                .map((m, idx) => (
                  <View key={m.id ?? idx} style={styles.coItem}>
                    <Text style={styles.coItemLabel} numberOfLines={1}>
                      {m.position ?? idx + 1}. {m.title || "Milestone"}
                    </Text>
                    <Text style={styles.coItemVal}>{money(m.amount)}</Text>
                  </View>
                ))}

              <View style={styles.coTotal}>
                <Text style={styles.coTotalLabel}>Simulated Total (USD)</Text>
                <Text style={styles.coTotalAmount}>
                  {money(order.proposal.bidAmount)}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={!canSimulate}
                style={[styles.btnPink, !canSimulate && styles.btnDisabled]}
                onPress={() => void handleSimulateFunding()}
              >
                <Text style={styles.btnPinkText}>
                  {submitting
                    ? "Running Simulation…"
                    : outcome === "SUCCESS"
                      ? "Simulate Successful Funding"
                      : "Simulate Failed Payment"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  scrollContent: { paddingBottom: 64 },
  page: {
    paddingHorizontal: 24,
    paddingTop: 28,
    maxWidth: 1080,
    width: "100%",
    alignSelf: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  backButton: { alignSelf: "flex-start", marginBottom: 14 },
  backLink: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 13 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 22,
  },
  checkoutTitle: {
    fontSize: 26,
    fontFamily: "Manrope_800ExtraBold",
    color: "#10172A",
  },
  simBadge: {
    backgroundColor: "#FDE8EF",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  simBadgeText: {
    color: "#C10E48",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  checkoutLayout: { flexDirection: "row", gap: 32, alignItems: "flex-start" },
  checkoutLayoutMobile: { flexDirection: "column", gap: 18 },
  formCol: { flex: 1, minWidth: 0 },
  summaryCol: { width: 340 },
  summaryColMobile: { width: "100%" },
  coSection: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 24,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Manrope_700Bold",
    color: "#10172A",
  },
  sectionDesc: {
    fontSize: 13,
    color: "#5B6472",
    lineHeight: 19,
    marginBottom: 4,
  },
  payMethod: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
  },
  payMethodSelected: { borderColor: "#EC1257", backgroundColor: "#FDE8EF" },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: "#E7E9F1",
    marginTop: 2,
  },
  radioSelected: { borderColor: "#EC1257", backgroundColor: "#EC1257" },
  methodBody: { flex: 1, gap: 3 },
  payMethodText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#10172A",
  },
  payMethodSub: { fontSize: 12, color: "#5B6472", lineHeight: 17 },
  escrowNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FDE8EF",
    borderRadius: 10,
    padding: 14,
    marginTop: 6,
  },
  escrowNoteText: {
    flex: 1,
    fontSize: 12.5,
    color: "#C10E48",
    fontFamily: "Inter_500Medium",
    lineHeight: 18,
  },
  failedBox: {
    backgroundColor: "#FEE2E2",
    borderRadius: 10,
    padding: 14,
    gap: 4,
  },
  failedTitle: { color: "#DC2626", fontFamily: "Inter_700Bold", fontSize: 13 },
  failedBody: { color: "#7F1D1D", fontSize: 12.5, lineHeight: 18 },
  infoBox: {
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    padding: 14,
    gap: 4,
  },
  infoTitle: { color: "#92400E", fontFamily: "Inter_700Bold", fontSize: 13 },
  infoBody: { color: "#78350F", fontSize: 12.5, lineHeight: 18 },
  errorText: { color: "#B42318", fontSize: 13, fontFamily: "Inter_500Medium" },
  muted: { color: "#5B6472", fontSize: 13.5, textAlign: "center" },
  coSummary: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 24,
  },
  summaryTitle: {
    fontSize: 15,
    fontFamily: "Manrope_700Bold",
    color: "#10172A",
    marginBottom: 14,
  },
  coItemTitle: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E7E9F1",
    marginBottom: 4,
    gap: 4,
  },
  coItemTitleText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: "#10172A",
  },
  coItemSub: { fontSize: 12, color: "#5B6472" },
  coItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E7E9F1",
  },
  coItemLabel: { flex: 1, fontSize: 13, color: "#5B6472" },
  coItemVal: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#10172A",
  },
  coTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 16,
  },
  coTotalLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#10172A",
  },
  coTotalAmount: {
    fontSize: 20,
    fontFamily: "Manrope_800ExtraBold",
    color: "#10172A",
  },
  btnPink: {
    backgroundColor: "#EC1257",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.5 },
  btnPinkText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 14 },
});
