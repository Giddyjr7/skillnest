import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { AppIcon } from '../../src/components/AppIcon';
import {
  ApiError,
  getMyVerification,
  SessionExpiredError,
  submitMyVerification,
} from '../../src/services/api';
import type { MyVerificationResponse } from '../../src/services/apiTypes';

export default function MyVerificationScreen() {
  const router = useRouter();
  const [data, setData] = useState<MyVerificationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState('');
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadVerification = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getMyVerification();
      setData(res);
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        setError('Your session has expired. Please sign in again.');
      } else if (err instanceof ApiError) {
        setError(
          err.status >= 500
            ? 'The verification service is temporarily unavailable. Please try again.'
            : err.message,
        );
      } else {
        setError('Network error: unable to reach the server. Please check your connection.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVerification();
  }, [loadVerification]);

  const handleSubmit = async () => {
    const trimmedCategory = category.trim();
    const trimmedSummary = summary.trim();

    if (trimmedCategory.length < 2 || trimmedCategory.length > 120) {
      setFormError('Category must be between 2 and 120 characters.');
      return;
    }
    if (trimmedSummary.length < 10 || trimmedSummary.length > 1000) {
      setFormError('Summary must be between 10 and 1,000 characters.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setSuccessMsg(null);
    try {
      await submitMyVerification(trimmedCategory, trimmedSummary);
      setCategory('');
      setSummary('');
      setShowForm(false);
      setSuccessMsg('Your verification request has been submitted for review.');
      await loadVerification();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to submit verification.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const status = data?.currentStatus ?? null;
  const latest = data?.latestSubmission ?? null;
  const canSubmit = status === null || status === 'REJECTED';

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <AppIcon name="arrow-back-outline" size={18} color="#10172A" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
      </View>

      <Text style={styles.title}>My Verification</Text>
      <Text style={styles.subtitle}>
        Verify your NavoNext account to build trust with clients and freelancers.
      </Text>

      {successMsg ? (
        <View style={styles.successBox}>
          <AppIcon name="checkmark-circle-outline" size={18} color="#166534" />
          <Text style={styles.successText}>{successMsg}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.cardCenter}>
          <ActivityIndicator size="large" color="#EC1257" />
          <Text style={styles.mutedText}>Loading verification status...</Text>
        </View>
      ) : error ? (
        <View style={styles.cardCenter}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.primaryBtn} onPress={() => void loadVerification()}>
            <Text style={styles.primaryBtnText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* STATUS CARD */}
          <View style={styles.card}>
            <View style={styles.statusHeader}>
              <Text style={styles.cardTitle}>Verification Status</Text>
              <View
                style={[
                  styles.badge,
                  status === 'APPROVED'
                    ? styles.badgeGreen
                    : status === 'PENDING'
                      ? styles.badgeAmber
                      : status === 'REJECTED'
                        ? styles.badgeRed
                        : styles.badgeGray,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    status === 'APPROVED'
                      ? styles.badgeTextGreen
                      : status === 'PENDING'
                        ? styles.badgeTextAmber
                        : status === 'REJECTED'
                          ? styles.badgeTextRed
                          : styles.badgeTextGray,
                  ]}
                >
                  {status ?? 'NOT VERIFIED'}
                </Text>
              </View>
            </View>

            {status === null && (
              <View style={{ gap: 10 }}>
                <Text style={styles.bodyText}>
                  Account verification helps establish credibility on NavoNext and signals that your profile has been reviewed by our team.
                </Text>
                {!showForm && (
                  <Pressable style={styles.primaryBtn} onPress={() => setShowForm(true)}>
                    <Text style={styles.primaryBtnText}>Begin Verification</Text>
                  </Pressable>
                )}
              </View>
            )}

            {status === 'PENDING' && latest && (
              <View style={{ gap: 6 }}>
                <Text style={styles.bodyText}>
                  Your verification request is currently awaiting review by a NavoNext administrator. You cannot submit another request while one is pending.
                </Text>
                <Text style={styles.metaText}>Category: {latest.category}</Text>
                <Text style={styles.metaText}>
                  Submitted: {new Date(latest.createdAt).toLocaleDateString()}
                </Text>
              </View>
            )}

            {status === 'APPROVED' && latest && (
              <View style={{ gap: 6 }}>
                <Text style={styles.bodyText}>
                  Your NavoNext account is verified.
                </Text>
                <Text style={styles.metaText}>Category: {latest.category}</Text>
                {latest.reviewedAt ? (
                  <Text style={styles.metaText}>
                    Approved: {new Date(latest.reviewedAt).toLocaleDateString()}
                  </Text>
                ) : null}
              </View>
            )}

            {status === 'REJECTED' && latest && (
              <View style={{ gap: 10 }}>
                <Text style={styles.bodyText}>
                  Your previous verification request was not approved. You may update your information and submit again.
                </Text>
                {latest.decisionReason ? (
                  <View style={styles.reasonBox}>
                    <Text style={styles.reasonLabel}>Rejection Reason</Text>
                    <Text style={styles.reasonText}>{latest.decisionReason}</Text>
                  </View>
                ) : null}
                {!showForm && (
                  <Pressable style={styles.primaryBtn} onPress={() => setShowForm(true)}>
                    <Text style={styles.primaryBtnText}>Submit Again</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          {/* SUBMISSION FORM */}
          {canSubmit && showForm && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Submit Verification Details</Text>
              <Text style={styles.label}>Category (2–120 characters)</Text>
              <TextInput
                style={styles.input}
                value={category}
                onChangeText={setCategory}
                placeholder="e.g. Design, Software Engineering, Copywriting"
                placeholderTextColor="#93A0B4"
                maxLength={120}
              />
              <Text style={styles.charCount}>{category.trim().length}/120</Text>

              <Text style={styles.label}>Verification Summary (10–1,000 characters)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={summary}
                onChangeText={setSummary}
                placeholder="Describe your professional background, portfolio, or identity details for review..."
                placeholderTextColor="#93A0B4"
                multiline
                maxLength={1000}
              />
              <Text style={styles.charCount}>{summary.trim().length}/1000</Text>

              {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

              <View style={styles.formActions}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => {
                    setShowForm(false);
                    setFormError(null);
                  }}
                  disabled={submitting}
                >
                  <Text style={styles.secondaryBtnText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryBtn, submitting && styles.btnDisabled]}
                  onPress={() => void handleSubmit()}
                  disabled={submitting}
                >
                  <Text style={styles.primaryBtnText}>
                    {submitting ? 'Submitting...' : 'Submit for Review'}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* HISTORY */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Verification History</Text>
            {!data?.history.length ? (
              <Text style={styles.mutedText}>No verification submissions yet.</Text>
            ) : (
              data.history.map((item) => (
                <View key={item.id} style={styles.historyRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyCat}>{item.category}</Text>
                    <Text style={styles.metaText}>
                      {new Date(item.createdAt).toLocaleDateString()} · {item.status}
                    </Text>
                    {item.decisionReason ? (
                      <Text style={styles.metaText}>Reason: {item.decisionReason}</Text>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F7FB' },
  container: { padding: 24, maxWidth: 760, width: '100%', alignSelf: 'center', gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  backText: { fontFamily: 'Inter_600SemiBold', fontSize: 13.5, color: '#10172A' },
  title: { fontFamily: 'Manrope_800ExtraBold', fontSize: 24, color: '#10172A' },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#5B6472', marginBottom: 4 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 20, gap: 10 },
  cardCenter: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E7E9F1', padding: 32, alignItems: 'center', gap: 12 },
  statusHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: 'Manrope_700Bold', fontSize: 16, color: '#10172A' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 },
  badgeGreen: { backgroundColor: '#DCFCE7' },
  badgeAmber: { backgroundColor: '#FEF3C7' },
  badgeRed: { backgroundColor: '#FEE2E2' },
  badgeGray: { backgroundColor: '#F1F5F9' },
  badgeText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  badgeTextGreen: { color: '#166534' },
  badgeTextAmber: { color: '#D97706' },
  badgeTextRed: { color: '#DC2626' },
  badgeTextGray: { color: '#5B6472' },
  bodyText: { fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#10172A', lineHeight: 20 },
  metaText: { fontFamily: 'Inter_400Regular', fontSize: 12.5, color: '#5B6472' },
  mutedText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#93A0B4' },
  reasonBox: { backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#FECACA' },
  reasonLabel: { fontFamily: 'Inter_700Bold', fontSize: 12, color: '#DC2626', marginBottom: 4 },
  reasonText: { fontFamily: 'Inter_400Regular', fontSize: 13, color: '#7F1D1D' },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#10172A', marginTop: 4 },
  input: { borderWidth: 1.5, borderColor: '#E7E9F1', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'Inter_400Regular', fontSize: 13.5, color: '#10172A', backgroundColor: '#FFFFFF' },
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  charCount: { fontFamily: 'Inter_400Regular', fontSize: 11.5, color: '#93A0B4', textAlign: 'right' },
  formActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  primaryBtn: { backgroundColor: '#EC1257', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', alignSelf: 'flex-start' },
  primaryBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 13.5 },
  secondaryBtn: { borderWidth: 1, borderColor: '#E7E9F1', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center' },
  secondaryBtnText: { color: '#10172A', fontFamily: 'Inter_600SemiBold', fontSize: 13.5 },
  btnDisabled: { opacity: 0.6 },
  errorText: { fontFamily: 'Inter_500Medium', fontSize: 13, color: '#DC2626' },
  successBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#DCFCE7', borderRadius: 10, padding: 12 },
  successText: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13, color: '#166534' },
  historyRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E7E9F1' },
  historyCat: { fontFamily: 'Inter_600SemiBold', fontSize: 13.5, color: '#10172A' },
});
