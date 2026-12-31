import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import recording from '../../../src/data/hours-alerts.json';
import { age, fetchCluster, readCluster } from './cluster';
import { look, sync } from './background';
import { DEFAULTS, forgetOldInstall, langOf, loadLast, loadServer, loadSettings, saveLast, saveServer, saveSettings, type Settings } from './keep';
import type { Server } from './server';
import type { Cluster, Lang } from './types';
import { WORDS, type Words } from './words';

type Store = { ready: boolean; lang: Lang; w: Words; settings: Settings; server: Server | null; cluster: Cluster | null; failed: boolean; tick: number;
  change(x: Partial<Settings>): Promise<void>; connect(s: Server | null): Promise<void>; refresh(): Promise<void> };
const Ctx = createContext<Store>(null as never);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false), [settings, setSettings] = useState(DEFAULTS), [server, setServer] = useState<Server | null>(null);
  const [cluster, setCluster] = useState<Cluster | null>(null), [failed, setFailed] = useState(false), [tick, setTick] = useState(0);
  const current = useRef(settings); current.current = settings;

  const refresh = useCallback(async () => {
    setTick((n) => n + 1);
    try { const c = await fetchCluster(AbortSignal.timeout?.(12000)); setCluster(c); setFailed(false); saveLast(c); }
    catch {
      setFailed(true);
      // Keep what is on the screen, marked as old. With nothing at all, play the recording, marked as one.
      setCluster((was) => was ? (was.freshness === 'live' ? { ...was, freshness: 'old' } : was) : { ...readCluster(recording), freshness: 'recording' });
    }
  }, []);
  const change = useCallback(async (x: Partial<Settings>) => { const next = { ...current.current, ...x }; current.current = next; setSettings(next); await saveSettings(next); await sync(next.watchExample, next.watchServer); }, []);
  const connect = useCallback(async (s: Server | null) => { await saveServer(s); setServer(s); await change({ watchServer: false }); }, [change]);

  useEffect(() => { (async () => {
    await forgetOldInstall().catch(() => {});
    const [s, srv, last] = await Promise.all([loadSettings(), loadServer(), loadLast()]);
    setSettings(s); setServer(srv);
    if (last?.lanes) setCluster({ ...last, freshness: 'old' });
    setReady(true);
    refresh();
    sync(s.watchExample, s.watchServer).then(() => (s.watchExample || s.watchServer) && look()).catch(() => {});
  })(); }, [refresh]);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const run = () => { clearInterval(timer); timer = setInterval(() => { setCluster((c) => c && age(c, Date.now() / 1000)); refresh(); }, 60000); };
    run();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { refresh(); run(); } else clearInterval(timer); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [refresh]);

  const lang = langOf(settings);
  const value = useMemo(() => ({ ready, lang, w: WORDS[lang], settings, server, cluster, failed, tick, change, connect, refresh }), [ready, lang, settings, server, cluster, failed, tick, change, connect, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
