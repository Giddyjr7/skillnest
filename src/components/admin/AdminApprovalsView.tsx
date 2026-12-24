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
import {
  approveAdminVerification,
  getAdminVerifications,
  rejectAdminVerification,
} from '../../services/api';
import type { AdminVerificationItem } from '../../services/apiTypes';

export const AdminApprovalsView: React.FC = () => {
  const [items, setItems] = useState<AdminVerificationItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [decisionTarget, setDecisionTarget] = useState<{
    item: AdminVerificationItem;
    type: 'APPROVE' | 'REJECT';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminVerifications({
        page,
        limit: 20,
        status: statusFilter,
      });
      setItems(res.data);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load verification submissions.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleConfirm = async () => {
    if (!decisionTarget) return;
    if (decisionTarget.type === 'REJECT' && !reason.trim()) {
      setActionError('A rejection reason is required.');
      return;
    }
    setSubmitting(true);
    setActionError(null);
    try {
      if (decisionTarget.type === 'APPROVE') {
        await approveAdminVerification(decisionTarget.item.id, reason.trim() || undefined);
      } else {
        await rejectAdminVerification(decisionTarget.item.id, reason.trim());
      }
      setDecisionTarget(null);
      setReason('');
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to submit decision.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View>
      <Text style={styles.pageTitle}>Verification & Approvals</Text>
      <Text style={styles.pageSub}>Review applicant verification submissions.</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
        {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.filterPill, statusFilter === s && styles.filterPillActive]}
            onPress={() => {
              setStatusFilter(s);
              setPage(1);
            }}
          >
            <Text style={[styles.filterPillText, statusFilter === s && styles.filterPillTextActive]}>
              {s}
            </Text>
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
      ) : items.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>No verification submissions found.</Text>
        </View>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={styles.cardTitle}>{item.applicant.name} ({item.applicant.email})</Text>
              <Text style={styles.statusText}>{item.status}</Text>
            </View>
            <Text style={styles.metaText}>{item.category} · Submitted {new Date(item.createdAt).toLocaleDateString()}</Text>
            <Text style={styles.bodyText}>{item.summary}</Text>
            {item.decisionReason ? (
              <Text style={styles.metaText}>Decision: {item.decisionReason}</Text>
            ) : null}
            {item.status === 'PENDING' && (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity
                  style={styles.approveBtn}
                  onPress={() => {
                    setDecisionTarget({ item, type: 'APPROVE' });
                    setReason('');
                    setActionError(null);
                  }}
                >
                  <Text style={styles.btnTextWhite}>Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.rejectBtn}
                  onPress={() => {
                    setDecisionTarget({ item, type: 'REJECT' });
                    setReason('');
                    setActionError(null);
                  }}
                >
                  <Text style={styles.rejectBtnText}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))
      )}

      <View style={styles.paginationRow}>
        <TouchableOpacity
          style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
          disabled={page <= 1}
          onPress={() => setPage((p) => Math.max(1, p - 1))}
        >
          <Text style={styles.pageBtnText}>Previous</Text>
        </TouchableOpacity>
        <Text style={styles.pageInfo}>Page {page} of {totalPages}</Text>
        <TouchableOpacity
          style={[styles.pageBtn, page >= totalPages && styles.pageBtnDisabled]}
          disabled={page >= totalPages}
          onPress={() => setPage((p) => p + 1)}
        >
          <Text style={styles.pageBtnText}>Next</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={Boolean(decisionTarget)} transparent animationType="fade" onRequestClose={() => setDecisionTarget(null)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {decisionTarget?.type === 'APPROVE' ? 'Approve Verification' : 'Reject Verification'}
            </Text>
            <Text style={styles.metaText}>{decisionTarget?.item.applicant.email}</Text>
            <TextInput
              style={styles.reasonInput}
              value={reason}
              onChangeText={setReason}
              placeholder={decisionTarget?.type === 'REJECT' ? 'Required rejection reason...' : 'Optional approval note...'}
              placeholderTextColor="#93A0B4"
              multiline
            />
            {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity style={styles.pageBtn} onPress={() => setDecisionTarget(null)}>
                <Text style={styles.pageBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.retryBtn} disabled={submitting} onPress={() => void handleConfirm()}>
                <Text style={styles.retryBtnText}>{submitting ? 'Saving...' : 'Confirm'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  pageTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 24, color: '#10172A', marginBottom: 4 },
  pageSub: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', marginBottom: 16 },
  filterPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  filterPillActive: { backgroundColor: '#0B1220', borderColor: '#0B1220' },
  filterPillText: { fontFamily: 'Inter_600SemiBold', fontSize: 12.5, color: '#5B6472' },
  filterPillTextActive: { color: '#FFFFFF' },
  centerBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 32, alignItems: 'center', gap: 10 },
  errorText: { color: '#DC2626', fontFamily: 'Inter_500Medium', fontSize: 13 },
  emptyText: { color: '#5B6472', fontFamily: 'Inter_400Regular', fontSize: 13.5 },
  retryBtn: { backgroundColor: '#EC1257', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  retryBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 13 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 18, marginBottom: 12 },
  cardTitle: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#10172A' },
  statusText: { fontFamily: 'Inter_700Bold', fontSize: 12, color: '#EC1257' },
  metaText: { fontFamily: 'Inter_400Regular', fontSize: 12.5, color: '#5B6472', marginBottom: 6 },
  bodyText: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#10172A' },
  approveBtn: { backgroundColor: '#17A34A', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  btnTextWhite: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 12.5 },
  rejectBtn: { borderWidth: 1, borderColor: '#FEE2E2', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  rejectBtnText: { color: '#DC2626', fontFamily: 'Inter_700Bold', fontSize: 12.5 },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#10172A' },
  pageInfo: { fontFamily: 'Inter_500Medium', fontSize: 13, color: '#5B6472' },
  overlay: { flex: 1, backgroundColor: 'rgba(11,18,32,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, width: '100%', maxWidth: 440 },
  modalTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 18, color: '#10172A', marginBottom: 4 },
  reasonInput: { borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 10, padding: 12, minHeight: 80, marginTop: 12, fontFamily: 'Inter_400Regular', fontSize: 13.5 },
});
