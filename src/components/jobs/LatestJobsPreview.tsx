import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ApiError, browseJobs, SessionExpiredError } from "../../services/api";
import type { BrowseJob } from "../../services/apiTypes";
import { useUser } from "../../context/UserContext";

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

function jobLocation(job: BrowseJob): string {
  const remote =
    job.remotePreference === "REMOTE"
      ? "Remote"
      : job.remotePreference === "ON_SITE"
        ? "On-site"
        : "Remote or on-site";
  return job.locationPreference ? `${remote} · ${job.locationPreference}` : remote;
}

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Could not load the latest jobs.";
}

export function LatestJobsPreview() {
  const router = useRouter();
  const { user, logout } = useUser();
  const [jobs, setJobs] = useState<BrowseJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (user.role !== "FREELANCER") return;
    let active = true;
    setLoading(true);
    setError(null);

    void browseJobs({ page: 1, pageSize: 3 })
      .then((response) => {
        if (active) setJobs(response.items);
      })
      .catch(async (requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof SessionExpiredError) {
          await logout();
          return;
        }
        setError(errorText(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [logout, retryKey, user.role]);

  if (user.role !== "FREELANCER") return null;

  return (
    <View className="mb-12">
      <View className="flex-row justify-between items-baseline mb-5">
        <Text className="font-manrope-extraBold text-[21px] text-ink">
          Latest Jobs
        </Text>
        <Pressable onPress={() => router.push("/(app)/jobs")}>
          <Text className="font-inter-bold text-[13.5px] text-pink">
            View all →
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View className="flex-row items-center gap-3 bg-white border border-border rounded-[16px] p-5">
          <ActivityIndicator color="#EC1257" />
          <Text className="text-[13px] text-gray-body">Loading open jobs…</Text>
        </View>
      ) : error ? (
        <View className="bg-white border border-border rounded-[16px] p-5 gap-3">
          <Text className="text-[13px] text-gray-body">{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setRetryKey((value) => value + 1)}
          >
            <Text className="font-inter-bold text-[13px] text-pink">Retry</Text>
          </Pressable>
        </View>
      ) : jobs.length === 0 ? (
        <View className="bg-white border border-border rounded-[16px] p-5">
          <Text className="text-[13px] text-gray-body">
            No open jobs are available right now.
          </Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 20 }}
        >
          {jobs.map((job) => (
            <Pressable
              accessibilityRole="button"
              key={job.id}
              onPress={() => router.push(`/jobs/${job.id}` as never)}
              className="bg-white border border-border rounded-[16px] p-[22px] w-[280px]"
            >
              <View className="self-start bg-pink-tint px-2.5 py-1 rounded-full mb-3">
                <Text className="text-pink-dark text-[11px] font-inter-bold">
                  {job.category}
                </Text>
              </View>
              <Text
                className="font-manrope-bold text-[16px] text-ink mb-2"
                numberOfLines={2}
              >
                {job.title}
              </Text>
              <Text className="text-[12.5px] text-gray-body mb-4">
                {jobLocation(job)}
              </Text>
              <View className="flex-row justify-between items-center border-t border-border pt-3.5">
                <Text className="text-[13px] text-gray-body">
                  {job.requiredSkills.length
                    ? job.requiredSkills.slice(0, 2).join(" · ")
                    : "Open opportunity"}
                </Text>
                <Text className="font-manrope-extraBold text-[16px] text-ink">
                  {formatBudget(job.budget)}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
