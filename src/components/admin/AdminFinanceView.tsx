import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getAdminFinanceTransactions } from '../../services/api';
import type { AdminFinanceTransactionsResponse } from '../../services/apiTypes';

function formatCents(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const AdminFinanceView: React.FC = () => {
  const [data, setData] = useState<AdminFinanceTransactionsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'PAYMENT_FUNDING' | 'ESCROW_RELEASE' | 'ESCROW_REFUND'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminFinanceTransactions({ page, limit: 20, type: typeFilter });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load simulated financial records.');
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View>
      <Text style={styles.pageTitle}>Simulated Financial Oversight</Text>
      <Text style={styles.pageSub}>
        SIMULATED ledger & escrow records — no real money movement or payment provider is connected.
      </Text>

      {data && (
        <View style={styles.summaryRow}>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{formatCents(data.summary.simulatedEscrowHeldCents)}</Text>
            <Text style={styles.statLbl}>Simulated Escrow Held</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{formatCents(data.summary.simulatedEscrowReleasedCents)}</Text>
            <Text style={styles.statLbl}>Simulated Released</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{formatCents(data.summary.simulatedEscrowRefundedCents)}</Text>
            <Text style={styles.statLbl}>Simulated Refunded</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>Unavailable</Text>
            <Text style={styles.statLbl}>Platform Revenue</Text>
          </View>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
        {(['ALL', 'PAYMENT_FUNDING', 'ESCROW_RELEASE', 'ESCROW_REFUND'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.filterPill, typeFilter === t && styles.filterPillActive]}
            onPress={() => { setTypeFilter(t); setPage(1); }}
          >
            <Text style={[styles.filterPillText, typeFilter === t && styles.filterPillTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.centerBox}><ActivityIndicator size="large" color="#EC1257" /></View>
      ) : error || !data ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error || 'Unable to load records.'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => void load()}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : data.data.length === 0 ? (
        <View style={styles.centerBox}><Text style={styles.emptyText}>No simulated transactions found.</Text></View>
      ) : (
        <View style={styles.tableCard}>
          {data.data.map((tx) => (
            <View key={tx.id} style={styles.txRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.txType}>{tx.type} (SIMULATED)</Text>
                <Text style={styles.metaText}>Order: {tx.orderId} · {new Date(tx.createdAt).toLocaleString()}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.txAmount}>{formatCents(tx.amountCents)}</Text>
                <Text style={styles.metaText}>{tx.status}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {data && (
        <View style={styles.paginationRow}>
          <TouchableOpacity style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]} disabled={page <= 1} onPress={() => setPage((p) => Math.max(1, p - 1))}>
            <Text style={styles.pageBtnText}>Previous</Text>
          </TouchableOpacity>
          <Text style={styles.pageInfo}>Page {page} of {data.pagination.totalPages}</Text>
          <TouchableOpacity style={[styles.pageBtn, page >= data.pagination.totalPages && styles.pageBtnDisabled]} disabled={page >= data.pagination.totalPages} onPress={() => setPage((p) => p + 1)}>
            <Text style={styles.pageBtnText}>Next</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  pageTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 24, color: '#10172A', marginBottom: 4 },
  pageSub: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', marginBottom: 16 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 16 },
  statCard: { flex: 1, minWidth: 160, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 16 },
  statVal: { fontFamily: 'Manrope_800ExtraBold', fontSize: 18, color: '#10172A' },
  statLbl: { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#93A0B4', textTransform: 'uppercase', marginTop: 4 },
  filterPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  filterPillActive: { backgroundColor: '#0B1220', borderColor: '#0B1220' },
  filterPillText: { fontFamily: 'Inter_600SemiBold', fontSize: 12.5, color: '#5B6472' },
  filterPillTextActive: { color: '#FFFFFF' },
  centerBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 32, alignItems: 'center', gap: 10 },
  errorText: { color: '#DC2626', fontFamily: 'Inter_500Medium', fontSize: 13 },
  emptyText: { color: '#5B6472', fontFamily: 'Inter_400Regular', fontSize: 13.5 },
  retryBtn: { backgroundColor: '#EC1257', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  retryBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 13 },
  tableCard: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', overflow: 'hidden' },
  txRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#E7E9F1' },
  txType: { fontFamily: 'Inter_700Bold', fontSize: 13.5, color: '#10172A' },
  txAmount: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#10172A' },
  metaText: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#5B6472' },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#10172A' },
  pageInfo: { fontFamily: 'Inter_500Medium', fontSize: 13, color: '#5B6472' },
});
