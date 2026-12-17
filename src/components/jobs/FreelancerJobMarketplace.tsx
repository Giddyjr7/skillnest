import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { browseJobs, ApiError, SessionExpiredError } from "../../services/api";
import type {
  BrowseJob,
  BrowseJobsQuery,
  JobRemotePreference,
} from "../../services/apiTypes";
import { CATEGORY_LABELS } from "../../constants/categories";
import { useUser } from "../../context/UserContext";

const PAGE_SIZE = 5;
const MONEY_PATTERN = /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/;
const REMOTE_OPTIONS: { value: JobRemotePreference | ""; label: string }[] = [
  { value: "", label: "Any" },
  { value: "REMOTE", label: "Remote" },
  { value: "ON_SITE", label: "On-site" },
  { value: "EITHER", label: "Either" },
];

function remoteLabel(value: JobRemotePreference): string {
  switch (value) {
    case "REMOTE":
      return "Remote";
    case "ON_SITE":
      return "On-site";
    case "EITHER":
      return "Remote or on-site";
  }
}

function experienceLabel(value: BrowseJob["experienceLevel"]): string {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatBudget(value: string): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      }).format(amount)
    : `$${value}`;
}

function postedDate(job: BrowseJob): string {
  const date = job.publishedAt ?? job.createdAt;
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "Recently posted"
    : `Posted ${parsed.toLocaleDateString()}`;
}

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Could not load jobs. Please try again.";
}

function parseSkills(value: string): string[] {
  return [...new Set(value.split(",").map((skill) => skill.trim()).filter(Boolean))];
}

