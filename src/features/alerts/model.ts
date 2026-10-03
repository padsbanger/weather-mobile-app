import { type LightningFeed, type LightningStrike, validLightningBounds, type Bounds } from '../../providers/dmiLightning.ts';

export type AlertLocation = { name: string; center: [number, number] };
export type AlertPreferences = { enabled: boolean; location: AlertLocation | null; radiusKm: 10 | 25 | 50 };
export type AlertLedger = { seen: Record<string, number>; lastNotifiedAt: number };
export const ALERT_MAX_AGE = 15 * 60_000;
export const ALERT_COOLDOWN = 15 * 60_000;
export const strikeKey = (strike: LightningStrike) => `${strike.id}:${strike.observed}`;
export function validAlertLocation(value: unknown): value is AlertLocation {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<AlertLocation>;
  return typeof v.name === 'string' && v.name.length > 0 && v.name.length <= 200 && Array.isArray(v.center) &&
    v.center.length === 2 && v.center.every(n => typeof n === 'number' && Number.isFinite(n)) &&
    Math.abs(v.center[0]) <= 180 && Math.abs(v.center[1]) <= 85;
}
export function distanceKm(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const h = Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function alertBounds(location: AlertLocation, radiusKm: number): Bounds {
  if (!validAlertLocation(location) || ![10, 25, 50].includes(radiusKm)) throw new Error('Invalid alert location or radius');
  const [lon, lat] = location.center, angle = radiusKm / 6371;
  const latitude = angle * 180 / Math.PI;
  const longitude = Math.asin(Math.sin(angle) / Math.cos(lat * Math.PI / 180)) * 180 / Math.PI;
  const bounds: Bounds = [lon - longitude, lat - latitude, lon + longitude, lat + latitude];
  if (!validLightningBounds(bounds)) throw new Error('This location is outside the supported alert query area. Choose a location away from the poles or date line.');
  return bounds;
}
export function nearbyStrikes(feed: LightningFeed, prefs: AlertPreferences, fetchedAt: number, now: number) {
  if (!prefs.enabled || !prefs.location || fetchedAt > now || now - fetchedAt >= 60_000) return [];
  return feed.strikes.filter(s => s.observed <= now && now - s.observed < ALERT_MAX_AGE &&
    distanceKm(prefs.location!.center, s.coordinates) <= prefs.radiusKm);
}
export function parseLedger(raw: string | null): AlertLedger {
  if (!raw) return { seen: {}, lastNotifiedAt: 0 };
  const value = JSON.parse(raw);
  if (!value || typeof value !== 'object' || !value.seen || typeof value.seen !== 'object' || Array.isArray(value.seen) ||
    !Number.isFinite(value.lastNotifiedAt) || Object.keys(value.seen).length > 10000 ||
    Object.values(value.seen).some(until => typeof until !== 'number' || !Number.isFinite(until))) throw new Error('Invalid alert history');
  return value;
}
export async function deliverNearbyAlert(
  strikes: LightningStrike[], ledger: AlertLedger, now: number,
  save: (value: AlertLedger) => Promise<void>, post: (newStrikes: LightningStrike[]) => Promise<void>,
) {
  const previous = { ...ledger, seen: Object.fromEntries(Object.entries(ledger.seen).filter(([, until]) => until > now)) };
  const fresh = strikes.filter(s => !previous.seen[strikeKey(s)]);
  if (!fresh.length || (ledger.lastNotifiedAt <= now && ledger.lastNotifiedAt > now - ALERT_COOLDOWN)) {
    await save(previous); return false;
  }
  const next = { seen: { ...previous.seen }, lastNotifiedAt: now };
  for (const strike of fresh) next.seen[strikeKey(strike)] = strike.observed + 3600000;
  // Reserve before delivery so process restarts cannot repeatedly sound the same alert.
  await save(next);
  try { await post(fresh); } catch (error) { await save(previous); throw error; }
  return true;
}