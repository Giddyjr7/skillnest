import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ApiError,
  getProposal,
  listMyOrders,
  SessionExpiredError,
  withdrawProposal,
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

function titleCase(value: string): string {
  return value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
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

export default function ProposalDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, logout } = useUser();
  const [proposal, setProposal] = useState<BackendProposal | null>(null);
  const [linkedOrderId, setLinkedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const loaded = await getProposal(id);
      setProposal(loaded);

      if (loaded.status === "ACCEPTED") {
        try {
          const firstOrders = await listMyOrders({ page: 1, pageSize: 100 });
          let match = firstOrders.items.find(
            (order) => order.proposal.id === loaded.id,
          );
          for (
            let nextPage = 2;
            !match && nextPage <= firstOrders.pagination.totalPages;
            nextPage += 1
          ) {
            const more = await listMyOrders({ page: nextPage, pageSize: 100 });
            match = more.items.find(
              (order) => order.proposal.id === loaded.id,
            );
          }
          setLinkedOrderId(match?.id ?? null);
        } catch (ordersErr) {
          if (ordersErr instanceof SessionExpiredError) {
            await logout();
            return;
          }
          setLinkedOrderId(null);
        }
      } else {
        setLinkedOrderId(null);
      }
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
            : "Could not load this proposal.",
      );
    } finally {
      setLoading(false);
    }
  }, [id, logout]);

  useEffect(() => {
    void load();
  }, [load, retryKey]);

  const handleWithdraw = async () => {
    if (!proposal || saving) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await withdrawProposal(proposal.id);
      setProposal(updated);
      setConfirmWithdraw(false);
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
            : "Could not withdraw proposal.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#EC1257" />
        <Text style={styles.muted}>Loading proposal…</Text>
      </View>
    );
  }

  if (error && !proposal) {
    return (
      <View style={styles.center}>
        <Text style={styles.heading}>Proposal unavailable</Text>
        <Text style={styles.muted}>{error}</Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => setRetryKey((k) => k + 1)}
        >
          <Text style={styles.primaryText}>Retry</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/proposals")}>
          <Text style={styles.link}>← Back to My Proposals</Text>
        </Pressable>
      </View>
    );
  }

  if (!proposal) return null;

  const pill = statusPillStyle(proposal.status);
  const isFreelancer = user.role === "FREELANCER";

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable
        onPress={() => router.push("/proposals")}
        style={styles.backButton}
      >
        <Text style={styles.link}>← My Proposals</Text>
      </Pressable>

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.headingWrap}>
            <Text style={styles.category}>
              {proposal.job.category} · {titleCase(proposal.job.experienceLevel)}
            </Text>
            <Text style={styles.heading}>{proposal.job.title}</Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
            <Text style={[styles.statusText, { color: pill.text }]}>
              {pill.label}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.meta}>
            Client:{" "}
            {proposal.job.client?.clientProfile?.displayName ||
              "SkillNest Client"}
          </Text>
          <Text style={styles.meta}>
            Job status: {titleCase(proposal.job.status)}
          </Text>
          <Text style={styles.meta}>
            Job budget: {money(proposal.job.budget)}
          </Text>
          <Text style={styles.meta}>
            {titleCase(proposal.job.remotePreference)}
            {proposal.job.locationPreference
              ? ` · ${proposal.job.locationPreference}`
              : ""}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle}>Your Proposal</Text>
          <Text style={styles.bid}>{money(proposal.bidAmount)}</Text>
        </View>
        <Text style={styles.meta}>
          Estimated delivery: {proposal.estimatedDeliveryDays} days · Submitted{" "}
          {new Date(proposal.createdAt).toLocaleDateString()}
        </Text>
        {proposal.acceptedAt && (
          <Text style={styles.meta}>
            Accepted on {new Date(proposal.acceptedAt).toLocaleString()}
          </Text>
        )}
        {proposal.rejectedAt && (
          <Text style={styles.meta}>
            Rejected on {new Date(proposal.rejectedAt).toLocaleString()}
          </Text>
        )}
        {proposal.withdrawnAt && (
          <Text style={styles.meta}>
            Withdrawn on {new Date(proposal.withdrawnAt).toLocaleString()}
          </Text>
        )}

        <Text style={styles.coverLabel}>Cover Letter</Text>
        <Text style={styles.coverLetter}>{proposal.coverLetter}</Text>

        {proposal.status === "ACCEPTED" && (
          <View style={styles.outcomeBoxSuccess}>
            <Text style={styles.outcomeTitleSuccess}>Proposal Accepted</Text>
            <Text style={styles.outcomeText}>
              {linkedOrderId
                ? "An order has been created for this proposal. Open the order to review milestones, escrow, and start agreement."
                : "This proposal was accepted, though the associated order record could not be located directly."}
            </Text>
            <Pressable
              accessibilityRole="button"
              style={styles.primaryButton}
              onPress={() =>
                router.push(
                  (linkedOrderId
                    ? `/orders/${linkedOrderId}`
                    : "/orders") as never,
                )
              }
            >
              <Text style={styles.primaryText}>
                {linkedOrderId ? "Open Order →" : "Go to My Orders →"}
              </Text>
            </Pressable>
          </View>
        )}

        {proposal.status === "REJECTED" && (
          <View style={styles.outcomeBoxMuted}>
            <Text style={styles.outcomeTitleMuted}>
              Proposal was not selected
            </Text>
            <Text style={styles.outcomeText}>
              Your proposal history is preserved here for reference. You can
              explore other open opportunities at any time.
            </Text>
            <Pressable
              accessibilityRole="button"
              style={styles.secondaryButton}
              onPress={() => router.push("/jobs")}
            >
              <Text style={styles.secondaryText}>Browse Open Jobs</Text>
            </Pressable>
          </View>
        )}

        {proposal.status === "WITHDRAWN" && (
          <View style={styles.outcomeBoxMuted}>
            <Text style={styles.outcomeTitleMuted}>Proposal withdrawn</Text>
            <Text style={styles.outcomeText}>
              You withdrew this proposal. Withdrawn proposals remain in your
              history for record keeping.
            </Text>
            <Pressable
              accessibilityRole="button"
              style={styles.secondaryButton}
              onPress={() => router.push("/jobs")}
            >
              <Text style={styles.secondaryText}>Browse Open Jobs</Text>
            </Pressable>
          </View>
        )}

        {proposal.status === "PENDING" && (
          <View style={styles.actions}>
            {proposal.job.status === "OPEN" ? (
              <Pressable
                accessibilityRole="button"
                style={styles.primaryButton}
                onPress={() => router.push(`/jobs/${proposal.jobId}` as never)}
              >
                <Text style={styles.primaryText}>View Open Job</Text>
              </Pressable>
            ) : (
              <Text style={styles.meta}>
                This job is currently {titleCase(proposal.job.status).toLowerCase()} and is no longer open for bidding.
              </Text>
            )}

            {isFreelancer && !confirmWithdraw && (
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                style={styles.secondaryButton}
                onPress={() => setConfirmWithdraw(true)}
              >
                <Text style={styles.secondaryText}>Withdraw Proposal</Text>
              </Pressable>
            )}

            {isFreelancer && confirmWithdraw && (
              <View style={styles.confirmRow}>
                <Text style={styles.confirmText}>
                  Withdraw this proposal? You will not be able to resubmit to
                  this job.
                </Text>
                <View style={styles.actions}>
                  <Pressable
                    disabled={saving}
                    style={styles.dangerButton}
                    onPress={() => void handleWithdraw()}
                  >
                    <Text style={styles.primaryText}>
                      {saving ? "Withdrawing…" : "Confirm Withdraw"}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={saving}
                    style={styles.secondaryButton}
                    onPress={() => setConfirmWithdraw(false)}
                  >
                    <Text style={styles.secondaryText}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: {
    padding: 24,
    paddingBottom: 64,
    maxWidth: 960,
    width: "100%",
    alignSelf: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 24,
  },
  backButton: { alignSelf: "flex-start", marginBottom: 16 },
  card: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 22,
    marginBottom: 18,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 14,
    flexWrap: "wrap",
  },
  headingWrap: { flex: 1, minWidth: 220 },
  category: {
    color: "#EC1257",
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  heading: {
    color: "#10172A",
    fontSize: 22,
    fontFamily: "Manrope_800ExtraBold",
  },
  sectionTitle: {
    color: "#10172A",
    fontSize: 17,
    fontFamily: "Manrope_700Bold",
  },
  statusPill: {
    borderRadius: 100,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 14,
  },
  meta: {
    color: "#5B6472",
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginTop: 4,
  },
  bid: {
    color: "#10172A",
    fontSize: 20,
    fontFamily: "Manrope_800ExtraBold",
  },
  coverLabel: {
    color: "#10172A",
    fontSize: 13.5,
    fontFamily: "Inter_700Bold",
    marginTop: 18,
    marginBottom: 8,
  },
  coverLetter: {
    color: "#5B6472",
    fontSize: 14,
    lineHeight: 22,
    fontFamily: "Inter_400Regular",
  },
  outcomeBoxSuccess: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    gap: 8,
  },
  outcomeTitleSuccess: {
    color: "#166534",
    fontSize: 14,
    fontFamily: "Manrope_700Bold",
  },
  outcomeBoxMuted: {
    backgroundColor: "#F6F7FB",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    gap: 8,
  },
  outcomeTitleMuted: {
    color: "#10172A",
    fontSize: 14,
    fontFamily: "Manrope_700Bold",
  },
  outcomeText: {
    color: "#5B6472",
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 18,
  },
  confirmRow: {
    width: "100%",
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    padding: 14,
    marginTop: 6,
  },
  confirmText: {
    color: "#92400E",
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 19,
  },
  primaryButton: {
    backgroundColor: "#EC1257",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 9,
    alignSelf: "flex-start",
  },
  dangerButton: {
    backgroundColor: "#DC2626",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 9,
    alignSelf: "flex-start",
  },
  primaryText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 13 },
  secondaryButton: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E7E9F1",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9,
    alignSelf: "flex-start",
  },
  secondaryText: {
    color: "#10172A",
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },
  muted: { color: "#5B6472", fontSize: 13.5, textAlign: "center" },
  error: { color: "#B42318", fontSize: 13, marginBottom: 12 },
  link: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 13 },
});
