import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useAdminAuth } from '../../src/context/AdminAuthContext';
import { useGoogleSignIn } from '../../src/hooks/useGoogleSignIn';
import { AppIcon } from '../../src/components/AppIcon';

export default function AdminLoginScreen() {
  const router = useRouter();
  const { adminStatus, authError, applyAdminLogin, logoutAdmin } = useAdminAuth();

  const googleSignIn = useGoogleSignIn(async (response) => {
    await applyAdminLogin(response);
  });

  if (adminStatus === 'authenticated') {
    return <Redirect href="/admin" />;
  }

  const handleGoogleLogin = () => {
    void googleSignIn.start();
  };

  const handleReturnToConsumer = () => {
    router.replace('/');
  };

  const handleSignOut = () => {
    void logoutAdmin();
  };

  const isBusy =
    adminStatus === 'loading' || googleSignIn.isStarting || googleSignIn.isPreparing;
  const displayError = googleSignIn.error || authError;

  return (
    <ScrollView contentContainerStyle={styles.container} bounces={false}>
      <View style={styles.card}>
        <Image
          source={require('../../assets/navonext-logo-black.png')}
          style={{
            width: 135,
            height: 40,
            resizeMode: 'contain',
            alignSelf: 'center',
            marginBottom: 16,
          }}
        />

        <Text style={styles.title}>Admin Portal</Text>
        <Text style={styles.sub}>Restricted access — authorized staff sign-in only.</Text>

        {displayError ? (
          <View style={styles.errorBox}>
            <AppIcon name="alert-circle-outline" size={18} color="#FCA5A5" />
            <Text style={styles.errorText}>{displayError}</Text>
          </View>
        ) : null}

        {adminStatus === 'forbidden' ? (
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleSignOut}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryBtnText}>Sign Out & Switch Account</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.signInBtn, isBusy && styles.signInBtnDisabled]}
            onPress={handleGoogleLogin}
            disabled={isBusy}
            activeOpacity={0.85}
            accessibilityLabel="Sign in with Google"
          >
            {isBusy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <AppIcon name="logo-google" size={19} color="#FFFFFF" />
            )}
            <Text style={styles.signInBtnText}>
              {googleSignIn.isStarting
                ? 'Connecting to Google...'
                : googleSignIn.isPreparing
                  ? 'Preparing Google Sign-In...'
                  : adminStatus === 'loading'
                    ? 'Verifying Admin Access...'
                    : 'Sign In with Google'}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.noteBox}>
          <AppIcon name="lock-closed-outline" size={17} color="#B8C2D6" />
          <Text style={styles.noteText}>
            This portal is for authorized NavoNext staff only. Administrative permissions are verified server-side.
          </Text>
        </View>

        <View style={styles.footRow}>
          <Text style={styles.footText}>Not staff? </Text>
          <TouchableOpacity onPress={handleReturnToConsumer}>
            <Text style={styles.footLink}>Return to NavoNext</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: '100%',
    backgroundColor: '#0B1220',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#141F35',
    borderColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderRadius: 18,
    padding: 36,
    width: '100%',
    maxWidth: 420,
  },
  title: {
    color: '#FFFFFF',
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 22,
    textAlign: 'center',
    marginBottom: 6,
  },
  sub: {
    color: '#93A0B4',
    fontFamily: 'Inter_400Regular',
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: 24,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(220,38,38,0.16)',
    borderColor: 'rgba(248,113,113,0.35)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
  },
  errorText: {
    flex: 1,
    color: '#FCA5A5',
    fontFamily: 'Inter_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
  },
  signInBtn: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#EC1257',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  signInBtnDisabled: {
    opacity: 0.7,
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(236,18,87,0.1)',
    borderRadius: 10,
    padding: 12,
    marginTop: 22,
  },
  noteText: {
    flex: 1,
    color: 'rgba(255,255,255,0.75)',
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  footRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
  },
  footText: {
    color: '#93A0B4',
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
  footLink: {
    color: '#EC1257',
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
  },
});
