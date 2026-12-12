import { Link, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { AppIcon } from "../../src/components/AppIcon";
import { AuthField, AuthShell } from "../../src/components/auth/AuthShell";
import { Button } from "../../src/components/Button";
import { useUser } from "../../src/context/UserContext";
import { useGoogleSignIn } from "../../src/hooks/useGoogleSignIn";

export default function LoginScreen() {
  const router = useRouter();
  const { applyBackendSession, authError, authStatus } = useUser();
  const [rememberMe, setRememberMe] = useState(false);
  const [emailLoginError, setEmailLoginError] = useState<string | null>(null);
  const googleSignIn = useGoogleSignIn(async (response) => {
    await applyBackendSession(response);
    router.replace("/home");
  });

  useEffect(() => {
    if (authStatus === "authenticated") {
      router.replace("/home");
    }
  }, [authStatus, router]);

  const handleLogin = () => {
    setEmailLoginError(
      "Email/password authentication is not implemented in the backend yet.",
    );
  };

  const handleGoogleLogin = () => {
    setEmailLoginError(null);
    void googleSignIn.start();
  };

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Login to NavoNext"
      mobilePanelVariant="glass"
    >
      <AuthField
        label="Email address"
        icon="mail-outline"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        mobileGlass
      />

      <AuthField
        label="Password"
        icon="lock-closed-outline"
        placeholder="Enter your password"
        secureTextEntry
        mobileGlass
      />

      <View className="mb-7 flex-row items-center justify-between">
        <Pressable
          onPress={() => setRememberMe(!rememberMe)}
          className="flex-row items-center gap-2 cursor-pointer"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: rememberMe }}
        >
          <View
            className={`h-[18px] w-[18px] items-center justify-center rounded-[6px] border ${
              rememberMe
                ? "border-pink bg-pink"
                : "border-white/30 bg-white/10 md:border-border md:bg-white"
            }`}
          >
            {rememberMe && (
              <AppIcon name="checkmark-outline" size={12} color="#FFFFFF" />
            )}
          </View>
          <Text className="text-[13px] text-white md:text-gray-body">
            Remember me
          </Text>
        </Pressable>
        <Link href="/forgot-password">
          <Text className="text-[13px] font-inter-bold text-pink">
            Forgot password?
          </Text>
        </Link>
      </View>

      <Button
        title="Log In"
        onPress={handleLogin}
        className="mb-4 h-[54px] rounded-[14px]"
      />

      {emailLoginError || googleSignIn.error || authError ? (
        <Text className="mb-4 text-center text-[13px] text-red-600">
          {emailLoginError || googleSignIn.error || authError}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign in with Google"
        onPress={handleGoogleLogin}
        disabled={googleSignIn.isStarting || googleSignIn.isPreparing}
        className="mb-6 h-[54px] flex-row items-center justify-center gap-3 rounded-[14px] border border-white/25 bg-white/10 active:bg-white/15 md:border-border md:bg-white md:active:bg-bg-alt"
      >
        {googleSignIn.isStarting || googleSignIn.isPreparing ? (
          <ActivityIndicator size="small" color="#4285F4" />
        ) : (
          <AppIcon name="logo-google" size={21} color="#4285F4" />
        )}
        <Text className="font-inter-bold text-[14.5px] text-white md:text-ink">
          {googleSignIn.isStarting
            ? "Connecting to Google..."
            : googleSignIn.isPreparing
              ? "Preparing Google sign-in..."
              : "Sign in with Google"}
        </Text>
      </Pressable>

      <View className="flex-row justify-center">
        <Text className="text-white md:text-gray-body">
          Don't have an account?{" "}
        </Text>
        <Link href="/signup">
          <Text className="font-inter-bold text-pink">Sign up</Text>
        </Link>
      </View>
    </AuthShell>
  );
}
