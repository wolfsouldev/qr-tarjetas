import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTheme } from 'react-native-paper';
import { HapticTab } from '@/components/haptic-tab';

export default function TabLayout() {
  const theme = useTheme();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarButton: HapticTab, tabBarActiveTintColor: theme.colors.primary, tabBarInactiveTintColor: theme.colors.onSurfaceVariant, tabBarStyle: { height: 68, paddingTop: 7, paddingBottom: 8, borderTopWidth: 0, backgroundColor: theme.colors.elevation.level2 }, tabBarLabelStyle: { fontWeight: '700' } }}>
      <Tabs.Screen name="index" options={{ title: 'Tarjetas', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="credit-card-multiple-outline" color={color} size={size} /> }} />
      <Tabs.Screen name="generate" options={{ title: 'Generar QR', tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="qrcode" color={color} size={size} /> }} />
    </Tabs>
  );
}
