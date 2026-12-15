import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  ApiError,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  SessionExpiredError,
} from "../../src/services/api";
import { AppIcon } from "../../src/components/AppIcon";
import type { BackendNotification } from "../../src/services/apiTypes";
import { useUser } from "../../src/context/UserContext";

export default function NotificationsScreen() {
  const { logout } = useUser();
  const [items, setItems] = useState<BackendNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      listNotifications({ page, pageSize: 20, unreadOnly }),
      getUnreadNotificationCount(),
    ])
      .then(([response, count]) => {
        if (!active) return;
        setItems(response.items);
        setTotalPages(response.pagination.totalPages);
        setUnreadCount(count.unreadCount);
      })
      .catch(async (requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof SessionExpiredError) {
          await logout();
          return;
        }
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : requestError instanceof Error
              ? requestError.message
              : "Unable to load notifications.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [logout, page, retryKey, unreadOnly]);

  const markRead = async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      await markNotificationRead(id);
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(requestError instanceof Error ? requestError.message : "Could not mark notification read.");
    } finally {
      setSaving(false);
    }
  };

  const markAllRead = async () => {
    setSaving(true);
    setError(null);
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt })));
      setUnreadCount(0);
      if (unreadOnly) {
        setItems([]);
        setTotalPages(0);
      }
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(requestError instanceof Error ? requestError.message : "Could not mark notifications read.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>Live updates for your signed-in account.</Text>
        </View>
        <View style={styles.headerActions}>
          <Text style={styles.unread}>{unreadCount} unread</Text>
          <Pressable
            disabled={saving || unreadCount === 0}
            style={styles.secondaryButton}
            onPress={() => void markAllRead()}
          >
            <Text style={styles.secondaryText}>Mark all read</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.filters}>
        <Pressable
          style={[styles.filterPill, !unreadOnly && styles.filterPillActive]}
          onPress={() => {
            setPage(1);
            setUnreadOnly(false);
          }}
        >
          <Text style={[styles.filterText, !unreadOnly && styles.filterTextActive]}>
            All
          </Text>
        </Pressable>
        <Pressable
          style={[styles.filterPill, unreadOnly && styles.filterPillActive]}
          onPress={() => {
            setPage(1);
            setUnreadOnly(true);
          }}
        >
          <Text style={[styles.filterText, unreadOnly && styles.filterTextActive]}>
            Unread{unreadCount ? ` (${unreadCount})` : ""}
          </Text>
        </Pressable>
      </View>

      {error && (
        <View style={styles.stateCard}>
          <Text style={styles.error}>{error}</Text>
          <Pressable style={styles.primaryButton} onPress={() => setRetryKey((key) => key + 1)}>
            <Text style={styles.primaryText}>Retry</Text>
          </Pressable>
        </View>
      )}
      {loading ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color="#EC1257" />
          <Text style={styles.muted}>Loading notifications…</Text>
        </View>
      ) : error ? null : (
        items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>No notifications</Text>
            <Text style={styles.muted}>
              {unreadOnly ? "You have no unread notifications." : "Updates will appear here when activity occurs."}
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {items.map((item) => (
              <View
                key={item.id}
                style={[styles.listRow, !item.readAt && styles.listRowUnread]}
              >
                <View style={[styles.notificationIcon, !item.readAt && styles.notificationIconUnread]}>
                  <AppIcon name="notifications-outline" size={18} color="#EC1257" />
                </View>
                <View style={styles.notificationBody}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.date}>{new Date(item.createdAt).toLocaleString()}</Text>
                  </View>
                  <Text style={styles.message}>{item.message}</Text>
                  {!item.readAt && (
                    <Pressable
                      disabled={saving}
                      style={styles.markRead}
                      onPress={() => void markRead(item.id)}
                    >
                      <Text style={styles.markReadText}>Mark as read</Text>
                    </Pressable>
                  )}
                </View>
                {!item.readAt && <View style={styles.unreadDot} />}
              </View>
            ))}
          </View>
        )
      )}

      {!loading && !error && totalPages > 1 && (
        <View style={styles.pagination}>
          <Pressable disabled={page <= 1} onPress={() => setPage((value) => value - 1)}>
            <Text style={[styles.pageControl, page <= 1 && styles.disabled]}>Previous</Text>
          </Pressable>
          <Text style={styles.date}>Page {page} of {totalPages}</Text>
          <Pressable disabled={page >= totalPages} onPress={() => setPage((value) => value + 1)}>
            <Text style={[styles.pageControl, page >= totalPages && styles.disabled]}>Next</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: { padding: 24, paddingBottom: 64, maxWidth: 880, width: "100%", alignSelf: "center" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 14, flexWrap: "wrap", marginBottom: 18 },
  title: { color: "#10172A", fontSize: 26, fontFamily: "Manrope_800ExtraBold" },
  subtitle: { color: "#5B6472", fontSize: 13.5, marginTop: 5 },
  headerActions: { alignItems: "flex-end", gap: 8 },
  unread: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 12 },
  secondaryButton: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", paddingHorizontal: 13, paddingVertical: 8, borderRadius: 9 },
  secondaryText: { color: "#10172A", fontFamily: "Inter_600SemiBold", fontSize: 12.5 },
  filters: { flexDirection: "row", gap: 8, marginBottom: 16 },
  filterPill: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 99, paddingHorizontal: 15, paddingVertical: 8 },
  filterPillActive: { backgroundColor: "#FDE8EF", borderColor: "#FDE8EF" },
  filterText: { color: "#5B6472", fontFamily: "Inter_600SemiBold", fontSize: 12.5 },
  filterTextActive: { color: "#C10E48", fontFamily: "Inter_700Bold" },
  listCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, overflow: "hidden" },
  listRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingHorizontal: 20, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: "#E7E9F1" },
  listRowUnread: { backgroundColor: "#FFFBFC" },
  notificationIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#F6F7FB", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  notificationIconUnread: { backgroundColor: "#FDE8EF" },
  notificationBody: { flex: 1, minWidth: 0 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  date: { color: "#93A0B4", fontSize: 11.5 },
  cardTitle: { color: "#10172A", fontFamily: "Manrope_700Bold", fontSize: 15, marginTop: 8 },
  message: { color: "#5B6472", fontSize: 13.5, lineHeight: 19, marginTop: 5 },
  markRead: { alignSelf: "flex-start", marginTop: 10 },
  markReadText: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 12 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#EC1257", marginTop: 8 },
  emptyCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderStyle: "dashed", borderColor: "#D5D9E4", borderRadius: 14, padding: 36, alignItems: "center", gap: 8 },
  stateCard: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 28, alignItems: "center", gap: 12 },
  muted: { color: "#5B6472", fontSize: 13.5, textAlign: "center" },
  error: { color: "#B42318", textAlign: "center" },
  primaryButton: { backgroundColor: "#EC1257", paddingHorizontal: 18, paddingVertical: 11, borderRadius: 9 },
  primaryText: { color: "#FFFFFF", fontFamily: "Inter_700Bold" },
  pagination: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 24, marginTop: 8 },
  pageControl: { color: "#10172A", fontFamily: "Inter_600SemiBold" },
  disabled: { color: "#93A0B4" },
});
