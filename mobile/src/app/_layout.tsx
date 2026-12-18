import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Colors } from '@/constants/theme';
import { AuthProvider } from '@/state/auth';
import { ProgramsProvider } from '@/state/program';
import { SessionsProvider } from '@/state/sessions';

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
            </Stack>
          </SessionsProvider>
        </ProgramsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
