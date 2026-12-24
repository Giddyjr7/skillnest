import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getAdminOrderDetails, getAdminOrders } from '../../services/api';
import type {
  AdminOrderDetailsResponse,
  AdminOrderSummary,
} from '../../services/apiTypes';

export const AdminOrdersView: React.FC = () => {
  const [orders, setOrders] = useState<AdminOrderSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AWAITING_FUNDING' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminOrderDetailsResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminOrders({ page, limit: 20, search, status: statusFilter });
      setOrders(res.data);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (orderId: string) => {
    try {
      const res = await getAdminOrderDetails(orderId);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load order details.');
    }
  };

  return (
    <View>
      <Text style={styles.pageTitle}>Orders Oversight</Text>
      <Text style={styles.pageSub}>Monitor marketplace orders, milestones, and progress.</Text>

      <TextInput
        style={styles.searchInput}
        value={search}
        onChangeText={(t) => { setSearch(t); setPage(1); }}
        placeholder="Search by job title, client, or freelancer email"
        placeholderTextColor="#93A0B4"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
        {(['ALL', 'AWAITING_FUNDING', 'IN_PROGRESS', 'COMPLETED'] as const).map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.filterPill, statusFilter === s && styles.filterPillActive]}
            onPress={() => { setStatusFilter(s); setPage(1); }}
          >
            <Text style={[styles.filterPillText, statusFilter === s && styles.filterPillTextActive]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.centerBox}><ActivityIndicator size="large" color="#EC1257" /></View>
      ) : error ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => void load()}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.centerBox}><Text style={styles.emptyText}>No orders found.</Text></View>
      ) : (
        orders.map((o) => (
          <View key={o.id} style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={styles.cardTitle}>{o.jobTitle}</Text>
              <Text style={styles.statusText}>{o.status}</Text>
            </View>
            <Text style={styles.metaText}>
              Client: {o.client.email} · Freelancer: {o.freelancer.email}
            </Text>
            <Text style={styles.metaText}>
              Milestones: {o.milestoneCount} · Disputes: {o.disputeCount} · Created {new Date(o.createdAt).toLocaleDateString()}
            </Text>
            <TouchableOpacity style={[styles.pageBtn, { alignSelf: 'flex-start', marginTop: 8 }]} onPress={() => void openDetail(o.id)}>
              <Text style={styles.pageBtnText}>View Details</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      <View style={styles.paginationRow}>
        <TouchableOpacity style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]} disabled={page <= 1} onPress={() => setPage((p) => Math.max(1, p - 1))}>
          <Text style={styles.pageBtnText}>Previous</Text>
        </TouchableOpacity>
        <Text style={styles.pageInfo}>Page {page} of {totalPages}</Text>
        <TouchableOpacity style={[styles.pageBtn, page >= totalPages && styles.pageBtnDisabled]} disabled={page >= totalPages} onPress={() => setPage((p) => p + 1)}>
          <Text style={styles.pageBtnText}>Next</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={Boolean(detail)} transparent animationType="fade" onRequestClose={() => setDetail(null)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{detail?.jobTitle}</Text>
            <Text style={styles.metaText}>Status: {detail?.status}</Text>
            {detail && (
              <ScrollView style={{ maxHeight: 300, marginVertical: 10 }}>
                <Text style={styles.sectionLbl}>Milestones ({detail.milestones.length})</Text>
                {detail.milestones.map((m) => (
                  <Text key={m.id} style={styles.metaText}>• {m.title} — ${(m.amountCents / 100).toFixed(2)} ({m.status})</Text>
                ))}
                <Text style={[styles.sectionLbl, { marginTop: 10 }]}>Simulated Escrows ({detail.escrows.length})</Text>
                {detail.escrows.map((e) => (
                  <Text key={e.id} style={styles.metaText}>• {e.status}: ${(e.amountHeldCents / 100).toFixed(2)} (SIMULATED)</Text>
                ))}
              </ScrollView>
            )}
            <TouchableOpacity style={styles.retryBtn} onPress={() => setDetail(null)}>
              <Text style={styles.retryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  pageTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 24, color: '#10172A', marginBottom: 4 },
  pageSub: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', marginBottom: 16 },
  searchInput: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'Inter_400Regular', fontSize: 13.5, marginBottom: 12 },
  filterPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  filterPillActive: { backgroundColor: '#0B1220', borderColor: '#0B1220' },
  filterPillText: { fontFamily: 'Inter_600SemiBold', fontSize: 12.5, color: '#5B6472' },
  filterPillTextActive: { color: '#FFFFFF' },
  centerBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 32, alignItems: 'center', gap: 10 },
  errorText: { color: '#DC2626', fontFamily: 'Inter_500Medium', fontSize: 13 },
  emptyText: { color: '#5B6472', fontFamily: 'Inter_400Regular', fontSize: 13.5 },
  retryBtn: { backgroundColor: '#EC1257', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, alignSelf: 'flex-start' },
  retryBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 13 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 18, marginBottom: 12 },
  cardTitle: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#10172A' },
  statusText: { fontFamily: 'Inter_700Bold', fontSize: 12, color: '#EC1257' },
  metaText: { fontFamily: 'Inter_400Regular', fontSize: 12.5, color: '#5B6472', marginBottom: 4 },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#10172A' },
  pageInfo: { fontFamily: 'Inter_500Medium', fontSize: 13, color: '#5B6472' },
  overlay: { flex: 1, backgroundColor: 'rgba(11,18,32,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, width: '100%', maxWidth: 480 },
  modalTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 18, color: '#10172A', marginBottom: 4 },
  sectionLbl: { fontFamily: 'Inter_700Bold', fontSize: 13, color: '#10172A', marginBottom: 4 },
});
