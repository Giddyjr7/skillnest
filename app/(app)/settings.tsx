import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { AppIcon, type AppIconName } from "../../src/components/AppIcon";
import {
  createFreelancerLink,
  createPortfolioItem,
  deleteFreelancerLink,
  deletePortfolioItem,
  getCurrentUser,
  getFreelancerProfile,
  listMyLinks,
  listMyPortfolio,
  listSessions,
  revokeSession,
  SessionExpiredError,
  updateFreelancerLink,
  updateMyClientProfile,
  updateMyFreelancerProfile,
  updatePortfolioItem,
} from "../../src/services/api";
import type {
  AvailabilityStatus,
  FreelancerLink,
  PortfolioItem,
  SessionSummary,
} from "../../src/services/apiTypes";
import { useUser } from "../../src/context/UserContext";

type SettingsSection =
  | "Profile Info"
  | "Security"
  | "Notifications"
  | "Payments & Payouts"
  | "Availability"
  | "Account";

const SECTIONS: { label: SettingsSection; icon: AppIconName }[] = [
  { label: "Profile Info", icon: "person-outline" },
  { label: "Security", icon: "lock-closed-outline" },
  { label: "Notifications", icon: "notifications-outline" },
  { label: "Payments & Payouts", icon: "card-outline" },
  { label: "Availability", icon: "time-outline" },
  { label: "Account", icon: "settings-outline" },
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

  const [displayNameInput, setDisplayNameInput] = useState(user.name || "");
  const [clientCompanyInput, setClientCompanyInput] = useState("");
  const [clientLocationInput, setClientLocationInput] = useState("");
  const [clientIndustryInput, setClientIndustryInput] = useState("");
  const [clientBioInput, setClientBioInput] = useState("");
  const [headlineInput, setHeadlineInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [hourlyRateInput, setHourlyRateInput] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [bioInput, setBioInput] = useState("");
  const [availabilityInput, setAvailabilityInput] =
    useState<AvailabilityStatus>("AVAILABLE");
  const [savingProfile, setSavingProfile] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);
  const [editingPortfolioId, setEditingPortfolioId] = useState<string | null>(null);
  const [pTitle, setPTitle] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pMediaUrl, setPMediaUrl] = useState("");
  const [pProjectUrl, setPProjectUrl] = useState("");
  const [savingPortfolio, setSavingPortfolio] = useState(false);
  const [portfolioMessage, setPortfolioMessage] = useState<string | null>(null);

  const [links, setLinks] = useState<FreelancerLink[]>([]);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [lLabel, setLLabel] = useState("");
  const [lUrl, setLUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  const loadFreelancerProfile = useCallback(async () => {
    if (user.role !== "FREELANCER" || !user.id) return;
    setLoadingProfile(true);
    try {
      const p = await getFreelancerProfile(user.id);
      setDisplayNameInput(p.displayName || "");
      setHeadlineInput(p.headline || "");
      setLocationInput(p.location || "");
      setCategoryInput(p.category || "");
      setHourlyRateInput(
        p.hourlyRateCents !== null ? String(Math.round(p.hourlyRateCents / 100)) : "",
      );
      setSkillsInput(p.skills.join(", "));
      setBioInput(p.bio || "");
      setAvailabilityInput(p.availabilityStatus);
      const [myPort, myLinks] = await Promise.all([
        listMyPortfolio(),
        listMyLinks(),
      ]);
      setPortfolioItems(myPort);
      setLinks(myLinks);
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [logout, user.id, user.role]);

  useEffect(() => {
    void loadFreelancerProfile();
  }, [loadFreelancerProfile]);

  const loadClientProfile = useCallback(async () => {
    if (user.role !== "CLIENT") return;
    setLoadingProfile(true);
    try {
      const me = await getCurrentUser();
      const profile = me.profile as {
        displayName?: string | null;
        company?: string | null;
        location?: string | null;
        industry?: string | null;
        bio?: string | null;
      };
      setDisplayNameInput(profile.displayName || "");
      setClientCompanyInput(profile.company || "");
      setClientLocationInput(profile.location || "");
      setClientIndustryInput(profile.industry || "");
      setClientBioInput(profile.bio || "");
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [logout, user.role]);

  useEffect(() => {
    void loadClientProfile();
  }, [loadClientProfile]);

  const inputStyle = {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
  };

  const handleSaveClientProfile = async () => {
    const trimmed = displayNameInput.trim();
    if (trimmed.length < 2) {
      setProfileMessage("Display name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      await updateMyClientProfile({
        displayName: trimmed,
        company: clientCompanyInput.trim(),
        location: clientLocationInput.trim(),
        industry: clientIndustryInput.trim(),
        bio: clientBioInput.trim(),
      });
      setProfileMessage("Client profile updated.");
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setProfileMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save client profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePortfolio = async () => {
    if (pTitle.trim().length < 2) {
      setPortfolioMessage("Project title must be at least 2 characters.");
      return;
    }
    setSavingPortfolio(true);
    setPortfolioMessage(null);
    try {
      const payload = {
        title: pTitle.trim(),
        description: pDesc.trim() || undefined,
        mediaUrl: pMediaUrl.trim() || undefined,
        projectUrl: pProjectUrl.trim() || undefined,
      };
      if (editingPortfolioId) {
        await updatePortfolioItem(editingPortfolioId, payload);
        setPortfolioMessage("Portfolio project updated.");
      } else {
        await createPortfolioItem(payload);
        setPortfolioMessage("Portfolio project added.");
      }
      setEditingPortfolioId(null);
      setPTitle("");
      setPDesc("");
      setPMediaUrl("");
      setPProjectUrl("");
      setPortfolioItems(await listMyPortfolio());
    } catch (requestError) {
      setPortfolioMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save portfolio project.",
      );
    } finally {
      setSavingPortfolio(false);
    }
  };

  const handleDeletePortfolio = async (itemId: string) => {
    try {
      await deletePortfolioItem(itemId);
      setPortfolioItems((prev) => prev.filter((item) => item.id !== itemId));
    } catch (requestError) {
      setPortfolioMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete portfolio project.",
      );
    }
  };

  const handleSaveLink = async () => {
    if (!lLabel.trim() || !lUrl.trim()) {
      setLinkMessage("Label and URL are required.");
      return;
    }
    setSavingLink(true);
    setLinkMessage(null);
    try {
      const payload = { label: lLabel.trim(), url: lUrl.trim() };
      if (editingLinkId) {
        await updateFreelancerLink(editingLinkId, payload);
        setLinkMessage("External link updated.");
      } else {
        await createFreelancerLink(payload);
        setLinkMessage("External link added.");
      }
      setEditingLinkId(null);
      setLLabel("");
      setLUrl("");
      setLinks(await listMyLinks());
    } catch (requestError) {
      setLinkMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save external link.",
      );
    } finally {
      setSavingLink(false);
    }
  };

  const handleDeleteLink = async (linkId: string) => {
    try {
      await deleteFreelancerLink(linkId);
      setLinks((prev) => prev.filter((item) => item.id !== linkId));
    } catch (requestError) {
      setLinkMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete external link.",
      );
    }
  };

  const handleSaveFreelancerProfile = async () => {
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      const rateDollars = Number(hourlyRateInput);
      const hourlyRateCents =
        hourlyRateInput.trim() && Number.isFinite(rateDollars) && rateDollars >= 0
          ? Math.round(rateDollars * 100)
          : undefined;
      const skills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      await updateMyFreelancerProfile({
        displayName: displayNameInput.trim() || undefined,
        headline: headlineInput.trim(),
        location: locationInput.trim(),
        category: categoryInput.trim(),
        hourlyRateCents,
        skills,
        bio: bioInput.trim(),
        availabilityStatus: availabilityInput,
      });
      setProfileMessage("Freelancer profile updated.");
    } catch (requestError) {
      if (requestError instanceof SessionExpiredError) {
        await logout();
        return;
      }
      setProfileMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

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
              const danger = false;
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
                {user.role === "FREELANCER" ? (
                  <View style={{ marginTop: 18, gap: 10 }}>
                    <Text style={styles.cardTitle}>Public Freelancer Profile</Text>
                    <TextInput
                      style={inputStyle}
                      placeholder="Display name"
                      value={displayNameInput}
                      onChangeText={setDisplayNameInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Headline (e.g. Brand Designer)"
                      value={headlineInput}
                      onChangeText={setHeadlineInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Location (e.g. Lisbon, PT)"
                      value={locationInput}
                      onChangeText={setLocationInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Category (e.g. Graphic Design)"
                      value={categoryInput}
                      onChangeText={setCategoryInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Hourly rate in USD (e.g. 85)"
                      keyboardType="numeric"
                      value={hourlyRateInput}
                      onChangeText={setHourlyRateInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Skills (comma-separated)"
                      value={skillsInput}
                      onChangeText={setSkillsInput}
                    />
                    <TextInput
                      style={[inputStyle, { minHeight: 80, textAlignVertical: "top" }]}
                      placeholder="Short biography"
                      multiline
                      value={bioInput}
                      onChangeText={setBioInput}
                    />
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {(["AVAILABLE", "BUSY", "AWAY"] as const).map((st) => (
                        <Pressable
                          key={st}
                          onPress={() => setAvailabilityInput(st)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 7,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor:
                              availabilityInput === st ? "#EC1257" : "#E2E8F0",
                            backgroundColor:
                              availabilityInput === st ? "#FDE8EF" : "#FFFFFF",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color:
                                availabilityInput === st ? "#C10E48" : "#5B6472",
                            }}
                          >
                            {st}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    {profileMessage ? (
                      <Text style={styles.note}>{profileMessage}</Text>
                    ) : null}
                    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                      <Pressable
                        onPress={() => void handleSaveFreelancerProfile()}
                        disabled={savingProfile || loadingProfile}
                        style={{
                          backgroundColor: "#0B1220",
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 10,
                        }}
                      >
                        <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
                          {savingProfile ? "Saving..." : "Save Public Profile"}
                        </Text>
                      </Pressable>
                      {user.id ? (
                        <Pressable
                          onPress={() => router.push(`/talent/${user.id}`)}
                          style={{
                            backgroundColor: "#FFFFFF",
                            borderWidth: 1,
                            borderColor: "#E2E8F0",
                            paddingHorizontal: 16,
                            paddingVertical: 10,
                            borderRadius: 10,
                          }}
                        >
                          <Text style={{ color: "#10172A", fontWeight: "700", fontSize: 13 }}>
                            View Public Profile
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    <View style={{ marginTop: 18, gap: 10, borderTopWidth: 1, borderTopColor: "#E7E9F1", paddingTop: 16 }}>
                      <Text style={styles.cardTitle}>Portfolio Projects</Text>
                      <TextInput
                        style={inputStyle}
                        placeholder="Project title"
                        value={pTitle}
                        onChangeText={setPTitle}
                      />
                      <TextInput
                        style={inputStyle}
                        placeholder="Short description (optional)"
                        value={pDesc}
                        onChangeText={setPDesc}
                      />
                      <TextInput
                        style={inputStyle}
                        placeholder="Image URL (https://...)"
                        value={pMediaUrl}
                        onChangeText={setPMediaUrl}
                      />
                      <TextInput
                        style={inputStyle}
                        placeholder="Project URL (https://..., optional)"
                        value={pProjectUrl}
                        onChangeText={setPProjectUrl}
                      />
                      {portfolioMessage ? (
                        <Text style={styles.note}>{portfolioMessage}</Text>
                      ) : null}
                      <Pressable
                        onPress={() => void handleSavePortfolio()}
                        disabled={savingPortfolio}
                        style={{
                          alignSelf: "flex-start",
                          backgroundColor: "#EC1257",
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 10,
                        }}
                      >
                        <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
                          {savingPortfolio
                            ? "Saving..."
                            : editingPortfolioId
                              ? "Update Project"
                              : "Add Project"}
                        </Text>
                      </Pressable>
                      {portfolioItems.length === 0 ? (
                        <Text style={styles.note}>No portfolio projects yet.</Text>
                      ) : (
                        portfolioItems.map((item) => (
                          <View
                            key={item.id}
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                              alignItems: "center",
                              paddingVertical: 8,
                              borderBottomWidth: 1,
                              borderBottomColor: "#E7E9F1",
                            }}
                          >
                            <Text style={{ fontWeight: "600", color: "#10172A", flex: 1 }}>
                              {item.title}
                            </Text>
                            <View style={{ flexDirection: "row", gap: 12 }}>
                              <Pressable
                                onPress={() => {
                                  setEditingPortfolioId(item.id);
                                  setPTitle(item.title);
                                  setPDesc(item.description || "");
                                  setPMediaUrl(item.mediaUrl || "");
                                  setPProjectUrl(item.projectUrl || "");
                                }}
                              >
                                <Text style={styles.link}>Edit</Text>
                              </Pressable>
                              <Pressable onPress={() => void handleDeletePortfolio(item.id)}>
                                <Text style={{ color: "#DC2626", fontWeight: "600" }}>Delete</Text>
                              </Pressable>
                            </View>
                          </View>
                        ))
                      )}
                    </View>

                    <View style={{ marginTop: 18, gap: 10, borderTopWidth: 1, borderTopColor: "#E7E9F1", paddingTop: 16 }}>
                      <Text style={styles.cardTitle}>External Links</Text>
                      <TextInput
                        style={inputStyle}
                        placeholder="Label (e.g. GitHub, Behance, Website)"
                        value={lLabel}
                        onChangeText={setLLabel}
                      />
                      <TextInput
                        style={inputStyle}
                        placeholder="URL (https://...)"
                        value={lUrl}
                        onChangeText={setLUrl}
                      />
                      {linkMessage ? <Text style={styles.note}>{linkMessage}</Text> : null}
                      <Pressable
                        onPress={() => void handleSaveLink()}
                        disabled={savingLink}
                        style={{
                          alignSelf: "flex-start",
                          backgroundColor: "#0B1220",
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          borderRadius: 10,
                        }}
                      >
                        <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
                          {savingLink
                            ? "Saving..."
                            : editingLinkId
                              ? "Update Link"
                              : "Add Link"}
                        </Text>
                      </Pressable>
                      {links.length === 0 ? (
                        <Text style={styles.note}>No external links added yet.</Text>
                      ) : (
                        links.map((lk) => (
                          <View
                            key={lk.id}
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                              alignItems: "center",
                              paddingVertical: 8,
                              borderBottomWidth: 1,
                              borderBottomColor: "#E7E9F1",
                            }}
                          >
                            <Text style={{ fontWeight: "600", color: "#10172A", flex: 1 }}>
                              {lk.label} ({lk.url})
                            </Text>
                            <View style={{ flexDirection: "row", gap: 12 }}>
                              <Pressable
                                onPress={() => {
                                  setEditingLinkId(lk.id);
                                  setLLabel(lk.label);
                                  setLUrl(lk.url);
                                }}
                              >
                                <Text style={styles.link}>Edit</Text>
                              </Pressable>
                              <Pressable onPress={() => void handleDeleteLink(lk.id)}>
                                <Text style={{ color: "#DC2626", fontWeight: "600" }}>Delete</Text>
                              </Pressable>
                            </View>
                          </View>
                        ))
                      )}
                    </View>
                  </View>
                ) : (
                  <View style={{ marginTop: 18, gap: 10 }}>
                    <Text style={styles.cardTitle}>Client Profile</Text>
                    <TextInput
                      style={inputStyle}
                      placeholder="Full name / Display name"
                      value={displayNameInput}
                      onChangeText={setDisplayNameInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Company / Organization (optional)"
                      value={clientCompanyInput}
                      onChangeText={setClientCompanyInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Location (e.g. London, UK)"
                      value={clientLocationInput}
                      onChangeText={setClientLocationInput}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder="Industry / Category (e.g. SaaS, E-commerce)"
                      value={clientIndustryInput}
                      onChangeText={setClientIndustryInput}
                    />
                    <TextInput
                      style={[inputStyle, { minHeight: 80, textAlignVertical: "top" }]}
                      placeholder="About you or your business"
                      multiline
                      value={clientBioInput}
                      onChangeText={setClientBioInput}
                    />
                    {profileMessage ? (
                      <Text style={styles.note}>{profileMessage}</Text>
                    ) : null}
                    <Pressable
                      onPress={() => void handleSaveClientProfile()}
                      disabled={savingProfile}
                      style={{
                        alignSelf: "flex-start",
                        backgroundColor: "#0B1220",
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 10,
                      }}
                    >
                      <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>
                        {savingProfile ? "Saving..." : "Save Client Profile"}
                      </Text>
                    </Pressable>
                  </View>
                )}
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
            {section === "Account" && (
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
