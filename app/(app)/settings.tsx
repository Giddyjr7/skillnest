import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { AppIcon, type AppIconName } from "../../src/components/AppIcon";
import {
  listSessions,
  revokeSession,
  SessionExpiredError,
} from "../../src/services/api";
import type { SessionSummary } from "../../src/services/apiTypes";
import { useUser } from "../../src/context/UserContext";

type SettingsSection =
  | "Profile Info"
  | "Security"
  | "Notifications"
  | "Payments & Payouts"
  | "Availability"
  | "Danger Zone";

const SECTIONS: { label: SettingsSection; icon: AppIconName }[] = [
  { label: "Profile Info", icon: "person-outline" },
  { label: "Security", icon: "lock-closed-outline" },
  { label: "Notifications", icon: "notifications-outline" },
  { label: "Payments & Payouts", icon: "card-outline" },
  { label: "Availability", icon: "time-outline" },
  { label: "Danger Zone", icon: "warning-outline" },
];

export default function AccountSettingsScreen() {
  const router = useRouter();
  const { user, logout } = useUser();
  const { width } = useWindowDimensions();
  const [section, setSection] = useState<SettingsSection>("Profile Info");
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSessions(await listSessions());
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load active sessions.",
      );
    } finally {
      setLoading(false);
      setSessionsLoaded(true);
    }
  }, [logout]);

  useEffect(() => {
    if (section === "Security" && !sessionsLoaded) {
      void loadSessions();
    }
  }, [loadSessions, section, sessionsLoaded]);

  const handleRevoke = async (sessionId: string) => {
    setSavingId(sessionId);
    setError(null);
    try {
      await revokeSession(sessionId);
      setSessions((current) =>
        current.filter((session) => session.id !== sessionId),
      );
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not revoke this session.",
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      router.replace("/(auth)/login");
    }
  };

  const initial = user.name?.trim()[0]?.toUpperCase() || "S";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.page}>
        <View style={styles.profileHeader}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.title}>{user.name || "SkillNest member"}</Text>
            <Text style={styles.email}>{user.email || "Email unavailable"}</Text>
            <Text style={styles.rolePill}>
              {user.role === "CLIENT" ? "Client" : "Freelancer"}
            </Text>
          </View>
        </View>

        <View style={[styles.layout, width < 880 && styles.layoutMobile]}>
          <ScrollView
            horizontal={width < 880}
            showsHorizontalScrollIndicator={false}
            style={[styles.navigation, width < 880 && styles.navigationMobile]}
            contentContainerStyle={width < 880 ? styles.navigationRow : undefined}
          >
            {SECTIONS.map((item) => {
              const active = section === item.label;
              const danger = item.label === "Danger Zone";
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  key={item.label}
                  onPress={() => setSection(item.label)}
                  style={[
                    styles.navigationItem,
                    active && styles.navigationItemActive,
                    danger && styles.navigationItemDanger,
                  ]}
                >
                  <AppIcon
                    name={item.icon}
                    size={17}
                    color={danger ? "#DC2626" : active ? "#C10E48" : "#5B6472"}
                  />
                  <Text
                    style={[
                      styles.navigationText,
                      active && styles.navigationTextActive,
                      danger && styles.navigationTextDanger,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.panelColumn}>
            {section === "Profile Info" && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Profile Information</Text>
                <Text style={styles.cardDescription}>
                  Account details associated with your SkillNest sign-in.
                </Text>
                <Pressable
                  onPress={() => router.push('/(app)/verification')}
                  style={{
                    marginTop: 12,
                    alignSelf: 'flex-start',
                    backgroundColor: '#EC1257',
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 10,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 13 }}>
                    My Verification
                  </Text>
                </Pressable>
                <InfoRow label="Full name" value={user.name || "Not set"} />
                <InfoRow label="Email address" value={user.email || "Not available"} />
                <InfoRow
                  label="Account type"
                  value={user.role === "CLIENT" ? "Client" : "Freelancer"}
                />
                <Text style={styles.note}>
                  Profile editing is not currently available through the SkillNest API.
                </Text>
              </View>
            )}

            {section === "Security" && (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.cardTitle}>Active Sessions</Text>
                    <Text style={styles.cardDescription}>
                      Review devices signed in to your account and revoke other sessions.
                    </Text>
                  </View>
                  <Pressable onPress={() => void loadSessions()} disabled={loading}>
                    <Text style={styles.link}>Refresh</Text>
                  </Pressable>
                </View>
                {loading ? (
                  <ActivityIndicator color="#EC1257" />
                ) : error ? (
                  <View style={styles.inlineState}>
                    <Text style={styles.error}>{error}</Text>
                    <Pressable onPress={() => void loadSessions()}>
                      <Text style={styles.link}>Try again</Text>
                    </Pressable>
                  </View>
                ) : sessions.length === 0 ? (
                  <Text style={styles.note}>No active sessions were returned.</Text>
                ) : (
                  sessions.map((session) => (
                    <View key={session.id} style={styles.sessionRow}>
                      <View style={styles.sessionIcon}>
                        <AppIcon name="laptop-outline" size={18} color="#5B6472" />
                      </View>
                      <View style={styles.sessionInfo}>
                        <Text style={styles.sessionTitle}>
                          {session.deviceLabel || session.userAgent || "Browser or device"}
                        </Text>
                        <Text style={styles.sessionMeta}>
                          {session.isCurrent ? "This session · " : ""}
                          Last active {new Date(session.lastSeenAt).toLocaleString()}
                        </Text>
                        <Text style={styles.sessionMeta}>
                          Expires {new Date(session.expiresAt).toLocaleString()}
                        </Text>
                      </View>
                      {session.isCurrent ? (
                        <Text style={styles.currentSession}>Current</Text>
                      ) : (
                        <Pressable
                          disabled={savingId === session.id}
                          onPress={() => void handleRevoke(session.id)}
                          style={styles.outlineButton}
                        >
                          <Text style={styles.revokeText}>
                            {savingId === session.id ? "Revoking…" : "Revoke"}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}

            {section === "Notifications" && (
              <UnavailablePanel
                title="Notification Preferences"
                message="Notification delivery is active, but preference controls are not yet available."
              />
            )}
            {section === "Payments & Payouts" && (
              <UnavailablePanel
                title="Payments & Payouts"
                message="Payment methods and payout preferences are not exposed by the current SkillNest API."
              />
            )}
            {section === "Availability" && (
              <UnavailablePanel
                title="Availability"
                message="Availability settings are not currently supported by the SkillNest API."
              />
            )}
            {section === "Danger Zone" && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Sign out of SkillNest</Text>
                <Text style={styles.cardDescription}>
                  End your current session on this device. You can sign in again at any time.
                </Text>
                <Pressable style={styles.dangerButton} onPress={() => void handleLogout()}>
                  <Text style={styles.dangerButtonText}>Sign Out</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function UnavailablePanel({ title, message }: { title: string; message: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardDescription}>{message}</Text>
      <View style={styles.unavailable}>
        <View style={styles.unavailableIcon}>
          <AppIcon name="time-outline" size={19} color="#EC1257" />
        </View>
        <Text style={styles.unavailableTitle}>Coming soon</Text>
        <Text style={styles.note}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7FB" },
  content: { paddingBottom: 64 },
  page: { width: "100%", maxWidth: 1080, alignSelf: "center", paddingHorizontal: 24, paddingTop: 32 },
  profileHeader: { flexDirection: "row", alignItems: "center", gap: 18, marginBottom: 32 },
  avatar: { width: 74, height: 74, borderRadius: 37, backgroundColor: "#0B1220", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  avatarText: { color: "#FFFFFF", fontFamily: "Manrope_800ExtraBold", fontSize: 26 },
  profileInfo: { flex: 1 },
  title: { color: "#10172A", fontFamily: "Manrope_800ExtraBold", fontSize: 22, marginBottom: 4 },
  email: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 13.5 },
  rolePill: { alignSelf: "flex-start", color: "#C10E48", backgroundColor: "#FDE8EF", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, fontFamily: "Inter_700Bold", fontSize: 11, marginTop: 7, overflow: "hidden" },
  layout: { flexDirection: "row", alignItems: "flex-start", gap: 32 },
  layoutMobile: { flexDirection: "column", gap: 16 },
  navigation: { width: 220, maxHeight: 420, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 10, flexGrow: 0 },
  navigationMobile: { width: "100%", maxHeight: 58 },
  navigationRow: { alignItems: "center", gap: 6 },
  navigationItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 10, marginBottom: 2 },
  navigationItemActive: { backgroundColor: "#FDE8EF" },
  navigationItemDanger: { marginTop: 8 },
  navigationText: { color: "#5B6472", fontFamily: "Inter_600SemiBold", fontSize: 13, flexShrink: 0 },
  navigationTextActive: { color: "#C10E48" },
  navigationTextDanger: { color: "#DC2626" },
  panelColumn: { flex: 1, minWidth: 0 },
  card: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E7E9F1", borderRadius: 14, padding: 28, marginBottom: 18 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16 },
  cardTitle: { color: "#10172A", fontFamily: "Manrope_700Bold", fontSize: 17, marginBottom: 6 },
  cardDescription: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 13, lineHeight: 19, marginBottom: 20 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#E7E9F1" },
  infoLabel: { color: "#5B6472", fontFamily: "Inter_500Medium", fontSize: 13 },
  infoValue: { color: "#10172A", fontFamily: "Inter_600SemiBold", fontSize: 13, textAlign: "right", flexShrink: 1 },
  note: { color: "#5B6472", fontFamily: "Inter_400Regular", fontSize: 12.5, lineHeight: 19, marginTop: 14 },
  link: { color: "#EC1257", fontFamily: "Inter_700Bold", fontSize: 12.5 },
  sessionRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#E7E9F1" },
  sessionIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#F6F7FB", alignItems: "center", justifyContent: "center" },
  sessionInfo: { flex: 1, minWidth: 0 },
  sessionTitle: { color: "#10172A", fontFamily: "Inter_600SemiBold", fontSize: 13 },
  sessionMeta: { color: "#93A0B4", fontFamily: "Inter_400Regular", fontSize: 11, lineHeight: 16, marginTop: 3 },
  currentSession: { color: "#166534", fontFamily: "Inter_700Bold", fontSize: 11 },
  outlineButton: { borderWidth: 1, borderColor: "#FEE2E2", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8 },
  revokeText: { color: "#DC2626", fontFamily: "Inter_600SemiBold", fontSize: 12 },
  inlineState: { alignItems: "flex-start", gap: 10 },
  error: { color: "#B42318", fontFamily: "Inter_500Medium", fontSize: 13 },
  unavailable: { alignItems: "center", borderWidth: 1, borderStyle: "dashed", borderColor: "#D5D9E4", borderRadius: 12, padding: 28 },
  unavailableIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#FDE8EF", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  unavailableTitle: { color: "#10172A", fontFamily: "Manrope_700Bold", fontSize: 15 },
  dangerButton: { alignSelf: "flex-start", backgroundColor: "#DC2626", paddingHorizontal: 20, paddingVertical: 11, borderRadius: 10 },
  dangerButtonText: { color: "#FFFFFF", fontFamily: "Inter_700Bold", fontSize: 13 },
});
