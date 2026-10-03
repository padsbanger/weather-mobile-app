import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { lightningUrl, parseLightning } from '../../providers/dmiLightning';
import { alertBounds, deliverNearbyAlert, distanceKm, nearbyStrikes, parseLedger, validAlertLocation,
  type AlertLocation, type AlertPreferences } from './model';

export const STORM_CHANNEL = 'nearby-lightning';
const PREFS = 'weather-radar.lightning-alerts.v1';
const LEDGER = 'weather-radar.lightning-deliveries.v1';
const STATUS = 'weather-radar.lightning-check-status.v1';
export type AlertStatus = { checkedAt: number; failed: boolean; partial: boolean; nearbyCount: number; latest: number | null };
let queue: Promise<unknown> = Promise.resolve();
let generation = 0;
let inFlight: AbortController | null = null;
let lastAttempt = 0;
function serialized<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work, work); queue = result.catch(() => {}); return result;
}
// DMI prohibits fetching from inactive mobile apps. Cancel at the lifecycle boundary.
AppState.addEventListener('change', state => { if (state !== 'active') { generation++; inFlight?.abort(); } });
Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
}) });

export async function readAlertPreferences(): Promise<AlertPreferences> {
  const raw = await AsyncStorage.getItem(PREFS);
  if (!raw) return { enabled: false, location: null, radiusKm: 25 };
  const value = JSON.parse(raw);
  if (!value || typeof value.enabled !== 'boolean' || ![10, 25, 50].includes(value.radiusKm) ||
    (value.location !== null && !validAlertLocation(value.location)) || (value.enabled && !value.location)) throw new Error('Invalid notification settings');
  return value;
}
export async function readAlertStatus(): Promise<AlertStatus> {
  const raw = await AsyncStorage.getItem(STATUS);
  if (!raw) return { checkedAt: 0, failed: false, partial: false, nearbyCount: 0, latest: null };
  const value = JSON.parse(raw);
  if (!value || !Number.isFinite(value.checkedAt) || typeof value.failed !== 'boolean' || typeof value.partial !== 'boolean' ||
    !Number.isInteger(value.nearbyCount) || (value.latest !== null && !Number.isFinite(value.latest))) throw new Error('Invalid alert status');
  return value;
}
async function channel() {
  await Notifications.setNotificationChannelAsync(STORM_CHANNEL, {
    name: 'Nearby lightning', description: 'Recent DMI lightning observations near your saved location',
    importance: Notifications.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 150, 250],
  });
}
export async function alertsAllowed() {
  const permission = await Notifications.getPermissionsAsync();
  const settings = await Notifications.getNotificationChannelAsync(STORM_CHANNEL);
  return permission.granted && settings?.importance !== Notifications.AndroidImportance.NONE;
}
async function requestPermission() {
  await channel();
  if (!(await Notifications.getPermissionsAsync()).granted) await Notifications.requestPermissionsAsync();
  if (!(await alertsAllowed())) throw new Error('Notifications are blocked. Enable them in Android app settings.');
}
export async function configureAlerts(enabled: boolean, location: AlertLocation | null, radiusKm: 10 | 25 | 50) {
  if (enabled) {
    if (!location) throw new Error('Choose an alert location first.');
    alertBounds(location, radiusKm);
    await requestPermission();
  }
  generation++; inFlight?.abort();
  return serialized(async () => {
    const previous = await readAlertPreferences();
    await AsyncStorage.setItem(PREFS, JSON.stringify({ enabled, location, radiusKm }));
    if (JSON.stringify(previous.location) !== JSON.stringify(location) || previous.radiusKm !== radiusKm) {
      await AsyncStorage.removeItem(STATUS);
    }
    await Notifications.dismissNotificationAsync('nearby-lightning-observations');
  });
}

// User-requested foreground refresh only. Do not register this with a background worker.
export function checkNearbyLightning() {
  const token = generation;
  return serialized(async () => {
    const prefs = await readAlertPreferences();
    if (!prefs.enabled || !prefs.location) throw new Error('Enable nearby lightning notifications first.');
    if (token !== generation || AppState.currentState !== 'active') return;
    if (!(await alertsAllowed())) throw new Error('Notifications are blocked in Android settings.');
    const now = Date.now();
    if (lastAttempt <= now && now - lastAttempt < 60000) throw new Error('Please wait one minute between lightning checks.');
    lastAttempt = now;
    const controller = new AbortController(); inFlight = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(lightningUrl(alertBounds(prefs.location, prefs.radiusKm)), { signal: controller.signal });
      if (!response.ok) throw new Error(`DMI HTTP ${response.status}`);
      const text = await response.text();
      if (text.length > 750000) throw new Error('Lightning response too large');
      const fetchedAt = Date.now(), feed = parseLightning(JSON.parse(text), fetchedAt);
      if (token !== generation || AppState.currentState !== 'active') return;
      const strikes = nearbyStrikes(feed, prefs, fetchedAt, Date.now());
      await deliverNearbyAlert(strikes, parseLedger(await AsyncStorage.getItem(LEDGER)), fetchedAt,
        value => AsyncStorage.setItem(LEDGER, JSON.stringify(value)), async fresh => {
          if (token !== generation || AppState.currentState !== 'active') throw new Error('Lightning check cancelled');
          const nearest = Math.min(...fresh.map(s => distanceKm(prefs.location!.center, s.coordinates)));
          const latest = Math.max(...fresh.map(s => s.observed));
          await Notifications.scheduleNotificationAsync({ identifier: 'nearby-lightning-observations', trigger: { channelId: STORM_CHANNEL }, content: {
            title: 'Lightning detected near your saved location',
            body: `${fresh.length} new detection(s) within ${prefs.radiusKm} km of ${prefs.location!.name}. Nearest approximately ${nearest.toFixed(1)} km. Latest: ${new Date(latest).toLocaleTimeString('en-GB')}. Source: DMI. Coverage may be incomplete.`,
            sound: 'default', data: { kind: 'nearby-lightning', location: prefs.location, radiusKm: prefs.radiusKm },
          } });
        });
      await AsyncStorage.setItem(STATUS, JSON.stringify({ checkedAt: fetchedAt, failed: false, partial: feed.partial || feed.rejected > 0,
        nearbyCount: strikes.length, latest: strikes.length ? Math.max(...strikes.map(s => s.observed)) : null }));
    } catch (error) {
      if (token !== generation || AppState.currentState !== 'active') return;
      const old = await readAlertStatus();
      await AsyncStorage.setItem(STATUS, JSON.stringify({ ...old, failed: true }));
      throw error;
    } finally { clearTimeout(timer); if (inFlight === controller) inFlight = null; }
  });
}
export async function sendTestNotification() {
  await requestPermission();
  await Notifications.scheduleNotificationAsync({ identifier: 'lightning-notification-test', trigger: { channelId: STORM_CHANNEL }, content: {
    title: 'Test notification — Weather Radar', body: 'Notifications are working. This is a test, not a lightning detection.',
    sound: 'default', data: { kind: 'lightning-test' },
  } });
}