import { openURL } from 'expo-linking';
import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } from 'expo-location';

export async function openDeliveryRoute(address: string) {
  const route = new URL('https://www.google.com/maps/dir/');
  route.searchParams.set('api', '1');
  route.searchParams.set('destination', address);
  route.searchParams.set('dir_action', 'navigate');

  try {
    const { granted } = await requestForegroundPermissionsAsync();
    if (granted) {
      const { coords } = await getCurrentPositionAsync({ accuracy: Accuracy.Balanced });
      route.searchParams.set('origin', `${coords.latitude},${coords.longitude}`);
    }
  } catch {
    // Maps can still display the destination and let the courier choose an origin.
  }

  await openURL(route.toString());
}
