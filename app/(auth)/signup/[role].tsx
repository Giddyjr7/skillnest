import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { AppIcon } from "../../../src/components/AppIcon";
import { AuthField, AuthShell } from "../../../src/components/auth/AuthShell";
import { Button } from "../../../src/components/Button";
import { useUser } from "../../../src/context/UserContext";
import { useGoogleSignIn } from "../../../src/hooks/useGoogleSignIn";

type SignupRole = "client" | "freelancer";

export default function SignupDetailsScreen() {
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const { applyBackendSession, authError } = useUser();
  const selectedRole: SignupRole =
    role === "freelancer" ? "freelancer" : "client";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailSignupError, setEmailSignupError] = useState<string | null>(null);
  const googleSignIn = useGoogleSignIn(async (response) => {
    await applyBackendSession(response);
    const backendRole =
      response.user.role === "FREELANCER" ? "freelancer" : "client";
    router.replace(`/onboarding/${backendRole}`);
  });

  const isFreelancer = selectedRole === "freelancer";

  const handleSignup = () => {
    setEmailSignupError(
      "Email/password signup is not implemented in the backend yet.",
    );
  };

  const handleGoogleSignup = () => {
    void googleSignIn.start(isFreelancer ? "FREELANCER" : "CLIENT");
  };

  return (
    <AuthShell
      eyebrow={isFreelancer ? "Freelancer setup" : "Client setup"}
      title={
        isFreelancer
          ? "Create your seller profile"
          : "Create your client account"
      }
      subtitle={
        isFreelancer
          ? "Add your details so clients can discover and hire you."
          : "Add your details so you can post jobs and hire verified talent."
      }
      mobileHeadingInPanel
      hideMobileSubtitle
      mobilePanelVariant="glass"
      onMobileEyebrowPress={() => router.replace("/signup")}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sign up as a ${selectedRole} with Google`}
        onPress={handleGoogleSignup}
        disabled={googleSignIn.isStarting || googleSignIn.isPreparing}
        className="h-[54px] flex-row items-center justify-center gap-3 rounded-[14px] border border-white/25 bg-white/10 active:bg-white/15 md:border-border md:bg-white md:active:bg-bg-alt"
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
              : "Continue with Google"}
        </Text>
      </Pressable>

      {emailSignupError || googleSignIn.error || authError ? (
        <Text className="mb-4 mt-4 text-center text-[13px] text-red-600">
          {emailSignupError || googleSignIn.error || authError}
        </Text>
      ) : null}

      <View className="my-5 flex-row items-center gap-3">
        <View className="h-px flex-1 bg-white/25 md:bg-border" />
        <Text className="text-[12px] text-white/70 md:text-gray-muted">
          or continue with email
        </Text>
        <View className="h-px flex-1 bg-white/25 md:bg-border" />
      </View>

      <AuthField
        label="Full name"
        icon="person-outline"
        placeholder="Ada Lovelace"
        value={fullName}
        onChangeText={setFullName}
        mobileGlass
      />

      <AuthField
        label="Email address"
        icon="mail-outline"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
        mobileGlass
      />

      <AuthField
        label="Password"
        icon="lock-closed-outline"
        placeholder="Create a strong password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        mobileGlass
      />

      <Button
        title="Create Account"
        onPress={handleSignup}
        className="mb-5 h-[54px] rounded-[14px]"
      />

      <View className="flex-row justify-center">
        <Text className="text-white/75 md:text-gray-body">
          Already have an account?{" "}
        </Text>
        <Link href="/login">
          <Text className="font-inter-bold text-pink">Log in</Text>
        </Link>
      </View>
    </AuthShell>
  );
}
