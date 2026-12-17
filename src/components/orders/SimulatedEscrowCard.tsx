import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { AppIcon } from "../AppIcon";
import {
  ApiError,
  createIdempotencyKey,
  refundOrderEscrow,
  releaseOrderEscrow,
  SessionExpiredError,
} from "../../services/api";
import type {
  BackendOrder,
  EscrowStatus,
  OrderEscrowResponse,
} from "../../services/apiTypes";

function money(value: string, currency = "USD"): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(amount)
    : `$${value} ${currency}`;
}

function escrowPillStyle(status: EscrowStatus) {
  switch (status) {
    case "HELD":
      return { bg: "#DBEAFE", text: "#1E40AF", label: "Simulated Hold (HELD)" };
    case "RELEASED":
      return {
        bg: "#DCFCE7",
        text: "#166534",
        label: "Simulated Release (RELEASED)",
      };
    case "REFUNDED":
      return {
        bg: "#FEF3C7",
        text: "#92400E",
        label: "Simulated Refund (REFUNDED)",
      };
  }
}

export function SimulatedEscrowCard({
  order,
  isClient,
  escrowData,
  loading,
  loadError,
  onRetryLoad,
  onOperationComplete,
  onSessionExpired,
}: {
  order: BackendOrder;
  isClient: boolean;
  escrowData: OrderEscrowResponse | null;
  loading: boolean;
  loadError: string | null;
  onRetryLoad: () => void;
  onOperationComplete: () => Promise<void>;
  onSessionExpired: () => Promise<void>;
}) {
  const router = useRouter();
  const [confirmOp, setConfirmOp] = useState<"RELEASE" | "REFUND" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);
  const [opSuccess, setOpSuccess] = useState<string | null>(null);
  const releaseKeyRef = useRef<string | null>(null);
  const refundKeyRef = useRef<string | null>(null);

  const activeEscrow = escrowData?.active ?? null;
  const latestEscrow = activeEscrow ?? escrowData?.items?.[0] ?? null;

  const canFund =
    isClient && order.status === "AWAITING_FUNDING" && activeEscrow === null;
  const canRefund =
    isClient &&
    order.status === "AWAITING_FUNDING" &&
    activeEscrow !== null &&
    order.clientStartAgreedAt === null &&
    order.freelancerStartAgreedAt === null;
  const canRelease =
    isClient && order.status === "COMPLETED" && activeEscrow !== null;

  const runEscrowAction = async (op: "RELEASE" | "REFUND") => {
    if (submitting) return;
    setSubmitting(true);
    setOpError(null);
    setOpSuccess(null);

    const keyRef = op === "RELEASE" ? releaseKeyRef : refundKeyRef;
    if (!keyRef.current) {
      keyRef.current = createIdempotencyKey(
        op === "RELEASE" ? "release" : "refund",
      );
    }

    try {
      if (op === "RELEASE") {
        await releaseOrderEscrow(order.id, keyRef.current);
        releaseKeyRef.current = null;
        setOpSuccess(
          "Simulated escrow release recorded (no real money transferred).",
        );
      } else {
        await refundOrderEscrow(order.id, keyRef.current);
        refundKeyRef.current = null;
        setOpSuccess(
          "Simulated pre-start refund recorded (no real money returned).",
        );
      }
      setConfirmOp(null);
      await onOperationComplete();
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        await onSessionExpired();
        return;
      }
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        keyRef.current = null;
      }
      setOpError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Simulated escrow operation failed.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Simulated Escrow</Text>
        <View style={styles.simTag}>
          <Text style={styles.simTagText}>SIMULATION ONLY</Text>
        </View>
      </View>

      <View style={styles.disclaimerBox}>
        <AppIcon name="information-circle-outline" size={16} color="#C10E48" />
        <Text style={styles.disclaimerText}>
          Payments and escrow here are simulated for workflow verification. No
          real money is held or transferred, and no card or bank account is
          charged.
        </Text>
      </View>

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#EC1257" />
          <Text style={styles.muted}>Loading simulated escrow…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{loadError}</Text>
          <Pressable onPress={onRetryLoad}>
            <Text style={styles.retryLink}>Retry</Text>
          </Pressable>
        </View>
      ) : latestEscrow ? (
        <View style={styles.escrowDetails}>
          {(() => {
            const pill = escrowPillStyle(latestEscrow.status);
            return (
              <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
                <Text style={[styles.statusText, { color: pill.text }]}>
                  {pill.label}
                </Text>
              </View>
            );
          })()}

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Amount</Text>
            <Text style={styles.rowVal}>
              {money(latestEscrow.amountHeld, latestEscrow.currency)}
            </Text>
          </View>
          {latestEscrow.payment?.reference && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Reference</Text>
              <Text style={styles.rowVal} numberOfLines={1}>
                {latestEscrow.payment.reference}
              </Text>
            </View>
          )}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Created</Text>
            <Text style={styles.rowVal}>
              {new Date(latestEscrow.createdAt).toLocaleDateString()}
            </Text>
          </View>
          {latestEscrow.releasedAt && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Released</Text>
              <Text style={[styles.rowVal, { color: "#166534" }]}>
                {new Date(latestEscrow.releasedAt).toLocaleString()}
              </Text>
            </View>
          )}
          {latestEscrow.refundedAt && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Refunded</Text>
              <Text style={[styles.rowVal, { color: "#92400E" }]}>
                {new Date(latestEscrow.refundedAt).toLocaleString()}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <Text style={styles.muted}>
          No simulated escrow funding has been recorded for this order yet.
        </Text>
      )}

      {opSuccess && (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{opSuccess}</Text>
        </View>
      )}
      {opError && <Text style={styles.errorText}>{opError}</Text>}

      {canFund && (
        <Pressable
          accessibilityRole="button"
          style={styles.primaryButton}
          onPress={() =>
            router.push(`/orders/checkout?orderId=${order.id}` as never)
          }
        >
          <Text style={styles.primaryButtonText}>
            Simulate Funding ({money(order.proposal.bidAmount)})
          </Text>
        </Pressable>
      )}

      {isClient &&
        order.status === "AWAITING_FUNDING" &&
        activeEscrow !== null &&
        !canRefund && (
          <Text style={styles.hint}>
            Simulated refund is only available before either party agrees to
            start.
          </Text>
        )}

      {canRefund && confirmOp !== "REFUND" && (
        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          style={styles.outlineDangerButton}
          onPress={() => {
            setOpError(null);
            setConfirmOp("REFUND");
          }}
        >
          <Text style={styles.outlineDangerText}>Simulate Full Refund</Text>
        </Pressable>
      )}

      {canRelease && confirmOp !== "RELEASE" && (
        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          style={styles.primaryButton}
          onPress={() => {
            setOpError(null);
            setConfirmOp("RELEASE");
          }}
        >
          <Text style={styles.primaryButtonText}>Release Simulated Escrow</Text>
        </Pressable>
      )}

      {confirmOp !== null && (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmText}>
            {confirmOp === "RELEASE"
              ? "Confirm simulated escrow release? This records a simulated payout to the freelancer ledger."
              : "Confirm simulated full refund? After refunding, the order cannot start until a new simulated funding hold is recorded."}
          </Text>
          <View style={styles.confirmActions}>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              style={
                confirmOp === "RELEASE"
                  ? styles.primaryButton
                  : styles.dangerButton
              }
              onPress={() => void runEscrowAction(confirmOp)}
            >
              <Text style={styles.primaryButtonText}>
                {submitting
                  ? "Processing…"
                  : confirmOp === "RELEASE"
                    ? "Confirm Release"
                    : "Confirm Refund"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              style={styles.secondaryButton}
              onPress={() => setConfirmOp(null)}
            >
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  title: {
    color: "#10172A",
    fontSize: 15,
    fontFamily: "Manrope_700Bold",
  },
  simTag: {
    backgroundColor: "#FDE8EF",
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  simTagText: {
    color: "#C10E48",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  disclaimerBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FDE8EF",
    borderRadius: 10,
    padding: 11,
  },
  disclaimerText: {
    flex: 1,
    color: "#C10E48",
    fontSize: 12,
    lineHeight: 17,
    fontFamily: "Inter_500Medium",
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  escrowDetails: {
    gap: 6,
  },
  statusPill: {
    alignSelf: "flex-start",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 4,
  },
  statusText: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#F6F7FB",
  },
  rowLabel: {
    color: "#5B6472",
    fontSize: 12.5,
    fontFamily: "Inter_400Regular",
  },
  rowVal: {
    color: "#10172A",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    maxWidth: 155,
  },
  muted: {
    color: "#5B6472",
    fontSize: 12.5,
    lineHeight: 18,
  },
  hint: {
    color: "#5B6472",
    fontSize: 12,
    lineHeight: 17,
  },
  errorBox: {
    gap: 6,
  },
  errorText: {
    color: "#B42318",
    fontSize: 12.5,
    fontFamily: "Inter_500Medium",
  },
  retryLink: {
    color: "#EC1257",
    fontSize: 12.5,
    fontFamily: "Inter_700Bold",
  },
  successBox: {
    backgroundColor: "#F0FDF4",
    borderRadius: 10,
    padding: 10,
  },
  successText: {
    color: "#166534",
    fontSize: 12.5,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: "#EC1257",
    borderRadius: 9,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  dangerButton: {
    backgroundColor: "#DC2626",
    borderRadius: 9,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  outlineDangerButton: {
    borderWidth: 1.5,
    borderColor: "#FEE2E2",
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  outlineDangerText: {
    color: "#DC2626",
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#E7E9F1",
    backgroundColor: "#FFFFFF",
    borderRadius: 9,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#10172A",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  confirmBox: {
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  confirmText: {
    color: "#92400E",
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: "Inter_500Medium",
  },
  confirmActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
