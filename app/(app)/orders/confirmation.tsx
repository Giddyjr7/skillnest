import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import {
  ApiError,
  getOrder,
  getOrderEscrows,
  getPayment,
  SessionExpiredError,
} from "../../../src/services/api";
import type {
  BackendOrder,
  OrderEscrowResponse,
  SimulatedPaymentSummary,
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

export default function PaymentConfirmationScreen() {
  const router = useRouter();
  const { orderId, paymentId } = useLocalSearchParams<{
    orderId?: string;
    paymentId?: string;
  }>();
  const { user, logout } = useUser();

  const [order, setOrder] = useState<BackendOrder | null>(null);
  const [payment, setPayment] = useState<SimulatedPaymentSummary | null>(null);
  const [escrowData, setEscrowData] = useState<OrderEscrowResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user.role !== "CLIENT" || !orderId) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      getOrder(orderId),
      getOrderEscrows(orderId),
      paymentId ? getPayment(paymentId) : Promise.resolve(null),
    ])
      .then(([loadedOrder, loadedEscrows, loadedPayment]) => {
        if (!active) return;
        setOrder(loadedOrder);
        setEscrowData(loadedEscrows);
        setPayment(loadedPayment);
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
              : "Could not load simulated payment confirmation.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [logout, orderId, paymentId, user.role]);

  if (user.role !== "CLIENT") {
    return <Redirect href="/orders" />;
  }

  if (!orderId) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>No Order Specified</Text>
        <Text style={styles.subtitle}>
          Return to My Orders to view your simulated funding status.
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
        <Text style={styles.subtitle}>Verifying simulated funding…</Text>
      </View>
    );
  }

  if (error || !order) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Unable to Load Confirmation</Text>
        <Text style={styles.subtitle}>
          {error || "Order details could not be retrieved."}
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

  const activeEscrow = escrowData?.active ?? null;
  const amountText = money(
    payment?.amount ?? activeEscrow?.amountHeld ?? order.proposal.bidAmount,
    payment?.currency ?? activeEscrow?.currency ?? "USD",
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
      <View style={styles.confirmWrap}>
        <View style={styles.confirmCheck}>
          <Text style={styles.checkText}>✓</Text>
        </View>

        <View style={styles.simPill}>
          <Text style={styles.simPillText}>SIMULATED PAYMENT RECORDED</Text>
        </View>

        <Text style={styles.title}>Simulated Escrow Funded</Text>
        <Text style={styles.subtitle}>
          A simulated funding hold of <Text style={styles.bold}>{amountText}</Text>{" "}
          was recorded for <Text style={styles.bold}>{order.job.title}</Text>. No
          real money was transferred.
        </Text>

        <View style={styles.metaCard}>
          <Text style={styles.metaLine}>Order ID: {order.id}</Text>
          {payment && (
            <Text style={styles.metaLine}>
              Payment Ref: {payment.reference} ({payment.status})
            </Text>
          )}
          {activeEscrow && (
            <Text style={styles.metaLine}>
              Escrow Status: {activeEscrow.status}
            </Text>
          )}
        </View>

        <View style={styles.confirmActions}>
          <Pressable
            style={styles.btnOutline}
            onPress={() => router.push("/orders")}
          >
            <Text style={styles.btnOutlineText}>Back to My Orders</Text>
          </Pressable>

          <Pressable
            style={styles.btnPink}
            onPress={() => router.push(`/orders/${order.id}` as never)}
          >
            <Text style={styles.btnPinkText}>View Order & Start Agreement</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  scrollContent: { paddingBottom: 64 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 14,
  },
  confirmWrap: {
    maxWidth: 520,
    width: "100%",
    alignSelf: "center",
    alignItems: "center",
    marginTop: 64,
    paddingHorizontal: 24,
  },
  confirmCheck: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#17A34A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  checkText: {
    color: "#FFFFFF",
    fontSize: 34,
    fontFamily: "Inter_700Bold",
  },
  simPill: {
    backgroundColor: "#FDE8EF",
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 12,
  },
  simPillText: {
    color: "#C10E48",
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 26,
    fontFamily: "Manrope_800ExtraBold",
    color: "#10172A",
    marginBottom: 10,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14.5,
    color: "#5B6472",
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 18,
  },
  bold: { fontFamily: "Inter_700Bold", color: "#10172A" },
  metaCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 12,
    padding: 16,
    gap: 6,
    marginBottom: 24,
  },
  metaLine: {
    fontSize: 12.5,
    color: "#5B6472",
    fontFamily: "Inter_500Medium",
  },
  confirmActions: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "center",
    flexWrap: "wrap",
  },
  btnOutline: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  btnOutlineText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: "#10172A",
  },
  btnPink: {
    backgroundColor: "#EC1257",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  btnPinkText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
  },
});
