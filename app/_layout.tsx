import { Stack } from 'expo-router';
import { 
  useFonts, 
  Inter_400Regular, 
  Inter_500Medium, 
  Inter_600SemiBold, 
  Inter_700Bold 
} from '@expo-google-fonts/inter';
import { 
  Manrope_500Medium, 
  Manrope_700Bold, 
  Manrope_800ExtraBold 
} from '@expo-google-fonts/manrope';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import '../global.css';

import { SavedProvider } from '../src/context/SavedContext';
import { UserProvider } from '../src/context/UserContext';
import { JobsProvider } from '../src/context/JobsContext';

import { AdminAuthProvider } from '../src/context/AdminAuthContext';

if (typeof window !== 'undefined') {
  WebBrowser.maybeCompleteAuthSession();
}

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Manrope_500Medium,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <UserProvider>
      <SavedProvider>
        <JobsProvider>
          <AdminAuthProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(app)" />
              <Stack.Screen name="admin" />
            </Stack>
          </AdminAuthProvider>
        </JobsProvider>
      </SavedProvider>
    </UserProvider>
  );
}
