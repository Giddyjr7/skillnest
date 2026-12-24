import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  ApiError,
  getOrderDisputes,
  openOrderDispute,
  SessionExpiredError,
} from "../../services/api";
import type { OrderDisputeItem, OrderStatus } from "../../services/apiTypes";

interface Props {
  orderId: string;
  orderStatus: OrderStatus;
}

export const OrderDisputeSection: React.FC<Props> = ({
  orderId,
  orderStatus,
}) => {
  const [disputes, setDisputes] = useState<OrderDisputeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getOrderDisputes(orderId);
      setDisputes(res.data);
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        setError("Your session has expired. Please sign in again.");
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to load order disputes.");
      }
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadDisputes();
  }, [loadDisputes]);

  const hasOpenDispute = disputes.some((d) => d.status === "OPEN");
  const canOpenDispute = orderStatus !== "AWAITING_FUNDING" && !hasOpenDispute;

  const handleSubmit = async () => {
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > 1000) {
      setFormError("Dispute reason must be between 10 and 1,000 characters.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setSuccessMsg(null);
    try {
      await openOrderDispute(orderId, trimmed);
      setReason("");
      setShowForm(false);
      setSuccessMsg("Your dispute has been submitted for administrative review.");
      await loadDisputes();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to submit dispute.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Order Disputes & Issue Reporting</Text>
        {canOpenDispute && !showForm && (
          <Pressable style={styles.reportBtn} onPress={() => setShowForm(true)}>
            <Text style={styles.reportBtnText}>Report Issue / Open Dispute</Text>
          </Pressable>
        )}
      </View>

      {orderStatus === "AWAITING_FUNDING" && (
        <Text style={styles.meta}>
          Disputes can be opened once the order is funded and in progress.
        </Text>
      )}

      {successMsg ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{successMsg}</Text>
        </View>
      ) : null}

      {showForm && canOpenDispute && (
        <View style={styles.formBox}>
          <Text style={styles.label}>Describe the issue (10–1,000 characters)</Text>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Explain the issue with deliverables, scope, or timeline..."
            placeholderTextColor="#93A0B4"
            multiline
            maxLength={1000}
          />
          <Text style={styles.charCount}>{reason.trim().length}/1000</Text>
          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
          <View style={styles.formActions}>
            <Pressable
              style={styles.cancelBtn}
              onPress={() => {
                setShowForm(false);
                setFormError(null);
              }}
              disabled={submitting}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
              onPress={() => void handleSubmit()}
              disabled={submitting}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? "Submitting..." : "Submit Dispute"}
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {loading ? (
        <ActivityIndicator size="small" color="#EC1257" style={{ marginTop: 8 }} />
      ) : error ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.cancelBtn} onPress={() => void loadDisputes()}>
            <Text style={styles.cancelBtnText}>Retry</Text>
          </Pressable>
        </View>
      ) : disputes.length === 0 ? (
        <Text style={styles.meta}>No disputes have been opened for this order.</Text>
      ) : (
        <View style={{ gap: 10, marginTop: 8 }}>
          {disputes.map((d) => (
            <View key={d.id} style={styles.disputeRow}>
              <View style={styles.disputeHeader}>
                <Text style={styles.disputeStatus}>{d.status}</Text>
                <Text style={styles.meta}>
                  {new Date(d.createdAt).toLocaleDateString()}
                </Text>
              </View>
              <Text style={styles.disputeReason}>{d.reason}</Text>
              {d.resolutionNote ? (
                <Text style={styles.resolutionText}>
                  Resolution: {d.resolutionNote}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E7E9F1",
    padding: 18,
    gap: 10,
    marginTop: 14,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  title: { fontFamily: "Manrope_700Bold", fontSize: 16, color: "#10172A" },
  reportBtn: {
    borderWidth: 1,
    borderColor: "#FEE2E2",
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  reportBtnText: { fontFamily: "Inter_700Bold", fontSize: 12.5, color: "#DC2626" },
  meta: { fontFamily: "Inter_400Regular", fontSize: 12.5, color: "#5B6472" },
  label: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: "#10172A" },
  formBox: { gap: 8, paddingTop: 4 },
  input: {
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    borderRadius: 10,
    padding: 12,
    minHeight: 90,
    fontFamily: "Inter_400Regular",
    fontSize: 13.5,
    color: "#10172A",
    textAlignVertical: "top",
  },
  charCount: {
    fontFamily: "Inter_400Regular",
    fontSize: 11.5,
    color: "#93A0B4",
    textAlign: "right",
  },
  formActions: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: {
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignSelf: "flex-start",
  },
  cancelBtnText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: "#10172A" },
  submitBtn: {
    backgroundColor: "#EC1257",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  submitBtnText: { fontFamily: "Inter_700Bold", fontSize: 13, color: "#FFFFFF" },
  errorText: { fontFamily: "Inter_500Medium", fontSize: 13, color: "#DC2626" },
  successBox: { backgroundColor: "#DCFCE7", borderRadius: 8, padding: 10 },
  successText: { fontFamily: "Inter_600SemiBold", fontSize: 13, color: "#166534" },
  disputeRow: {
    borderTopWidth: 1,
    borderTopColor: "#E7E9F1",
    paddingTop: 10,
    gap: 4,
  },
  disputeHeader: { flexDirection: "row", justifyContent: "space-between" },
  disputeStatus: { fontFamily: "Inter_700Bold", fontSize: 12, color: "#EC1257" },
  disputeReason: { fontFamily: "Inter_400Regular", fontSize: 13.5, color: "#10172A" },
  resolutionText: { fontFamily: "Inter_600SemiBold", fontSize: 12.5, color: "#166534" },
});
