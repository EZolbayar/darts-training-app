import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Colors } from '@/constants/theme';
import { AuthProvider } from '@/state/auth';
import { ProgramsProvider } from '@/state/program';
import { SessionsProvider } from '@/state/sessions';
import { SocialProvider } from '@/state/social';

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.text,
    border: Colors.border,
    primary: Colors.primary,
  },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <ProgramsProvider>
          <SessionsProvider>
            <SocialProvider>
              <StatusBar style="light" />
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: Colors.background },
                  headerTintColor: Colors.text,
                  headerShadowVisible: false,
                  contentStyle: { backgroundColor: Colors.background },
                }}>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen
                  name="train"
                  options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }}
                />
                <Stack.Screen name="program/[id]" options={{ title: '', headerBackTitle: 'Буцах' }} />
                <Stack.Screen name="session/[id]" options={{ title: 'Бэлтгэлийн дүн', headerBackTitle: 'Буцах' }} />
                <Stack.Screen name="auth" options={{ title: 'Нэвтрэх', presentation: 'modal' }} />
                <Stack.Screen name="friends/add" options={{ title: 'Найз нэмэх', headerBackTitle: 'Буцах' }} />
                <Stack.Screen name="user/[id]" options={{ title: '', headerBackTitle: 'Буцах' }} />
                <Stack.Screen name="challenge/new" options={{ title: 'Шинэ сорилт', headerBackTitle: 'Буцах' }} />
                <Stack.Screen name="challenge/[id]" options={{ title: 'Сорилт', headerBackTitle: 'Буцах' }} />
                <Stack.Screen name="profile/edit" options={{ title: 'Профайл засах', headerBackTitle: 'Буцах' }} />
              </Stack>
            </SocialProvider>
          </SessionsProvider>
        </ProgramsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
