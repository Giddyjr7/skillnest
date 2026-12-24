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
  changeAdminUserStatus,
  getAdminUserDetails,
  getAdminUsers,
} from '../../services/api';
import type {
  AdminUserDetailsResponse,
  AdminUserSummary,
} from '../../services/apiTypes';

interface Props {
  canManageUsers: boolean;
}

export const AdminUsersView: React.FC<Props> = ({ canManageUsers }) => {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'CLIENT' | 'FREELANCER'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailUser, setDetailUser] = useState<AdminUserDetailsResponse | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminUserSummary | null>(null);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminUsers({
        page,
        limit: 20,
        search,
        role: roleFilter,
        status: statusFilter,
      });
      setUsers(res.data);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleOpenDetails = async (userId: string) => {
    try {
      const details = await getAdminUserDetails(userId);
      setDetailUser(details);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user details.');
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    if (!reason.trim()) {
      setActionError('An administrative reason is required.');
      return;
    }
    setSubmitting(true);
    setActionError(null);
    const nextStatus = statusTarget.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await changeAdminUserStatus(statusTarget.id, nextStatus, reason.trim());
      setStatusTarget(null);
      setReason('');
      await loadUsers();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View>
      <Text style={styles.pageTitle}>User Management</Text>
      <Text style={styles.pageSub}>{total} registered users</Text>

      <View style={styles.toolbar}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={(text) => {
            setSearch(text);
            setPage(1);
          }}
          placeholder="Search by name or email"
          placeholderTextColor="#93A0B4"
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['ALL', 'CLIENT', 'FREELANCER'] as const).map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.filterPill, roleFilter === r && styles.filterPillActive]}
              onPress={() => {
                setRoleFilter(r);
                setPage(1);
              }}
            >
              <Text style={[styles.filterPillText, roleFilter === r && styles.filterPillTextActive]}>
                {r === 'ALL' ? 'All Roles' : r}
              </Text>
            </TouchableOpacity>
          ))}
          {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((s) => (
            <TouchableOpacity
              key={s}
              style={[styles.filterPill, statusFilter === s && styles.filterPillActive]}
              onPress={() => {
                setStatusFilter(s);
                setPage(1);
              }}
            >
              <Text style={[styles.filterPillText, statusFilter === s && styles.filterPillTextActive]}>
                {s === 'ALL' ? 'All Statuses' : s}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#EC1257" />
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => void loadUsers()}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : users.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyText}>No users match the current filters.</Text>
        </View>
      ) : (
        <View style={styles.tableCard}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={[styles.thCell, { flex: 2 }]}>User</Text>
            <Text style={[styles.thCell, { flex: 2 }]}>Email</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Role</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Status</Text>
            <Text style={[styles.thCell, { flex: 1.5 }]}>Actions</Text>
          </View>
          {users.map((u) => (
            <View key={u.id} style={styles.tableRow}>
              <Text style={[styles.tdText, { flex: 2, fontFamily: 'Inter_600SemiBold' }]}>{u.name}</Text>
              <Text style={[styles.tdText, { flex: 2, color: '#5B6472' }]}>{u.email}</Text>
              <Text style={[styles.tdText, { flex: 1 }]}>{u.role}</Text>
              <Text style={[styles.tdText, { flex: 1, color: u.status === 'ACTIVE' ? '#166534' : '#D97706' }]}>
                {u.status}
              </Text>
              <View style={{ flex: 1.5, flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity style={styles.miniBtn} onPress={() => void handleOpenDetails(u.id)}>
                  <Text style={styles.miniBtnText}>View</Text>
                </TouchableOpacity>
                {canManageUsers && (
                  <TouchableOpacity
                    style={[styles.miniBtn, u.status === 'ACTIVE' && styles.miniBtnDanger]}
                    onPress={() => {
                      setStatusTarget(u);
                      setReason('');
                      setActionError(null);
                    }}
                  >
                    <Text style={u.status === 'ACTIVE' ? styles.miniBtnTextDanger : styles.miniBtnText}>
                      {u.status === 'ACTIVE' ? 'Suspend' : 'Reinstate'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))}
        </View>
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

      {/* User Detail Modal */}
      <Modal visible={Boolean(detailUser)} transparent animationType="fade" onRequestClose={() => setDetailUser(null)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{detailUser?.name}</Text>
            <Text style={styles.modalSub}>{detailUser?.email} · {detailUser?.role} · {detailUser?.status}</Text>
            {detailUser && (
              <View style={{ gap: 6, marginVertical: 12 }}>
                <Text style={styles.tdText}>Joined: {new Date(detailUser.createdAt).toLocaleDateString()}</Text>
                <Text style={styles.tdText}>Jobs Posted: {detailUser.activity.jobsPosted}</Text>
                <Text style={styles.tdText}>Proposals Submitted: {detailUser.activity.proposalsSubmitted}</Text>
                <Text style={styles.tdText}>Orders (Client): {detailUser.activity.ordersAsClient}</Text>
                <Text style={styles.tdText}>Orders (Freelancer): {detailUser.activity.ordersAsFreelancer}</Text>
                <Text style={styles.tdText}>Reviews Received: {detailUser.activity.reviewsReceived}</Text>
              </View>
            )}
            <TouchableOpacity style={styles.retryBtn} onPress={() => setDetailUser(null)}>
              <Text style={styles.retryBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Status Change Modal */}
      <Modal visible={Boolean(statusTarget)} transparent animationType="fade" onRequestClose={() => setStatusTarget(null)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {statusTarget?.status === 'ACTIVE' ? 'Suspend User' : 'Reinstate User'}
            </Text>
            <Text style={styles.modalSub}>{statusTarget?.email}</Text>
            <TextInput
              style={styles.reasonInput}
              value={reason}
              onChangeText={setReason}
              placeholder="Required administrative reason..."
              placeholderTextColor="#93A0B4"
              multiline
            />
            {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <TouchableOpacity style={styles.miniBtn} onPress={() => setStatusTarget(null)}>
                <Text style={styles.miniBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.retryBtn}
                disabled={submitting}
                onPress={() => void handleConfirmStatusChange()}
              >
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
  pageSub: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', marginBottom: 20 },
  toolbar: { gap: 12, marginBottom: 16 },
  searchInput: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'Inter_400Regular', fontSize: 13.5 },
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
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E7E9F1' },
  tableHeader: { backgroundColor: '#F6F7FB' },
  thCell: { fontFamily: 'Inter_700Bold', fontSize: 11, color: '#93A0B4', textTransform: 'uppercase' },
  tdText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#10172A' },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#E7E9F1', backgroundColor: '#FFFFFF' },
  miniBtnDanger: { borderColor: '#FEE2E2' },
  miniBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: '#10172A' },
  miniBtnTextDanger: { fontFamily: 'Inter_600SemiBold', fontSize: 12, color: '#DC2626' },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7E9F1' },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#10172A' },
  pageInfo: { fontFamily: 'Inter_500Medium', fontSize: 13, color: '#5B6472' },
  overlay: { flex: 1, backgroundColor: 'rgba(11,18,32,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, width: '100%', maxWidth: 440 },
  modalTitle: { fontFamily: 'Manrope_800ExtraBold', fontSize: 18, color: '#10172A' },
  modalSub: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#5B6472', marginTop: 4 },
  reasonInput: { borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 10, padding: 12, minHeight: 80, marginTop: 14, fontFamily: 'Inter_400Regular', fontSize: 13.5 },
});