export function FreelancerJobMarketplace() {
  const router = useRouter();
  const { user, logout } = useUser();
  const [category, setCategory] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [budgetMinInput, setBudgetMinInput] = useState("");
  const [budgetMaxInput, setBudgetMaxInput] = useState("");
  const [remotePreference, setRemotePreference] =
    useState<JobRemotePreference | "">("");
  const [locationInput, setLocationInput] = useState("");
  const [filterError, setFilterError] = useState<string | null>(null);

  const [appliedFilters, setAppliedFilters] = useState<BrowseJobsQuery>({});
  const [jobs, setJobs] = useState<BrowseJob[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<BrowseJob | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const requestVersion = useRef(0);
  const loadingMoreRef = useRef(false);

  const filters = useMemo(() => appliedFilters, [appliedFilters]);

  const applyFilters = () => {
    const min = budgetMinInput.trim();
    const max = budgetMaxInput.trim();
    const skills = parseSkills(skillsInput);
    const location = locationInput.trim();

    if ((min && !MONEY_PATTERN.test(min)) || (max && !MONEY_PATTERN.test(max))) {
      setFilterError("Enter budgets with up to two decimal places.");
      return;
    }
    if (min && max && Number(min) > Number(max)) {
      setFilterError("Minimum budget cannot exceed maximum budget.");
      return;
    }
    if (skills.length > 30) {
      setFilterError("Enter no more than 30 skills.");
      return;
    }
    if (location.length > 160) {
      setFilterError("Location must be 160 characters or fewer.");
      return;
    }

    setFilterError(null);
    setAppliedFilters({
      ...(category ? { category } : {}),
      ...(skills.length ? { requiredSkills: skills } : {}),
      ...(min ? { budgetMin: min } : {}),
      ...(max ? { budgetMax: max } : {}),
      ...(remotePreference ? { remotePreference } : {}),
      ...(location ? { location } : {}),
    });
  };

  const clearFilters = () => {
    setCategory("");
    setSkillsInput("");
    setBudgetMinInput("");
    setBudgetMaxInput("");
    setRemotePreference("");
    setLocationInput("");
    setFilterError(null);
    setAppliedFilters({});
  };

  useEffect(() => {
    if (user.role !== "FREELANCER") return;

    const version = ++requestVersion.current;
    let active = true;
    setLoading(true);
    setLoadingMore(false);
    loadingMoreRef.current = false;
    setError(null);
    setLoadMoreError(null);
    setJobs([]);
    setPagination({
      page: 1,
      pageSize: PAGE_SIZE,
      totalItems: 0,
      totalPages: 0,
    });

    void browseJobs({ ...filters, page: 1, pageSize: PAGE_SIZE })
      .then((response) => {
        if (!active || version !== requestVersion.current) return;
        setJobs(response.items);
        setPagination(response.pagination);
      })
      .catch(async (requestError: unknown) => {
        if (!active || version !== requestVersion.current) return;
        if (requestError instanceof SessionExpiredError) {
          await logout();
          return;
        }
        setError(errorText(requestError));
      })
      .finally(() => {
        if (active && version === requestVersion.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, logout, retryKey, user.role]);

  const loadMore = useCallback(async () => {
    if (
      user.role !== "FREELANCER" ||
      loadingMoreRef.current ||
      pagination.page >= pagination.totalPages
    ) {
      return;
    }

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);
    const version = requestVersion.current;

    try {
      const response = await browseJobs({
        ...filters,
        page: pagination.page + 1,
        pageSize: PAGE_SIZE,
      });
      if (version !== requestVersion.current) return;

      setJobs((previous) => {
        const seen = new Set(previous.map((job) => job.id));
        return [
          ...previous,
          ...response.items.filter((job) => !seen.has(job.id)),
        ];
      });
      setPagination(response.pagination);
    } catch (requestError) {
      if (version !== requestVersion.current) return;
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setLoadMoreError(errorText(requestError));
    } finally {
      if (version === requestVersion.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [filters, logout, pagination.page, pagination.totalPages, user.role]);

  if (user.role !== "FREELANCER") return null;

  return (
    <ScrollView
      className="flex-1 bg-bg-alt"
      contentContainerStyle={{ paddingBottom: 64 }}
      keyboardShouldPersistTaps="handled"
    >
      <View className="px-6 py-9 max-w-[1180px] w-full self-center">
        <View style={styles.header}>
          <Text style={styles.title}>Find Work</Text>
          <Text style={styles.subtitle}>
            Browse open opportunities posted by SkillNest clients.
          </Text>
        </View>

        <View style={styles.filterPanel}>
          <Text style={styles.sectionTitle}>Filter jobs</Text>

          <Text style={styles.label}>Category</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <FilterChip
              label="All"
              selected={!category}
              onPress={() => setCategory("")}
            />
            {CATEGORY_LABELS.map((label) => (
              <FilterChip
                key={label}
                label={label}
                selected={category === label}
                onPress={() => setCategory(category === label ? "" : label)}
              />
            ))}
          </ScrollView>

          <Text style={styles.label}>Skills (comma-separated)</Text>
          <TextInput
            value={skillsInput}
            onChangeText={setSkillsInput}
            placeholder="e.g. React, TypeScript"
            placeholderTextColor="#93A0B4"
            style={styles.input}
            autoCapitalize="none"
          />

          <View style={styles.twoColumns}>
            <View style={styles.column}>
              <Text style={styles.label}>Minimum budget</Text>
              <TextInput
                value={budgetMinInput}
                onChangeText={setBudgetMinInput}
                placeholder="$0.00"
                placeholderTextColor="#93A0B4"
                style={styles.input}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.column}>
              <Text style={styles.label}>Maximum budget</Text>
              <TextInput
                value={budgetMaxInput}
                onChangeText={setBudgetMaxInput}
                placeholder="$10,000.00"
                placeholderTextColor="#93A0B4"
                style={styles.input}
                keyboardType="decimal-pad"
              />
            </View>
          </View>

          <Text style={styles.label}>Work location</Text>
          <View style={styles.chipRow}>
            {REMOTE_OPTIONS.map((option) => (
              <FilterChip
                key={option.value || "any"}
                label={option.label}
                selected={remotePreference === option.value}
                onPress={() => setRemotePreference(option.value)}
              />
            ))}
          </View>

          <Text style={styles.label}>Location</Text>
          <TextInput
            value={locationInput}
            onChangeText={setLocationInput}
            placeholder="City, region, or country"
            placeholderTextColor="#93A0B4"
            style={styles.input}
          />

          {filterError && <Text style={styles.errorText}>{filterError}</Text>}
          <View style={styles.filterActions}>
            <Pressable
              accessibilityRole="button"
              onPress={clearFilters}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Clear</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={applyFilters}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Apply filters</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.resultsHeader}>
          <Text style={styles.sectionTitle}>Open jobs</Text>
          {!loading && !error && (
            <Text style={styles.resultCount}>
              {pagination.totalItems} found
            </Text>
          )}
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color="#EC1257" />
            <Text style={styles.stateText}>Loading open jobs…</Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Couldn’t load jobs</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setRetryKey((value) => value + 1)}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : jobs.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No open jobs found</Text>
            <Text style={styles.stateText}>
              Try changing your filters or check back later.
            </Text>
          </View>
        ) : (
          <View style={styles.jobList}>
            {jobs.map((job) => (
              <Pressable
                accessibilityRole="button"
                key={job.id}
                onPress={() => setSelectedJob(job)}
                style={styles.jobCard}
              >
                <View style={styles.cardTopRow}>
                  <Text style={styles.categoryBadge}>{job.category}</Text>
                  <Text style={styles.dateText}>{postedDate(job)}</Text>
                </View>
                <Text style={styles.jobTitle}>{job.title}</Text>
                <Text style={styles.jobDescription} numberOfLines={4}>
                  {job.description}
                </Text>
                <Text style={styles.metaText}>
                  {experienceLabel(job.experienceLevel)} ·{" "}
                  {remoteLabel(job.remotePreference)}
                  {job.locationPreference
                    ? ` · ${job.locationPreference}`
                    : ""}
                </Text>
                {job.requiredSkills.length > 0 && (
                  <Text style={styles.skillsText} numberOfLines={2}>
                    {job.requiredSkills.join(" · ")}
                  </Text>
                )}
                <View style={styles.cardFooter}>
                  <Text style={styles.clientText}>
                    {job.client.clientProfile?.displayName || "SkillNest client"}
                  </Text>
                  <Text style={styles.budgetText}>
                    {formatBudget(job.budget)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {!loading && !error && pagination.page < pagination.totalPages && (
          <View style={styles.loadMoreContainer}>
            {loadMoreError && (
              <Text style={styles.errorText}>{loadMoreError}</Text>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={loadingMore}
              onPress={() => void loadMore()}
              style={[styles.secondaryButton, loadingMore && styles.disabled]}
            >
              {loadingMore ? (
                <ActivityIndicator color="#10172A" />
              ) : (
                <Text style={styles.secondaryButtonText}>
                  {loadMoreError ? "Retry loading more" : "Load more"}
                </Text>
              )}
            </Pressable>
          </View>
        )}
      </View>

      <Modal
        visible={selectedJob !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedJob(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityLabel="Close job details"
            onPress={() => setSelectedJob(null)}
            style={StyleSheet.absoluteFill}
          />
          {selectedJob && (
            <View style={styles.modalCard}>
              <ScrollView>
                <Text style={styles.categoryBadge}>{selectedJob.category}</Text>
                <Text style={styles.modalTitle}>{selectedJob.title}</Text>
                <Text style={styles.metaText}>
                  {postedDate(selectedJob)} ·{" "}
                  {remoteLabel(selectedJob.remotePreference)}
                  {selectedJob.locationPreference
                    ? ` · ${selectedJob.locationPreference}`
                    : ""}
                </Text>
                <Text style={styles.modalDescription}>
                  {selectedJob.description}
                </Text>
                <Text style={styles.modalSectionTitle}>Skills</Text>
                <Text style={styles.modalDescription}>
                  {selectedJob.requiredSkills.length
                    ? selectedJob.requiredSkills.join(" · ")
                    : "No specific skills listed"}
                </Text>
                <Text style={styles.modalSectionTitle}>Budget</Text>
                <Text style={styles.modalDescription}>
                  {formatBudget(selectedJob.budget)}
                </Text>
                <Text style={styles.modalSectionTitle}>Timeline</Text>
                <Text style={styles.modalDescription}>
                  {selectedJob.timeline}
                </Text>
                <Text style={styles.modalSectionTitle}>Milestones</Text>
                {selectedJob.milestones.map((milestone) => (
                  <View key={milestone.id} style={styles.milestoneRow}>
                    <Text style={styles.metaText}>{milestone.title}</Text>
                    <Text style={styles.metaText}>
                      {formatBudget(milestone.amount)}
                    </Text>
                  </View>
                ))}
                <View style={styles.modalActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setSelectedJob(null)}
                    style={[styles.secondaryButton, styles.modalActionButton]}
                  >
                    <Text style={styles.secondaryButtonText}>Close</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      const jobId = selectedJob.id;
                      setSelectedJob(null);
                      router.push(`/jobs/${jobId}` as never);
                    }}
                    style={[styles.primaryButton, styles.modalActionButton]}
                  >
                    <Text style={styles.primaryButtonText}>
                      View & Submit Proposal
                    </Text>
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </ScrollView>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selectedChip]}
    >
      <Text style={[styles.chipText, selected && styles.selectedChipText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontFamily: "Manrope_800ExtraBold",
    color: "#10172A",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14.5,
    color: "#5B6472",
    fontFamily: "Inter_400Regular",
  },
  filterPanel: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
    marginBottom: 28,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: "Manrope_700Bold",
    color: "#10172A",
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: "#5B6472",
    marginTop: 4,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F6F7FB",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 20,
  },
  selectedChip: {
    backgroundColor: "#FDE8EF",
    borderColor: "#EC1257",
  },
  chipText: {
    color: "#5B6472",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  selectedChipText: {
    color: "#C10E48",
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: "#10172A",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  twoColumns: {
    flexDirection: "row",
    gap: 12,
  },
  column: {
    flex: 1,
    gap: 8,
  },
  filterActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  primaryButton: {
    minHeight: 42,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EC1257",
    borderRadius: 9,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontFamily: "Inter_700Bold",
    fontSize: 13,
  },
  secondaryButton: {
    minHeight: 42,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6F7FB",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 9,
  },
  secondaryButtonText: {
    color: "#10172A",
    fontFamily: "Inter_700Bold",
    fontSize: 13,
  },
  resultsHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  resultCount: {
    fontSize: 12,
    color: "#93A0B4",
    fontFamily: "Inter_500Medium",
  },
  jobList: {
    gap: 14,
  },
  jobCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
    padding: 20,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  categoryBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FDE8EF",
    color: "#C10E48",
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: "hidden",
    borderRadius: 20,
    fontSize: 11,
    fontFamily: "Inter_700Bold",
  },
  dateText: {
    color: "#93A0B4",
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  jobTitle: {
    color: "#10172A",
    fontSize: 17,
    fontFamily: "Manrope_700Bold",
    marginBottom: 7,
  },
  jobDescription: {
    color: "#5B6472",
    fontSize: 13,
    lineHeight: 19,
    fontFamily: "Inter_400Regular",
    marginBottom: 10,
  },
  metaText: {
    color: "#5B6472",
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "Inter_400Regular",
  },
  skillsText: {
    color: "#5B6472",
    fontSize: 12,
    lineHeight: 18,
    fontFamily: "Inter_500Medium",
    marginTop: 7,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E7E9F1",
  },
  clientText: {
    color: "#5B6472",
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  budgetText: {
    color: "#10172A",
    fontSize: 17,
    fontFamily: "Manrope_800ExtraBold",
  },
  stateCard: {
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 32,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E9F1",
    borderRadius: 14,
  },
  stateTitle: {
    color: "#10172A",
    fontSize: 16,
    fontFamily: "Manrope_700Bold",
    textAlign: "center",
  },
  stateText: {
    color: "#5B6472",
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  errorText: {
    color: "#B42318",
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  loadMoreContainer: {
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  disabled: {
    opacity: 0.6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(16, 23, 42, 0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 640,
    maxHeight: "85%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 22,
  },
  modalTitle: {
    color: "#10172A",
    fontSize: 22,
    fontFamily: "Manrope_800ExtraBold",
    marginTop: 12,
    marginBottom: 8,
  },
  modalDescription: {
    color: "#5B6472",
    fontSize: 13,
    lineHeight: 20,
    fontFamily: "Inter_400Regular",
    marginTop: 8,
  },
  modalSectionTitle: {
    color: "#10172A",
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    marginTop: 18,
  },
  milestoneRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#E7E9F1",
  },
  modalActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 22,
  },
  modalActionButton: {
    flex: 1,
    minWidth: 140,
  },
});
