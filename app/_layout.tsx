import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import 'react-native-reanimated';

import { AuthGate } from '@/components/auth-gate';
import { CardsProvider } from '@/src/context/cards-context';
import { darkTheme, lightTheme } from '@/src/theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const theme = scheme === 'dark' ? darkTheme : lightTheme;
  return (
    <PaperProvider theme={theme}>
      <CardsProvider>
        <AuthGate>
          <Stack screenOptions={{ headerShadowVisible: false, headerStyle: { backgroundColor: theme.colors.background }, headerTintColor: theme.colors.onBackground }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="card-form" options={{ presentation: 'modal', title: 'Tarjeta' }} />
            <Stack.Screen name="card/[id]" options={{ title: 'Detalles' }} />
          </Stack>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        </AuthGate>
      </CardsProvider>
    </PaperProvider>
  );
}
