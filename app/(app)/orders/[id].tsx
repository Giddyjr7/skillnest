import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  agreeToOrderStart,
  approveMilestone,
  completeOrder,
  getOrder,
  getOrderEscrows,
  listMyFinancialTransactions,
  requestMilestoneRevision,
  SessionExpiredError,
  submitMilestoneWork,
} from "../../../src/services/api";
import type {
  BackendOrder,
  BackendOrderMilestone,
  FinancialTransactionItem,
  OrderEscrowResponse,
  OrderStatus,
} from "../../../src/services/apiTypes";
import { ApiError } from "../../../src/services/api";
import { useUser } from "../../../src/context/UserContext";
import { SimulatedEscrowCard } from "../../../src/components/orders/SimulatedEscrowCard";
import { OrderDisputeSection } from "../../../src/components/orders/OrderDisputeSection";

function money(value: string | undefined): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      }).format(amount)
    : "$0";
}

function titleCase(value: string): string {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

function orderStatusBadge(status: OrderStatus) {
  switch (status) {
    case "COMPLETED":
      return { bg: "#DCFCE7", text: "#166534", label: "Completed" };
    case "IN_PROGRESS":
      return { bg: "#FDE8EF", text: "#C10E48", label: "In Progress" };
    case "AWAITING_FUNDING":
      return { bg: "#FEF3C7", text: "#92400E", label: "Awaiting Funding" };
  }
}

function message(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : "The request could not be completed.";
}

export default function OrderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, logout } = useUser();
  const { width } = useWindowDimensions();
  const [order, setOrder] = useState<BackendOrder | null>(null);
  const [escrowData, setEscrowData] = useState<OrderEscrowResponse | null>(null);
  const [escrowLoading, setEscrowLoading] = useState(true);
  const [escrowError, setEscrowError] = useState<string | null>(null);
  const [orderTransactions, setOrderTransactions] = useState<FinancialTransactionItem[]>([]);
  const [workDescriptions, setWorkDescriptions] = useState<Record<string, string>>({});
  const [revisionNotes, setRevisionNotes] = useState<Record<string, string>>({});
  const [workLinks, setWorkLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const [startSuccess, setStartSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const loadEscrowAndTransactions = useCallback(async () => {
    if (!id) return;
    setEscrowLoading(true);
    setEscrowError(null);
    try {
      const [escrows, txResponse] = await Promise.all([
        getOrderEscrows(id),
        listMyFinancialTransactions({ page: 1, pageSize: 50 }),
      ]);
      setEscrowData(escrows);
      setOrderTransactions(txResponse.items.filter((tx) => tx.orderId === id));
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setEscrowError(message(requestError));
    } finally {
      setEscrowLoading(false);
    }
  }, [id, logout]);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [loadedOrder] = await Promise.all([
        getOrder(id),
        loadEscrowAndTransactions(),
      ]);
      setOrder(loadedOrder);
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(message(requestError));
    } finally {
      setLoading(false);
    }
  }, [id, loadEscrowAndTransactions, logout]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder, retryKey]);

  const runAction = async (actionId: string, action: () => Promise<unknown>) => {
    if (savingAction !== null) return;
    setSavingAction(actionId);
    setError(null);
    setStartSuccess(null);
    try {
      await action();
      await loadOrder();
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(message(requestError));
    } finally {
      setSavingAction(null);
    }
  };

  const handleAgreeToStart = async () => {
    if (!order || savingAction !== null) return;
    setSavingAction("start-agreement");
    setError(null);
    setStartSuccess(null);
    try {
      const updated = await agreeToOrderStart(order.id);
      setOrder(updated);
      setStartSuccess(
        updated.status === "IN_PROGRESS"
          ? "Both parties have agreed to start. The project is now In Progress."
          : "Your agreement to start was recorded. Waiting for the other participant.",
      );
      await loadEscrowAndTransactions();
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(message(requestError));
    } finally {
      setSavingAction(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#EC1257" />
        <Text style={styles.muted}>Loading order…</Text>
      </View>
    );
  }
  if (!order) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Could not load this order</Text>
        <Text style={styles.muted}>{error || "Order not found."}</Text>
        <Pressable style={styles.primaryButton} onPress={() => setRetryKey((key) => key + 1)}>
          <Text style={styles.primaryText}>Retry</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/orders")}>
          <Text style={styles.link}>Back to orders</Text>
        </Pressable>
      </View>
    );
  }

  const isClient = user.role === "CLIENT";
  const counterpartName = isClient
    ? order.freelancer.freelancerProfile?.displayName
    : order.client.clientProfile?.displayName;
  const allApproved = order.milestones.length > 0 &&
    order.milestones.every((milestone) => milestone.status === "APPROVED");
  const statusBadge = orderStatusBadge(order.status);
  const currentUserAgreed = isClient
    ? order.clientStartAgreedAt !== null
    : order.freelancerStartAgreedAt !== null;
  const otherPartyAgreed = isClient
    ? order.freelancerStartAgreedAt !== null
    : order.clientStartAgreedAt !== null;
  const blockedByRefund = Boolean(
    escrowData &&
      escrowData.items.some((escrow) => escrow.status === "REFUNDED") &&
      escrowData.active === null,
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.push("/orders")} style={styles.backButton}>
        <Text style={styles.link}>← My Orders</Text>
      </Pressable>
      {error && <Text style={styles.error}>{error}</Text>}
      {startSuccess && (
        <View style={styles.successBanner}>
          <Text style={styles.successBannerText}>{startSuccess}</Text>
        </View>
      )}

      <Text style={styles.title}>{order.job.title}</Text>
      <Text style={styles.detailSubtitle}>
        {order.job.category} · Order {order.id} · Created{" "}
        {new Date(order.createdAt).toLocaleDateString()}
      </Text>

      <View style={[styles.orderLayout, width < 900 && styles.orderLayoutMobile]}>
        <View style={styles.timelineColumn}>
          {order.status === "AWAITING_FUNDING" && (
            <View style={styles.startCard}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Project Start Agreement</Text>
                <View style={[styles.summaryStatus, { backgroundColor: statusBadge.bg }]}>
                  <Text style={[styles.status, { color: statusBadge.text }]}>
                    {statusBadge.label}
                  </Text>
                </View>
              </View>
              <Text style={styles.muted}>
                Both the client and freelancer must agree to start before milestone work can begin. One party's agreement alone does not start the project.
              </Text>
              <View style={styles.agreementList}>
                <View style={styles.agreementRow}>
                  <Text style={styles.agreementParty}>Client</Text>
                  <Text style={[styles.agreementState, order.clientStartAgreedAt && styles.agreedText]}>
                    {order.clientStartAgreedAt
                      ? `Agreed (${new Date(order.clientStartAgreedAt).toLocaleString()})`
                      : "Pending agreement"}
                  </Text>
                </View>
                <View style={styles.agreementRow}>
                  <Text style={styles.agreementParty}>Freelancer</Text>
                  <Text style={[styles.agreementState, order.freelancerStartAgreedAt && styles.agreedText]}>
                    {order.freelancerStartAgreedAt
                      ? `Agreed (${new Date(order.freelancerStartAgreedAt).toLocaleString()})`
                      : "Pending agreement"}
                  </Text>
                </View>
              </View>
              {blockedByRefund ? (
                <View style={styles.notice}>
                  <Text style={styles.noticeTitle}>New simulated funding required</Text>
                  <Text style={styles.muted}>
                    A previous simulated escrow was refunded. The client must record a new simulated funding hold before either party can agree to start.
                  </Text>
                </View>
              ) : currentUserAgreed ? (
                <View style={styles.agreedNotice}>
                  <Text style={styles.agreedNoticeText}>
                    {otherPartyAgreed
                      ? "Both agreements are recorded."
                      : `You have agreed to start. Waiting for the ${isClient ? "freelancer" : "client"} to agree.`}
                  </Text>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={savingAction !== null}
                  style={[styles.primaryButton, savingAction !== null && styles.disabledButton]}
                  onPress={() => void handleAgreeToStart()}
                >
                  <Text style={styles.primaryText}>
                    {savingAction === "start-agreement"
                      ? "Recording agreement…"
                      : "Agree to Start Project"}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Milestone Timeline</Text>
                <Text style={styles.muted}>
                  Track submissions, approvals, and project progress.
                </Text>
              </View>
              {order.progress && (
                <Text style={styles.progressSummary}>
                  {order.progress.approvedMilestones}/{order.progress.totalMilestones}
                </Text>
              )}
            </View>
            {order.milestones.map((milestone, index) => (
              <MilestoneCard
                key={milestone.id ?? index}
                milestone={milestone}
                order={order}
                isClient={isClient}
                savingAction={savingAction}
                workDescription={workDescriptions[milestone.id ?? ""] ?? ""}
                workLink={workLinks[milestone.id ?? ""] ?? ""}
                revisionNote={revisionNotes[milestone.id ?? ""] ?? ""}
                setWorkDescription={(value) =>
                  setWorkDescriptions((current) => ({ ...current, [milestone.id ?? ""]: value }))
                }
                setWorkLink={(value) =>
                  setWorkLinks((current) => ({ ...current, [milestone.id ?? ""]: value }))
                }
                setRevisionNote={(value) =>
                  setRevisionNotes((current) => ({ ...current, [milestone.id ?? ""]: value }))
                }
                runAction={runAction}
              />
            ))}
            {isClient && order.status === "IN_PROGRESS" && allApproved && (
              <Pressable
                disabled={savingAction !== null}
                style={styles.primaryButton}
                onPress={() => void runAction("complete", () => completeOrder(order.id))}
              >
                <Text style={styles.primaryText}>
                  {savingAction === "complete" ? "Completing…" : "Complete order"}
                </Text>
              </Pressable>
            )}
          </View>

          {orderTransactions.length > 0 && (
            <View style={[styles.section, styles.txSection]}>
              <Text style={styles.sectionTitle}>Simulated Financial History</Text>
              <Text style={styles.muted}>
                Simulated ledger entries recorded for this order (no real money moved).
              </Text>
              {orderTransactions.map((tx) => (
                <View key={tx.id} style={styles.txRow}>
                  <View style={styles.txInfo}>
                    <Text style={styles.txTitle}>{titleCase(tx.type)}</Text>
                    <Text style={styles.meta}>
                      {titleCase(tx.status)} · {tx.reference} ·{" "}
                      {new Date(tx.createdAt).toLocaleString()}
                    </Text>
                    {!!tx.description && (
                      <Text style={styles.txDesc}>{tx.description}</Text>
                    )}
                  </View>
                  <Text style={styles.txAmount}>{money(tx.amount)}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View
          style={[
            styles.summaryColumn,
            width < 900 && styles.summaryColumnMobile,
          ]}
        >
          <View style={styles.orderCard}>
            <Text style={styles.summaryTitle}>Order Summary</Text>
            <View style={[styles.summaryStatus, { backgroundColor: statusBadge.bg }]}>
              <Text style={[styles.status, { color: statusBadge.text }]}>
                {statusBadge.label}
              </Text>
            </View>
            <Text style={styles.amount}>{money(order.proposal.bidAmount)}</Text>
            <Text style={styles.summaryCaption}>Agreed project total</Text>
            <SummaryRow label="Order ID" value={order.id} />
            <SummaryRow label="Milestones" value={String(order.milestones.length)} />
            <SummaryRow
              label={isClient ? "Freelancer" : "Client"}
              value={counterpartName || "SkillNest member"}
            />
            <SummaryRow
              label="Client start"
              value={order.clientStartAgreedAt ? "Agreed" : "Pending"}
            />
            <SummaryRow
              label="Freelancer start"
              value={order.freelancerStartAgreedAt ? "Agreed" : "Pending"}
            />
          </View>

          <SimulatedEscrowCard
            order={order}
            isClient={isClient}
            escrowData={escrowData}
            loading={escrowLoading}
            loadError={escrowError}
            onRetryLoad={() => void loadEscrowAndTransactions()}
            onOperationComplete={loadOrder}
            onSessionExpired={logout}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function MilestoneCard({
  milestone,
  order,
  isClient,
  savingAction,
  workDescription,
  workLink,
  revisionNote,
  setWorkDescription,
  setWorkLink,
  setRevisionNote,
  runAction,
}: {
  milestone: BackendOrderMilestone;
  order: BackendOrder;
  isClient: boolean;
  savingAction: string | null;
  workDescription: string;
  workLink: string;
  revisionNote: string;
  setWorkDescription: (value: string) => void;
  setWorkLink: (value: string) => void;
  setRevisionNote: (value: string) => void;
  runAction: (actionId: string, action: () => Promise<unknown>) => Promise<void>;
}) {
  const milestoneId = milestone.id;
  const latestSubmission = milestone.submissions?.[milestone.submissions.length - 1];
  const canSubmit = !isClient &&
    order.status === "IN_PROGRESS" &&
    (milestone.status === "IN_PROGRESS" || milestone.status === "REVISION_REQUESTED");

  return (
    <View style={styles.milestoneCard}>
      <View style={styles.headerRow}>
        <View style={styles.headingWrap}>
          <Text style={styles.milestoneTitle}>
            {milestone.position ?? "—"}. {milestone.title || "Milestone"}
          </Text>
          <Text style={styles.meta}>{titleCase(milestone.status)}</Text>
        </View>
        <Text style={styles.amount}>{money(milestone.amount)}</Text>
      </View>
      {!!milestone.description && (
        <Text style={styles.description}>{milestone.description}</Text>
      )}
      {latestSubmission && (
        <View style={styles.submission}>
          <Text style={styles.submissionTitle}>Latest submission · v{latestSubmission.version}</Text>
          <Text style={styles.description}>{latestSubmission.description}</Text>
          {latestSubmission.links.map((link) => (
            <Text key={link} style={styles.link}>{link}</Text>
          ))}
        </View>
      )}
      {milestoneId && isClient && order.status === "IN_PROGRESS" && milestone.status === "SUBMITTED" && (
        <View style={styles.actionForm}>
          <TextInput
            value={revisionNote}
            onChangeText={setRevisionNote}
            placeholder="Revision explanation (at least 10 characters)"
            style={styles.input}
          />
          <View style={styles.actions}>
            <Pressable
              disabled={savingAction !== null}
              style={styles.secondaryButton}
              onPress={() => void runAction(`revise-${milestoneId}`, () =>
                requestMilestoneRevision(order.id, milestoneId, revisionNote.trim()),
              )}
            >
              <Text style={styles.secondaryText}>Request revision</Text>
            </Pressable>
            <Pressable
              disabled={savingAction !== null}
              style={styles.primaryButton}
              onPress={() => void runAction(`approve-${milestoneId}`, () =>
                approveMilestone(order.id, milestoneId),
              )}
            >
              <Text style={styles.primaryText}>Approve milestone</Text>
            </Pressable>
          </View>
        </View>
      )}
      {milestoneId && canSubmit && (
        <View style={styles.actionForm}>
          <TextInput
            value={workDescription}
            onChangeText={setWorkDescription}
            placeholder="Describe the submitted work (at least 20 characters)"
            multiline
            style={[styles.input, styles.multiline]}
          />
          <TextInput
            value={workLink}
            onChangeText={setWorkLink}
            placeholder="Optional HTTP/HTTPS work link"
            autoCapitalize="none"
            keyboardType="url"
            style={styles.input}
          />
          <Pressable
            disabled={savingAction !== null}
            style={styles.primaryButton}
            onPress={() => void runAction(`submit-${milestoneId}`, () =>
              submitMilestoneWork(
                order.id,
                milestoneId,
                {
                  description: workDescription.trim(),
                  ...(workLink.trim() ? { links: [workLink.trim()] } : {}),
                },
                milestone.status === "REVISION_REQUESTED",
              ),
            )}
          >
            <Text style={styles.primaryText}>
              {milestone.status === "REVISION_REQUESTED" ? "Resubmit work" : "Submit work"}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: { padding: 24, paddingBottom: 64, maxWidth: 1080, width: "100%", alignSelf: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  backButton: { alignSelf: "flex-start", marginBottom: 16 },
  detailSubtitle: { color: "#5B6472", fontSize: 13.5, marginTop: 6, marginBottom: 24 },
  orderLayout: { flexDirection: "row", alignItems: "flex-start", gap: 32 },
  orderLayoutMobile: { flexDirection: "column", gap: 16 },
  timelineColumn: { flex: 1, minWidth: 0 },
  summaryColumn: { width: 300 },
  summaryColumnMobile: { width: "100%" },
  orderCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, marginBottom: 18, gap: 12 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 14, flexWrap: "wrap" },
  headingWrap: { flex: 1, minWidth: 220 },
  title: { color: "#10172A", fontSize: 22, fontFamily: "Manrope_800ExtraBold" },
  status: { color: "#EC1257", fontSize: 12, fontFamily: "Inter_700Bold" },
  amount: { color: "#10172A", fontSize: 17, fontFamily: "Manrope_800ExtraBold" },
  summaryTitle: { color: "#10172A", fontSize: 15, fontFamily: "Manrope_700Bold" },
  summaryStatus: { alignSelf: "flex-start", backgroundColor: "#FDE8EF", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 },
  summaryCaption: { color: "#93A0B4", fontSize: 11.5, marginTop: -8 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#E7E9F1" },
  summaryLabel: { color: "#5B6472", fontSize: 12.5 },
  summaryValue: { color: "#10172A", fontFamily: "Inter_600SemiBold", fontSize: 12, maxWidth: 150 },
  summaryNote: { color: "#5B6472", fontSize: 12, lineHeight: 18, marginTop: 4 },
  meta: { color: "#5B6472", fontSize: 12.5, marginTop: 5 },
  section: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, gap: 12 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { color: "#10172A", fontSize: 18, fontFamily: "Manrope_700Bold" },
  progressSummary: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 12 },
  milestoneCard: { borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 12, padding: 16, marginTop: 8 },
  milestoneTitle: { color: "#10172A", fontSize: 15, fontFamily: "Manrope_700Bold" },
  description: { color: "#5B6472", fontSize: 13.5, lineHeight: 20, marginTop: 8 },
  submission: { backgroundColor: "#F6F7FB", borderRadius: 10, padding: 12, marginTop: 12 },
  submissionTitle: { color: "#10172A", fontSize: 13, fontFamily: "Inter_700Bold" },
  actionForm: { gap: 10, marginTop: 14 },
  input: { borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 11, color: "#10172A", backgroundColor: "#FFFFFF", fontSize: 14 },
  multiline: { minHeight: 100, textAlignVertical: "top" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  primaryButton: { backgroundColor: "#EC1257", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 9, alignSelf: "flex-start", marginTop: 8 },
  primaryText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 13 },
  secondaryButton: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 9, alignSelf: "flex-start", marginTop: 8 },
  secondaryText: { color: "#10172A", fontFamily: "Inter_600SemiBold", fontSize: 13 },
  muted: { color: "#5B6472", fontSize: 13.5 },
  notice: { backgroundColor: "#FEF3C7", borderRadius: 10, padding: 14, gap: 4 },
  noticeTitle: { color: "#92400E", fontFamily: "Inter_700Bold" },
  error: { color: "#B42318", fontSize: 13, marginBottom: 12 },
  link: { color: "#EC1257", fontFamily: "Inter_700Bold", marginTop: 10 },
  successBanner: { backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#BBF7D0", borderRadius: 10, padding: 14, marginBottom: 14 },
  successBannerText: { color: "#166534", fontSize: 13.5, fontFamily: "Inter_600SemiBold" },
  startCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, gap: 12, marginBottom: 18 },
  agreementList: { gap: 8, marginTop: 4 },
  agreementRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#F6F7FB", flexWrap: "wrap" },
  agreementParty: { color: "#10172A", fontSize: 13, fontFamily: "Inter_700Bold" },
  agreementState: { color: "#5B6472", fontSize: 12.5, fontFamily: "Inter_500Medium" },
  agreedText: { color: "#166534", fontFamily: "Inter_700Bold" },
  agreedNotice: { backgroundColor: "#F0FDF4", borderRadius: 10, padding: 12 },
  agreedNoticeText: { color: "#166534", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  disabledButton: { opacity: 0.6 },
  txSection: { marginTop: 18 },
  txRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F6F7FB" },
  txInfo: { flex: 1, minWidth: 0 },
  txTitle: { color: "#10172A", fontSize: 14, fontFamily: "Manrope_700Bold" },
  txDesc: { color: "#5B6472", fontSize: 12, marginTop: 4, lineHeight: 17 },
  txAmount: { color: "#10172A", fontSize: 15, fontFamily: "Manrope_800ExtraBold" },
});
