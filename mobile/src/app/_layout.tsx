import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import '../lib/background';
import { StoreProvider, useStore } from '../lib/store';
import { BIG, C } from '../ui/kit';

SplashScreen.preventAutoHideAsync().catch(() => {});
if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
export const unstable_settings = { initialRouteName: '(tabs)' };

function open(r: Notifications.NotificationResponse | null | undefined) {
  const link = r?.notification.request.content.data?.link;
  // Only our own two pages. The key inside is looked up, never run.
  if (typeof link === 'string' && /^\/(alert|incident)\/[^/?#]+$/.test(link)) router.push(link as never);
}
function Taps() {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => { if (last) { open(last); Notifications.clearLastNotificationResponseAsync().catch(() => {}); } }, [last]);
  return null;
}
function Pages() {
  const { ready, w } = useStore(), [font, broken] = useFonts({ [BIG]: require('@expo-google-fonts/zcool-qingke-huangyou/400Regular/ZCOOLQingKeHuangYou_400Regular.ttf') }), show = ready && (font || !!broken);
  useEffect(() => { if (show) SplashScreen.hideAsync().catch(() => {}); }, [show]);
  if (!show) return null;
  return <>
    {Platform.OS !== 'web' && <Taps />}
    <Stack screenOptions={{ contentStyle: { backgroundColor: C.bg }, headerStyle: { backgroundColor: C.bg }, headerTintColor: C.ink, headerShadowVisible: false, headerBackTitle: w.back }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Siren' }} />
      <Stack.Screen name="alert/[name]" options={{ title: '' }} />
      <Stack.Screen name="incident/[id]" options={{ title: '' }} />
    </Stack></>;
}
const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.acc, text: C.ink, border: C.edge } };
export default function Root() { return <ThemeProvider value={theme}><StoreProvider><StatusBar style="light" /><Pages /></StoreProvider></ThemeProvider>; }
