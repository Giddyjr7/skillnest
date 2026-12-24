import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getAdminAnalyticsOverview } from '../../services/api';
import type { AdminAnalyticsOverviewResponse } from '../../services/apiTypes';
import { AppIcon } from '../AppIcon';

interface Props {
  isWide: boolean;
  canViewAnalytics: boolean;
}

function formatCents(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export const AdminDashboardView: React.FC<Props> = ({
  isWide,
  canViewAnalytics,
}) => {
  const [data, setData] = useState<AdminAnalyticsOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canViewAnalytics) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminAnalyticsOverview();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load analytics.',
      );
    } finally {
      setLoading(false);
    }
  }, [canViewAnalytics]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canViewAnalytics) {
    return (
      <View style={styles.stateBox}>
        <Text style={styles.stateTitle}>Analytics Restricted</Text>
        <Text style={styles.stateSub}>
          You need ANALYTICS_VIEW permission to view live marketplace metrics.
        </Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator size="large" color="#EC1257" />
        <Text style={styles.stateSub}>Loading live marketplace metrics...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.stateBox}>
        <Text style={styles.stateTitle}>Unable to Load Analytics</Text>
        <Text style={styles.stateSub}>{error || 'Unknown error'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => void load()}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.pageTitle}>Dashboard</Text>
      <Text style={styles.pageSub}>Live NavoNext marketplace health at a glance.</Text>

      <View style={isWide ? styles.statCardsGrid : styles.statCardsGridMobile}>
        <View style={styles.statCard}>
          <Text style={styles.statVal}>{data.users.totalUsers}</Text>
          <Text style={styles.statLbl}>Total Users</Text>
          <Text style={[styles.statDelta, styles.deltaUp]}>
            +{data.users.newRegistrationsLast7Days} last 7d
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statVal}>{data.marketplace.openJobs}</Text>
          <Text style={styles.statLbl}>Open Jobs</Text>
          <Text style={[styles.statDelta, styles.deltaUp]}>
            {data.marketplace.completedJobs} completed
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statVal}>{data.marketplace.activeOrders}</Text>
          <Text style={styles.statLbl}>Active Orders</Text>
          <Text style={[styles.statDelta, styles.deltaUp]}>
            {data.marketplace.pendingProposals} pending proposals
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statVal}>
            {formatCents(data.financials.simulatedGmvCents)}
          </Text>
          <Text style={styles.statLbl}>Simulated GMV</Text>
          <Text style={[styles.statDelta, styles.deltaWarn]}>
            SIMULATED · {data.financials.completedSimulatedTransactions} cleared
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statVal}>
            {formatCents(data.financials.simulatedEscrowHeldCents)}
          </Text>
          <Text style={styles.statLbl}>Simulated Escrow Held</Text>
          <Text style={[styles.statDelta, styles.deltaWarn]}>
            SIMULATED · {data.financials.pendingSimulatedTransactions} pending
          </Text>
        </View>
      </View>

      <View style={isWide ? styles.grid2 : styles.grid1}>
        <View style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Recent Registrations</Text>
          {data.activity.recentRegistrations.length === 0 ? (
            <Text style={styles.emptyText}>No recent registrations.</Text>
          ) : (
            data.activity.recentRegistrations.map((reg) => (
              <View key={reg.id} style={styles.activityRow}>
                <View style={styles.activityIc}>
                  <AppIcon name="person-add-outline" size={16} color="#EC1257" />
                </View>
                <Text style={styles.activityText}>
                  {reg.email} ({reg.role})
                </Text>
                <Text style={styles.activityTime}>
                  {new Date(reg.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeaderTitle}>Recent Admin Activity</Text>
          {data.activity.recentAdminEvents.length === 0 ? (
            <Text style={styles.emptyText}>No administrative events recorded yet.</Text>
          ) : (
            data.activity.recentAdminEvents.map((ev) => (
              <View key={ev.id} style={styles.activityRow}>
                <View style={styles.activityIc}>
                  <AppIcon name="shield-checkmark-outline" size={16} color="#EC1257" />
                </View>
                <Text style={styles.activityText}>
                  {ev.action} — {ev.actorEmail}
                  {ev.targetEmail ? ` → ${ev.targetEmail}` : ''}
                </Text>
                <Text style={styles.activityTime}>
                  {new Date(ev.createdAt).toLocaleDateString()}
                </Text>
              </View>
            ))
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  pageTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 24, color: '#10172A', marginBottom: 4 },
  pageSub: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', marginBottom: 24 },
  stateBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 32, alignItems: 'center', gap: 10 },
  stateTitle: { fontFamily: 'Manrope_700Bold', fontSize: 16, color: '#10172A' },
  stateSub: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', textAlign: 'center' },
  retryBtn: { backgroundColor: '#EC1257', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, marginTop: 6 },
  retryBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 13 },
  statCardsGrid: { flexDirection: 'row', gap: 14, marginBottom: 24 },
  statCardsGridMobile: { flexDirection: 'column', gap: 12, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 14, padding: 16 },
  statVal: { fontFamily: 'Manrope_800ExtraBold', fontSize: 22, color: '#10172A' },
  statLbl: { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#93A0B4', textTransform: 'uppercase', marginTop: 4 },
  statDelta: { fontFamily: 'Inter_700Bold', fontSize: 11.5, marginTop: 6 },
  deltaUp: { color: '#17A34A' },
  deltaWarn: { color: '#D97706' },
  grid2: { flexDirection: 'row', gap: 20 },
  grid1: { flexDirection: 'column', gap: 16 },
  card: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 14, padding: 20 },
  cardHeaderTitle: { fontFamily: 'Manrope_700Bold', fontSize: 15.5, color: '#10172A', marginBottom: 14 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E7E9F1' },
  activityIc: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FDE8EF', alignItems: 'center', justifyContent: 'center' },
  activityText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 13, color: '#10172A' },
  activityTime: { fontFamily: 'Inter_400Regular', fontSize: 11.5, color: '#93A0B4' },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#93A0B4' },
});
