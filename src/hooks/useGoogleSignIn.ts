import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const [isNonceLoading, setIsNonceLoading] = useState(false);
  const [nonceExpiresAt, setNonceExpiresAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const handledResponseRef = useRef<unknown>(null);

  const fetchNonce = useCallback(async (clearError = true) => {
    setIsNonceLoading(true);
    try {
      const nonceResponse = await issueGoogleNonce();
      setNonce(nonceResponse.nonce);
      setNonceExpiresAt(Date.now() + nonceResponse.expiresIn * 1000);
      if (clearError) setError(null);
    } catch (requestError) {
      setNonce(null);
      setNonceExpiresAt(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not prepare Google sign-in.",
      );
    } finally {
      setIsNonceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (googleClientIdsConfigured()) {
      void fetchNonce();
    }
  }, [fetchNonce]);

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

  const clearAttempt = () => {
    setNonce(null);
    setNonceExpiresAt(null);
    setPendingRole(undefined);
    setIsStarting(false);
  };

  const isPreparing = isNonceLoading || Boolean(nonce && !request);

  useEffect(() => {
    if (!response || response === handledResponseRef.current || isCompleting) {
      return;
    }
    if (response.type !== "success" && response.type !== "error") return;
    handledResponseRef.current = response;

    if (response.type === "success") {
      const idToken =
        response.params.id_token ?? response.authentication?.idToken;
      if (!idToken) {
        setError("Google did not return an ID token.");
        clearAttempt();
        void fetchNonce(false);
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
          setNonceExpiresAt(null);
          setPendingRole(undefined);
          setError(null);
        })
        .catch((signInError) => {
          setError(
            signInError instanceof Error
              ? signInError.message
              : "Google sign-in failed.",
          );
          clearAttempt();
          void fetchNonce(false);
        })
        .finally(() => {
          setIsStarting(false);
          setIsCompleting(false);
        });
    } else {
      setError(
        response.error?.message || "Google authentication was not completed.",
      );
      clearAttempt();
      void fetchNonce(false);
    }
  }, [response, nonce, pendingRole, isCompleting, fetchNonce, onSuccess]);

  const start = (role?: BackendRole) => {
    setError(null);
    if (!googleClientIdsConfigured()) {
      setError(
        "Google OAuth is not configured. Add the platform client ID to Expo environment variables.",
      );
      return;
    }

    if (!nonce) {
      setError("Google sign-in is preparing. Please try again in a moment.");
      if (!isNonceLoading) void fetchNonce(false);
      return;
    }

    if (!request) {
      setError("Google sign-in is still preparing. Please try again shortly.");
      return;
    }

    if (nonceExpiresAt !== null && nonceExpiresAt <= Date.now()) {
      setError("Google sign-in expired. Please try again when preparation finishes.");
      clearAttempt();
      void fetchNonce(false);
      return;
    }

    setPendingRole(role);
    setIsStarting(true);
    void promptAsync()
      .then((result) => {
        if (result.type === "cancel" || result.type === "dismiss") {
          clearAttempt();
          void fetchNonce();
        } else if (result.type === "locked") {
          setError("A Google sign-in window is already open.");
          clearAttempt();
          void fetchNonce(false);
        }
      })
      .catch((promptError) => {
        setError(
          promptError instanceof Error
            ? promptError.message
            : "Could not open Google sign-in.",
        );
        clearAttempt();
        void fetchNonce(false);
      });
  };

  return {
    start,
    isStarting,
    isPreparing,
    error,
    setError,
    configured: googleClientIdsConfigured(),
  };
}
