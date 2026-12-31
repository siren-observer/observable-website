// What stays on the phone. The token lives in the keychain, everything else in plain app storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getLocales } from 'expo-localization';
import { Platform } from 'react-native';
import type { Lang } from './types';
import type { Server } from './server';
import type { Known } from './watch';

export type Settings = { lang: 'auto' | Lang; me: string; watchExample: boolean; watchServer: boolean };
export const DEFAULTS: Settings = { lang: 'auto', me: '', watchExample: false, watchServer: false };
const json = async <T,>(key: string, or: T): Promise<T> => { try { const s = await AsyncStorage.getItem(key); return s ? JSON.parse(s) : or; } catch { return or; } };
const put = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

export const loadSettings = async (): Promise<Settings> => ({ ...DEFAULTS, ...(await json('settings', {})) });
export const saveSettings = (s: Settings) => put('settings', s);
export const loadKnown = () => json<Known>('known', {});
export const saveKnown = (k: Known) => put('known', k);
export const loadLast = () => json<any>('last-cluster', null);
export const saveLast = (c: unknown) => put('last-cluster', c).catch(() => {});
export const langOf = (s: Settings): Lang => (s.lang !== 'auto' ? s.lang : getLocales()[0]?.languageCode === 'zh' ? 'zh' : 'en');

// The background check has to read the token while the phone is locked, but never before its first unlock, and it must not leave this phone.
const SAFE = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
// The browser build is a preview for developers and has no keychain, so it forgets the token on reload.
let preview: Server | null = null;
export async function loadServer(): Promise<Server | null> {
  if (Platform.OS === 'web') return preview;
  try { const s = await SecureStore.getItemAsync('server', SAFE); return s ? JSON.parse(s) : null; } catch { return null; }
}
export async function saveServer(s: Server | null) {
  if (Platform.OS === 'web') { preview = s; return; }
  if (s) await SecureStore.setItemAsync('server', JSON.stringify(s), SAFE); else await SecureStore.deleteItemAsync('server', SAFE);
}
// iOS keeps keychain items when an app is deleted. After a fresh install the old token must not come back.
export async function forgetOldInstall() {
  if (await AsyncStorage.getItem('installed')) return;
  await saveServer(null).catch(() => {});
  await AsyncStorage.setItem('installed', '1');
}
