import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  acceptProposal,
  closeJob,
  getJob,
  listJobProposals,
  listMyOrders,
  listMyProposals,
  publishJob,
  rejectProposal,
  SessionExpiredError,
  submitProposal,
  withdrawProposal,
} from "../../../src/services/api";
import type { BackendJob, BackendProposal } from "../../../src/services/apiTypes";
import { ApiError } from "../../../src/services/api";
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
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : "The request could not be completed.";
}

export default function JobDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, logout } = useUser();
  const [job, setJob] = useState<BackendJob | null>(null);
  const [proposals, setProposals] = useState<BackendProposal[]>([]);
  const [myProposal, setMyProposal] = useState<BackendProposal | null>(null);
  const [linkedOrderId, setLinkedOrderId] = useState<string | null>(null);
  const [proposalTotal, setProposalTotal] = useState(0);
  const [proposalPage, setProposalPage] = useState(1);
  const [proposalPages, setProposalPages] = useState(0);
  const [coverLetter, setCoverLetter] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [deliveryDays, setDeliveryDays] = useState("14");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const loadedJob = await getJob(id);
      setJob(loadedJob);
      if (user.role === "CLIENT") {
        const response = await listJobProposals(id, { page: proposalPage, pageSize: 20 });
        setProposals(response.items);
        setProposalTotal(response.pagination.totalItems);
        setProposalPages(response.pagination.totalPages);
        if (loadedJob.status === "IN_PROGRESS" || loadedJob.status === "COMPLETED") {
          const ordersRes = await listMyOrders({ page: 1, pageSize: 100 });
          const matchedOrder = ordersRes.items.find((o) => o.jobId === loadedJob.id);
          setLinkedOrderId(matchedOrder?.id ?? null);
        } else {
          setLinkedOrderId(null);
        }
      } else {
        const firstPage = await listMyProposals({ page: 1, pageSize: 100 });
        let ownProposal = firstPage.items.find((proposal) => proposal.jobId === id) ?? null;
        for (
          let currentPage = 2;
          !ownProposal && currentPage <= firstPage.pagination.totalPages;
          currentPage += 1
        ) {
          const response = await listMyProposals({ page: currentPage, pageSize: 100 });
          ownProposal = response.items.find((proposal) => proposal.jobId === id) ?? null;
        }
        setMyProposal(ownProposal);
        if (ownProposal?.status === "ACCEPTED") {
          const ordersRes = await listMyOrders({ page: 1, pageSize: 100 });
          const matchedOrder = ordersRes.items.find((o) => o.proposal.id === ownProposal.id);
          setLinkedOrderId(matchedOrder?.id ?? null);
        } else {
          setLinkedOrderId(null);
        }
      }
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [id, logout, proposalPage, user.role]);

  useEffect(() => {
    void load();
  }, [load, retryKey]);

  const runAction = async (action: () => Promise<unknown>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitProposal = () => {
    const parsedAmount = Number(bidAmount);
    const parsedDays = Number(deliveryDays);
    if (coverLetter.trim().length < 20) {
      setError("Your proposal must contain at least 20 characters.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid bid amount greater than zero.");
      return;
    }
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
      setError("Delivery time must be between 1 and 3650 days.");
      return;
    }
    void runAction(() =>
      submitProposal(id, {
        coverLetter: coverLetter.trim(),
        bidAmount: parsedAmount.toFixed(2),
        estimatedDeliveryDays: parsedDays,
      }),
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#EC1257" />
        <Text style={styles.muted}>Loading job details…</Text>
      </View>
    );
  }

  if (error && !job) {
    return (
      <View style={styles.center}>
        <Text style={styles.heading}>Could not load this job</Text>
        <Text style={styles.muted}>{error}</Text>
        <Pressable style={styles.primaryButton} onPress={() => setRetryKey((key) => key + 1)}>
          <Text style={styles.primaryButtonText}>Retry</Text>
        </Pressable>
        <Pressable onPress={() => router.replace("/jobs")}>
          <Text style={styles.link}>Back to jobs</Text>
        </Pressable>
      </View>
    );
  }

  if (!job) return null;
  const isClient = user.role === "CLIENT";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Pressable onPress={() => router.push("/jobs")} style={styles.backButton}>
        <Text style={styles.link}>{isClient ? "← My Jobs" : "← Find Work"}</Text>
      </Pressable>

      <View style={styles.jobCard}>
        <View style={styles.headerRow}>
          <View style={styles.jobHeading}>
            <Text style={styles.category}>{job.category} · {titleCase(job.experienceLevel)}</Text>
            <Text style={styles.heading}>{job.title}</Text>
          </View>
          <Text style={styles.budget}>{money(job.budget)}</Text>
        </View>
        <Text style={styles.description}>{job.description}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{titleCase(job.remotePreference)}</Text>
          {job.locationPreference && <Text style={styles.meta}>{job.locationPreference}</Text>}
          <Text style={styles.meta}>{job.timeline}</Text>
        </View>
        <View style={styles.skillsRow}>
          {job.requiredSkills.map((skill) => (
            <Text key={skill} style={styles.skill}>{skill}</Text>
          ))}
        </View>
        <Text style={styles.meta}>Status: {titleCase(job.status)}</Text>
        {job.milestones.length > 0 && (
          <View style={styles.milestonesBox}>
            <Text style={styles.milestonesTitle}>
              Milestones ({job.milestones.length})
            </Text>
            {job.milestones
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((milestone) => (
                <View key={milestone.id} style={styles.milestoneRow}>
                  <View style={styles.milestoneInfo}>
                    <Text style={styles.milestoneName}>
                      {milestone.position}. {milestone.title}
                    </Text>
                    {!!milestone.description && (
                      <Text style={styles.milestoneDesc}>
                        {milestone.description}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.milestoneAmount}>
                    {money(milestone.amount)}
                  </Text>
                </View>
              ))}
          </View>
        )}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {isClient ? (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Proposals ({proposalTotal})</Text>
            <View style={styles.headerActions}>
              {job.status === "DRAFT" && (
                <Pressable
                  disabled={saving}
                  style={styles.secondaryButton}
                  onPress={() => void runAction(async () => {
                    await publishJob(job.id);
                  })}
                >
                  <Text style={styles.secondaryButtonText}>Publish job</Text>
                </Pressable>
              )}
              {job.status === "OPEN" && (
                <Pressable
                  disabled={saving}
                  style={styles.secondaryButton}
                  onPress={() => void runAction(async () => {
                    await closeJob(job.id);
                  })}
                >
                  <Text style={styles.secondaryButtonText}>Close job</Text>
                </Pressable>
              )}
            </View>
          </View>
          {proposals.length === 0 ? (
            <Text style={styles.muted}>No proposals have been submitted yet.</Text>
          ) : proposals.map((proposal) => (
            <View key={proposal.id} style={styles.proposalCard}>
              <View style={styles.headerRow}>
                <Text style={styles.proposalName}>
                  {proposal.freelancer?.freelancerProfile?.displayName || "Freelancer"}
                </Text>
                <Text style={styles.budget}>{money(proposal.bidAmount)}</Text>
              </View>
              <Text style={styles.description}>{proposal.coverLetter}</Text>
              <Text style={styles.meta}>
                {proposal.estimatedDeliveryDays} day delivery · {titleCase(proposal.status)}
              </Text>
              {proposal.status === "ACCEPTED" && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.primaryButton}
                  onPress={() =>
                    router.push(
                      (linkedOrderId ? `/orders/${linkedOrderId}` : "/orders") as never,
                    )
                  }
                >
                  <Text style={styles.primaryButtonText}>View Order</Text>
                </Pressable>
              )}
              {proposal.status === "PENDING" && job.status === "OPEN" && (
                <View style={styles.actions}>
                  <Pressable
                    disabled={saving}
                    style={styles.secondaryButton}
                    onPress={() => void runAction(() => rejectProposal(proposal.id))}
                  >
                    <Text style={styles.secondaryButtonText}>Reject</Text>
                  </Pressable>
                  <Pressable
                    disabled={saving}
                    style={styles.primaryButton}
                    onPress={() => void runAction(async () => {
                      const result = await acceptProposal(proposal.id);
                      router.push(`/orders/${result.order.id}` as any);
                    })}
                  >
                    <Text style={styles.primaryButtonText}>Accept proposal</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))}
          {proposalPages > 1 && (
            <View style={styles.pagination}>
              <Pressable
                disabled={proposalPage <= 1 || saving}
                onPress={() => setProposalPage((page) => page - 1)}
              >
                <Text style={styles.link}>Previous</Text>
              </Pressable>
              <Text style={styles.meta}>Page {proposalPage} of {proposalPages}</Text>
              <Pressable
                disabled={proposalPage >= proposalPages || saving}
                onPress={() => setProposalPage((page) => page + 1)}
              >
                <Text style={styles.link}>Next</Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Submit a proposal</Text>
          {myProposal ? (
            <View style={styles.proposalCard}>
              <Text style={styles.proposalName}>Your proposal · {titleCase(myProposal.status)}</Text>
              <Text style={styles.description}>{myProposal.coverLetter}</Text>
              <Text style={styles.meta}>
                {money(myProposal.bidAmount)} · {myProposal.estimatedDeliveryDays} days
              </Text>
              {myProposal.status === "PENDING" && (
                <Pressable
                  disabled={saving}
                  style={styles.secondaryButton}
                  onPress={() => void runAction(() => withdrawProposal(myProposal.id))}
                >
                  <Text style={styles.secondaryButtonText}>Withdraw proposal</Text>
                </Pressable>
              )}
              {myProposal.status === "ACCEPTED" && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.primaryButton}
                  onPress={() =>
                    router.push(
                      (linkedOrderId ? `/orders/${linkedOrderId}` : "/orders") as never,
                    )
                  }
                >
                  <Text style={styles.primaryButtonText}>View Order</Text>
                </Pressable>
              )}
            </View>
          ) : job.status !== "OPEN" ? (
            <Text style={styles.muted}>
              This job is {titleCase(job.status).toLowerCase()} and is not accepting proposals.
            </Text>
          ) : (
            <>
              <TextInput
                value={coverLetter}
                onChangeText={setCoverLetter}
                placeholder="Explain how you would deliver this work (at least 20 characters)."
                multiline
                style={[styles.input, styles.multiline]}
              />
              <View style={styles.formRow}>
                <TextInput
                  value={bidAmount}
                  onChangeText={setBidAmount}
                  placeholder="Your bid"
                  keyboardType="decimal-pad"
                  style={[styles.input, styles.formInput]}
                />
                <TextInput
                  value={deliveryDays}
                  onChangeText={setDeliveryDays}
                  placeholder="Delivery days"
                  keyboardType="number-pad"
                  style={[styles.input, styles.formInput]}
                />
              </View>
              <Pressable
                disabled={saving}
                style={styles.primaryButton}
                onPress={handleSubmitProposal}
              >
                <Text style={styles.primaryButtonText}>
                  {saving ? "Submitting…" : "Submit proposal"}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: { padding: 24, paddingBottom: 64, maxWidth: 1180, width: "100%", alignSelf: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  backButton: { alignSelf: "flex-start", marginBottom: 16 },
  jobCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, marginBottom: 22 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" },
  jobHeading: { flex: 1, minWidth: 240 },
  category: { color: "#EC1257", fontSize: 12, fontFamily: "Inter_700Bold", marginBottom: 6 },
  heading: { color: "#10172A", fontSize: 22, fontFamily: "Manrope_800ExtraBold" },
  budget: { color: "#10172A", fontSize: 18, fontFamily: "Manrope_800ExtraBold" },
  description: { color: "#5B6472", fontSize: 14, lineHeight: 21, marginTop: 14 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 14 },
  meta: { color: "#5B6472", fontSize: 12.5, fontFamily: "Inter_500Medium", marginTop: 10 },
  skillsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  skill: { backgroundColor: "#F6F7FB", color: "#10172A", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, fontSize: 12 },
  section: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 22, marginBottom: 18, gap: 12 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" },
  sectionTitle: { color: "#10172A", fontSize: 18, fontFamily: "Manrope_700Bold" },
  headerActions: { flexDirection: "row", gap: 8 },
  proposalCard: { borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 12, padding: 16, marginTop: 10 },
  proposalName: { color: "#10172A", fontFamily: "Manrope_700Bold", fontSize: 15 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  primaryButton: { backgroundColor: "#EC1257", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 9, alignSelf: "flex-start", marginTop: 14 },
  primaryButtonText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 13 },
  secondaryButton: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 9, alignSelf: "flex-start", marginTop: 12 },
  secondaryButtonText: { color: "#10172A", fontFamily: "Inter_600SemiBold", fontSize: 13 },
  input: { borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 11, color: "#10172A", backgroundColor: "#FFFFFF", fontSize: 14 },
  multiline: { minHeight: 130, textAlignVertical: "top" },
  formRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  formInput: { flex: 1, minWidth: 150 },
  pagination: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 22, marginTop: 16 },
  muted: { color: "#5B6472", fontSize: 14, textAlign: "center" },
  error: { color: "#B42318", fontSize: 13, marginBottom: 12 },
  link: { color: "#EC1257", fontFamily: "Inter_700Bold" },
  milestonesBox: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#E7E9F1",
    gap: 8,
  },
  milestonesTitle: {
    color: "#10172A",
    fontSize: 14,
    fontFamily: "Manrope_700Bold",
  },
  milestoneRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#F6F7FB",
  },
  milestoneInfo: { flex: 1, minWidth: 0 },
  milestoneName: {
    color: "#10172A",
    fontSize: 13.5,
    fontFamily: "Inter_600SemiBold",
  },
  milestoneDesc: {
    color: "#5B6472",
    fontSize: 12,
    marginTop: 2,
  },
  milestoneAmount: {
    color: "#10172A",
    fontSize: 13.5,
    fontFamily: "Manrope_700Bold",
  },
});
