import { useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import * as Google from "expo-auth-session/providers/google";
import type { BackendRole } from "../services/apiTypes";
import { googleSignIn, issueGoogleNonce } from "../services/api";
import type { GoogleLoginResponse } from "../services/apiTypes";

export function googleClientIdsConfigured(): boolean {
  const id =
    Platform.OS === "ios"
      ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
      : Platform.OS === "android"
        ? process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID
        : process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  return Boolean(id?.trim());
}

export function useGoogleSignIn(
  onSuccess?: (response: GoogleLoginResponse) => void | Promise<void>,
) {
  const [nonce, setNonce] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<BackendRole | undefined>();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const promptedNonceRef = useRef<string | null>(null);

  const config = useMemo(
    () => ({
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      extraParams: nonce ? { nonce } : undefined,
      selectAccount: true,
    }),
    [nonce],
  );

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest(config);

  useEffect(() => {
    let cancelled = false;
    if (!nonce || !pendingRole || !request) return;
    if (promptedNonceRef.current === nonce) return;
    promptedNonceRef.current = nonce;

    void promptAsync().then((result) => {
      if (cancelled) return;
      if (result.type === "cancel" || result.type === "dismiss") {
        setIsStarting(false);
        setPendingRole(undefined);
        setNonce(null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [nonce, pendingRole, request, promptAsync]);

  useEffect(() => {
    if (!response || isCompleting) return;

    if (response.type === "success") {
      const idToken =
        response.params.id_token ?? response.authentication?.idToken;
      if (!idToken) {
        setError("Google did not return an ID token.");
        setNonce(null);
        setPendingRole(undefined);
        setIsStarting(false);
        return;
      }

      setIsCompleting(true);
      void googleSignIn({
        idToken,
        nonce: nonce ?? "",
        role: pendingRole,
        deviceLabel: Platform.OS,
      })
        .then(async (signInResponse) => {
          await onSuccess?.(signInResponse);
          setNonce(null);
          setPendingRole(undefined);
          setError(null);
        })
        .catch((signInError) => {
          setError(
            signInError instanceof Error
              ? signInError.message
              : "Google sign-in failed.",
          );
        })
        .finally(() => {
          setIsStarting(false);
          setIsCompleting(false);
        });
    } else if (response.type === "error") {
      setError("Google authentication was not completed.");
      setNonce(null);
      setPendingRole(undefined);
      setIsStarting(false);
    }
  }, [response, nonce, pendingRole, isCompleting]);

  const start = async (role?: BackendRole) => {
    setError(null);
    if (!googleClientIdsConfigured()) {
      setError(
        "Google OAuth is not configured. Add the platform client ID to Expo environment variables.",
      );
      return;
    }

    setIsStarting(true);
    promptedNonceRef.current = null;
    try {
      const nonceResponse = await issueGoogleNonce();
      setPendingRole(role);
      setNonce(nonceResponse.nonce);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not start Google sign-in.",
      );
      setIsStarting(false);
    }
  };

  return {
    start,
    isStarting,
    error,
    setError,
    configured: googleClientIdsConfigured(),
  };
}
