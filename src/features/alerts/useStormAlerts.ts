import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { type AlertLocation, type AlertPreferences } from './model';
import { alertsAllowed, checkNearbyLightning, configureAlerts, readAlertPreferences,
  readAlertStatus, sendTestNotification, type AlertStatus } from './service';

export function useStormAlerts() {
  const [prefs, setPrefs] = useState<AlertPreferences>({ enabled: false, location: null, radiusKm: 25 });
  const [status, setStatus] = useState<AlertStatus>({ checkedAt: 0, failed: false, partial: false, nearbyCount: 0, latest: null });
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const [p, s, a] = await Promise.all([readAlertPreferences(), readAlertStatus(), alertsAllowed()]);
    setPrefs(p); setStatus(s); setAllowed(a); setReady(true);
  }, []);
  useEffect(() => {
    const resume = () => { void refresh().catch(() => { setError('Notification settings could not be loaded.'); setReady(true); }); };
    resume();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') resume(); });
    return () => sub.remove();
  }, [refresh]);
  async function run(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true); setError(null);
    try { await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Notification action failed.'); }
    finally {
      try { await refresh(); } catch { setError('Notification settings could not be read.'); }
      setBusy(false);
    }
  }
  return { prefs, status, allowed, busy, ready, error,
    enable: (location: AlertLocation, radiusKm: 10 | 25 | 50) => run(() => configureAlerts(true, location, radiusKm)),
    disable: () => run(() => configureAlerts(false, prefs.location, prefs.radiusKm)),
    check: () => run(checkNearbyLightning), test: () => run(sendTestNotification) };
}
export type StormAlertsState = ReturnType<typeof useStormAlerts>;