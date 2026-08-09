import * as LocalAuthentication from 'expo-local-authentication';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, Platform, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';

const SESSION_DURATION_MS = 5 * 60 * 1000;

export function AuthGate({ children }: PropsWithChildren) {
  const theme = useTheme();
  const [unlocked, setUnlocked] = useState(Platform.OS === 'web');
  const [message, setMessage] = useState('Confirma tu identidad para acceder a tus tarjetas.');
  const authenticating = useRef(false);
  const appState = useRef(AppState.currentState);
  const lastAuthenticatedAt = useRef<number | null>(Platform.OS === 'web' ? Date.now() : null);

  const hasValidSession = useCallback(
    () => lastAuthenticatedAt.current !== null && Date.now() - lastAuthenticatedAt.current < SESSION_DURATION_MS,
    [],
  );

  const authenticate = useCallback(async () => {
    if (Platform.OS === 'web' || AppState.currentState !== 'active' || authenticating.current) return;
    if (hasValidSession()) {
      setUnlocked(true);
      return;
    }

    authenticating.current = true;
    setMessage('Esperando autenticación…');
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Desbloquear Tarjetas QR',
        promptSubtitle: 'Tus datos permanecen en este dispositivo',
        fallbackLabel: 'Usar código del dispositivo',
        cancelLabel: 'Cancelar',
        disableDeviceFallback: false,
      });
      if (result.success) {
        lastAuthenticatedAt.current = Date.now();
        setUnlocked(true);
        setMessage('Confirma tu identidad para acceder a tus tarjetas.');
      } else {
        setMessage(result.error === 'user_cancel' ? 'Autenticación cancelada. Inténtalo nuevamente.' : 'No fue posible verificar tu identidad. Usa la biometría o el código del dispositivo.');
      }
    } catch {
      setMessage('La autenticación no está disponible en este momento.');
    } finally {
      authenticating.current = false;
    }
  }, [hasValidSession]);

  useEffect(() => {
    if (!unlocked) authenticate();
  }, [authenticate, unlocked]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next: AppStateStatus) => {
      const movedToBackground = appState.current === 'active' && /inactive|background/.test(next);
      if (movedToBackground && !hasValidSession()) setUnlocked(false);
      if (next === 'active') {
        if (!hasValidSession()) setUnlocked(false);
        authenticate();
      }
      appState.current = next;
    });
    return () => subscription.remove();
  }, [authenticate, hasValidSession]);

  if (unlocked) return children;
  return <View style={[styles.container, { backgroundColor: theme.colors.background }]}><View style={[styles.icon, { backgroundColor: theme.colors.primaryContainer }]}><MaterialCommunityIcons name="shield-lock-outline" size={58} color={theme.colors.primary} /></View><Text variant="headlineMedium" style={styles.title}>Tus tarjetas, protegidas</Text><Text variant="bodyLarge" style={[styles.message, { color: theme.colors.onSurfaceVariant }]}>{message}</Text><Button mode="contained" icon="fingerprint" onPress={authenticate} contentStyle={styles.button}>Desbloquear</Button><Text variant="labelSmall" style={{ color: theme.colors.outline }}>En Expo Go para iOS, Face ID requiere un development build.</Text></View>;
}
const styles = StyleSheet.create({ container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 18 }, icon: { width: 112, height: 112, borderRadius: 38, alignItems: 'center', justifyContent: 'center' }, title: { fontWeight: '800', textAlign: 'center' }, message: { textAlign: 'center', maxWidth: 340 }, button: { height: 52, paddingHorizontal: 20 } });
