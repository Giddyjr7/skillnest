import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { ApiError, listMyJobs, SessionExpiredError } from '../../../src/services/api';
import type { BackendJob } from '../../../src/services/apiTypes';
import { useUser } from '../../../src/context/UserContext';
import { FreelancerJobMarketplace } from '../../../src/components/jobs/FreelancerJobMarketplace';

export default function MyJobsScreen() {
  const { user } = useUser();
  if (user.role === 'FREELANCER') {
    return <FreelancerJobMarketplace />;
  }
  if (user.role !== 'CLIENT') {
    return null;
  }

  return <ClientMyJobsScreen />;
}

function ClientMyJobsScreen() {
  const router = useRouter();
  const { logout } = useUser();
  const [jobs, setJobs] = useState<BackendJob[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listMyJobs({ page, pageSize: 10 })
      .then((response) => {
        if (!active) return;
        setJobs(response.items);
        setTotalPages(response.pagination.totalPages);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof SessionExpiredError) {
          void logout();
          return;
        }
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load your jobs.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [logout, page, retryKey]);

  const getStatusStyle = (status: BackendJob['status']) => {
    switch (status) {
      case 'OPEN':
        return { bg: '#DCFCE7', text: '#166534' };
      case 'IN_PROGRESS':
        return { bg: '#FDE8EF', text: '#C10E48' };
      case 'DRAFT':
        return { bg: '#FEF3C7', text: '#92400E' };
      default:
        return { bg: '#F6F7FB', text: '#5B6472' };
    }
  };

  return (
    <ScrollView className="flex-1 bg-bg-alt" contentContainerStyle={{ paddingBottom: 64 }}>
      <View className="px-6 py-9 max-w-[1180px] w-full self-center">
        
        {/* Header */}
        <View style={styles.jobsHead}>
          <View>
            <Text style={styles.title}>My Jobs</Text>
            <Text style={styles.subtitle}>Posted briefs and the proposals they've attracted.</Text>
          </View>
          <Pressable style={styles.btnPink} onPress={() => router.push('/jobs/create')}>
            <Text style={styles.btnPinkText}>+ Post a Job</Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color="#EC1257" />
            <Text style={styles.stateText}>Loading your jobs…</Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>Jobs could not be loaded</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Pressable
              style={styles.btnPink}
              onPress={() => setRetryKey((current) => current + 1)}
            >
              <Text style={styles.btnPinkText}>Retry</Text>
            </Pressable>
          </View>
        ) : jobs.length === 0 ? (
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>No jobs yet</Text>
            <Text style={styles.stateText}>
              Jobs you create will appear here with their live proposal counts.
            </Text>
          </View>
        ) : jobs.map((job) => {
          const statusStyle = getStatusStyle(job.status);
          return (
            <Pressable
              key={job.id}
              style={styles.jobPostCard}
              onPress={() => router.push(`/jobs/${job.id}` as any)}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.metaTop}>
                  {job.category} · {new Date(job.createdAt).toLocaleDateString()}
                </Text>
                <Text style={styles.jobTitle}>{job.title}</Text>
                <Text style={styles.jobDescription}>{job.description}</Text>
                <Text style={styles.proposalsCount}>
                  {job.proposalCount ?? 0} proposal{job.proposalCount === 1 ? '' : 's'} received
                </Text>
              </View>

              <View style={styles.cardRight}>
                <View style={[styles.statusPill, { backgroundColor: statusStyle.bg }]}>
                  <Text style={[styles.statusPillText, { color: statusStyle.text }]}>
                    {job.status.replace('_', ' ')}
                  </Text>
                </View>
                <Text style={styles.jobBudget}>
                  {new Intl.NumberFormat(undefined, {
                    style: 'currency',
                    currency: 'USD',
                    maximumFractionDigits: 2,
                  }).format(Number(job.budget))}
                </Text>
              </View>
            </Pressable>
          );
        })}
        {!loading && !error && totalPages > 1 && (
          <View style={styles.pagination}>
            <Pressable
              disabled={page <= 1}
              onPress={() => setPage((current) => current - 1)}
            >
              <Text style={[styles.paginationText, page <= 1 && styles.disabledText]}>
                Previous
              </Text>
            </Pressable>
            <Text style={styles.paginationText}>
              Page {page} of {totalPages}
            </Text>
            <Pressable
              disabled={page >= totalPages}
              onPress={() => setPage((current) => current + 1)}
            >
              <Text style={[styles.paginationText, page >= totalPages && styles.disabledText]}>
                Next
              </Text>
            </Pressable>
          </View>
        )}

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  jobsHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 28,
    flexWrap: 'wrap',
    gap: 16,
  },
  title: {
    fontSize: 26,
    fontFamily: 'Manrope_800ExtraBold',
    color: '#10172A',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#5B6472',
    fontFamily: 'Inter_400Regular',
  },
  btnPink: {
    backgroundColor: '#EC1257',
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 10,
  },
  btnPinkText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 14.5,
  },
  jobPostCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7E9F1',
    borderRadius: 14,
    padding: 22,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 16,
  },
  cardLeft: {
    flex: 1,
    minWidth: 280,
  },
  cardRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  metaTop: {
    fontSize: 12.5,
    color: '#93A0B4',
    fontFamily: 'Inter_400Regular',
    marginBottom: 8,
  },
  jobTitle: {
    fontSize: 17,
    fontFamily: 'Manrope_700Bold',
    color: '#10172A',
    marginBottom: 8,
  },
  jobDescription: {
    fontSize: 13.5,
    color: '#5B6472',
    fontFamily: 'Inter_400Regular',
    maxWidth: 560,
    marginBottom: 14,
    lineHeight: 20,
  },
  proposalsCount: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    color: '#10172A',
  },
  statusPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 100,
    marginBottom: 10,
    alignSelf: 'flex-end',
  },
  statusPillText: {
    fontSize: 11.5,
    fontFamily: 'Inter_700Bold',
  },
  jobBudget: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 18,
    color: '#10172A',
  },
  stateCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7E9F1',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  stateTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_700Bold',
    color: '#10172A',
  },
  stateText: {
    fontSize: 13.5,
    color: '#5B6472',
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
    marginTop: 8,
  },
  paginationText: {
    color: '#10172A',
    fontFamily: 'Inter_600SemiBold',
  },
  disabledText: {
    color: '#93A0B4',
  },
});
