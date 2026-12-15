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
  approveMilestone,
  completeOrder,
  getOrder,
  requestMilestoneRevision,
  SessionExpiredError,
  submitMilestoneWork,
} from "../../../src/services/api";
import type { BackendOrder, BackendOrderMilestone } from "../../../src/services/apiTypes";
import { ApiError } from "../../../src/services/api";
import { useUser } from "../../../src/context/UserContext";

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
  const [workDescriptions, setWorkDescriptions] = useState<Record<string, string>>({});
  const [revisionNotes, setRevisionNotes] = useState<Record<string, string>>({});
  const [workLinks, setWorkLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setOrder(await getOrder(id));
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(message(requestError));
    } finally {
      setLoading(false);
    }
  }, [id, logout]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder, retryKey]);

  const runAction = async (actionId: string, action: () => Promise<unknown>) => {
    setSavingAction(actionId);
    setError(null);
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

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.push("/orders")} style={styles.backButton}>
        <Text style={styles.link}>← My Orders</Text>
      </Pressable>
      {error && <Text style={styles.error}>{error}</Text>}

      <Text style={styles.title}>{order.job.title}</Text>
      <Text style={styles.detailSubtitle}>
        {order.job.category} · Order {order.id} · Created{" "}
        {new Date(order.createdAt).toLocaleDateString()}
      </Text>

      <View style={[styles.orderLayout, width < 900 && styles.orderLayoutMobile]}>
        <View style={styles.timelineColumn}>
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
        </View>

        <View
          style={[
            styles.summaryColumn,
            width < 900 && styles.summaryColumnMobile,
          ]}
        >
          <View style={styles.orderCard}>
            <Text style={styles.summaryTitle}>Order Summary</Text>
            <View style={styles.summaryStatus}>
              <Text style={styles.status}>{titleCase(order.status)}</Text>
            </View>
            <Text style={styles.amount}>{money(order.proposal.bidAmount)}</Text>
            <Text style={styles.summaryCaption}>Agreed project total</Text>
            <SummaryRow label="Order ID" value={order.id} />
            <SummaryRow label="Milestones" value={String(order.milestones.length)} />
            <SummaryRow
              label={isClient ? "Freelancer" : "Client"}
              value={counterpartName || "SkillNest member"}
            />
            {order.status === "AWAITING_FUNDING" && (
              <View style={styles.notice}>
                <Text style={styles.noticeTitle}>Awaiting funding</Text>
                <Text style={styles.muted}>
                  The existing payment API is simulated and is not connected to this screen.
                </Text>
              </View>
            )}
            {order.status === "IN_PROGRESS" && (
              <Text style={styles.summaryNote}>
                Start agreements: client {order.clientStartAgreedAt ? "recorded" : "not recorded"} ·
                freelancer {order.freelancerStartAgreedAt ? "recorded" : "not recorded"}
              </Text>
            )}
          </View>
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
});
