// Looks at the sources now and then while the app is closed, and notifies on this phone. No push service is involved.
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { alertName, fetchCluster, going, matters } from './cluster';
import { langOf, loadKnown, loadServer, loadSettings, saveKnown } from './keep';
import { incidents } from './server';
import { decide, openIncidents, type Open } from './watch';
import { WORDS } from './words';

const TASK = 'siren-look', CHANNEL = 'incidents', native = Platform.OS !== 'web';

let running: Promise<boolean> | null = null;
// One look at a time: two at once would both notify about the same thing.
export const look = () => (running ??= lookOnce().finally(() => { running = null; }));
async function lookOnce(): Promise<boolean> {
  const s = await loadSettings(), lang = langOf(s), w = WORDS[lang], known = await loadKnown();
  let fine = true;
  const tell = async (source: string, now: Open, link: (key: string) => string, overText: string) => {
    const news = decide(known[source], now);
    known[source] = now;
    await saveKnown(known);              // first, so that a crash can lose a notice but never repeat it for ever
    for (const n of news) await Notifications.scheduleNotificationAsync({
      content: { title: n.kind === 'begin' ? w.begin(n.title) : w.over(n.title), body: n.kind === 'begin' ? w.beginText : overText, data: { link: link(n.key) }, sound: n.kind === 'begin' },
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null });
  };
  if (s.watchExample) try {
    const c = await fetchCluster();
    if (c.freshness === 'live') await tell('example', Object.fromEntries(going(c).filter(matters).map((l) => [l.name, alertName(l.name, lang)])), (k) => '/alert/' + encodeURIComponent(k), w.overText);
  } catch { fine = false; }
  const server = s.watchServer && await loadServer();
  if (server) try {
    await tell('server', openIncidents(await incidents(server, lang), known.server), (k) => '/incident/' + encodeURIComponent(k), w.overServerText);
  } catch { fine = false; }
  return fine;
}

if (native) TaskManager.defineTask(TASK, async () => {
  try { return (await look()) ? BackgroundTask.BackgroundTaskResult.Success : BackgroundTask.BackgroundTaskResult.Failed; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});

export type Permission = 'on' | 'refused' | 'restricted';
export async function allow(): Promise<Permission> {
  if (!native) return 'restricted';
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Siren', importance: Notifications.AndroidImportance.HIGH });
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return 'refused';
  return (await BackgroundTask.getStatusAsync()) === BackgroundTask.BackgroundTaskStatus.Available ? 'on' : 'restricted';
}
// Matches the registered task to the two switches. Turning a source off forgets it, so turning it on again starts from a clean look.
export async function sync(example: boolean, server: boolean) {
  if (!native) return;
  await running;
  const known = await loadKnown();
  if (!example) delete known.example;
  if (!server) delete known.server;
  await saveKnown(known);
  const on = await TaskManager.isTaskRegisteredAsync(TASK);
  if (example || server) { if (!on) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 }); } else if (on) await BackgroundTask.unregisterTaskAsync(TASK);
}
