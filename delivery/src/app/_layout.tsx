import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useDeliveryTheme } from '../presentation/deliveryTheme';

export default function Layout() {
  const { isDark, colors } = useDeliveryTheme();
  return <>
    <StatusBar style={isDark ? 'light' : 'dark'} />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
  </>;
}
