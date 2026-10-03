import assert from 'node:assert/strict';
import test from 'node:test';
import { ALERT_MAX_AGE, alertBounds, deliverNearbyAlert, distanceKm, nearbyStrikes, parseLedger, validAlertLocation, type AlertLedger, type AlertPreferences } from '../src/features/alerts/model.ts';
import { type LightningStrike } from '../src/providers/dmiLightning.ts';
import { parseWarnings } from '../src/providers/imgw.ts';
const now = Date.UTC(2026, 8, 25, 12);
const prefs: AlertPreferences = { enabled: true, location: { name: 'Gdynia', center: [18.538, 54.5189] }, radiusKm: 25 };
const strike: LightningStrike = { id: 'test-only', coordinates: [18.54, 54.52], observed: now - 60000, type: 0 };

test('nearby alerts use spherical distance, occurrence age, permission preference and fresh fetch', () => {
  const feed = { strikes: [strike, { ...strike, id: 'far', coordinates: [19.5, 54.5] as [number, number] },
    { ...strike, id: 'old', observed: now - ALERT_MAX_AGE }, { ...strike, id: 'future', observed: now + 1 }], rejected: 0, partial: false };
  assert.deepEqual(nearbyStrikes(feed, prefs, now, now), [strike]);
  assert.deepEqual(nearbyStrikes(feed, { ...prefs, enabled: false }, now, now), []);
  assert.deepEqual(nearbyStrikes(feed, { ...prefs, location: null }, now, now), []);
  assert.deepEqual(nearbyStrikes(feed, prefs, now - 60000, now), []);
  assert.deepEqual(nearbyStrikes(feed, prefs, now + 1, now), []);
  assert.equal(distanceKm([0, 0], [0, 0]), 0);
  assert.ok(Math.abs(distanceKm([0, 0], [0, 1]) - 111.195) < 0.01);
  const edge = { ...strike, coordinates: [18.538, 54.5189 + 25 / 6371 * 180 / Math.PI] as [number, number] };
  assert.ok(Math.abs(distanceKm(prefs.location!.center, edge.coordinates) - 25) < 1e-8);
});

test('bounded requests cover selected radius and reject invalid locations/date-line/pole queries', () => {
  const bounds = alertBounds(prefs.location!, 50);
  assert.ok(bounds[0] < 18.538 && bounds[2] > 18.538 && bounds[1] < 54.5189 && bounds[3] > 54.5189);
  assert.ok(bounds[2] - bounds[0] < 5 && bounds[3] - bounds[1] < 5);
  assert.equal(validAlertLocation({ name: 'bad', center: [NaN, 0] }), false);
  assert.throws(() => alertBounds({ name: 'date line', center: [179.99, 0] }, 50));
  assert.throws(() => alertBounds({ name: 'pole', center: [0, 85] }, 50));
});

test('delivery is grouped, deduplicated across persisted restarts and rate-limited', async () => {
  let disk: string | null = null;
  const posted: string[][] = [];
  const save = async (ledger: AlertLedger) => { disk = JSON.stringify(ledger); };
  const post = async (strikes: LightningStrike[]) => { posted.push(strikes.map(s => s.id)); };
  const second = { ...strike, id: 'second' };
  await deliverNearbyAlert([strike, second], parseLedger(disk), now, save, post);
  await deliverNearbyAlert([strike, second], parseLedger(disk), now + 1, save, post);
  const third = { ...strike, id: 'third', observed: now + 60000 };
  await deliverNearbyAlert([third], parseLedger(disk), now + 60000, save, post);
  assert.deepEqual(posted, [['test-only', 'second']]);
  await deliverNearbyAlert([third], parseLedger(disk), now + 900000, save, post);
  assert.deepEqual(posted, [['test-only', 'second'], ['third']]);
});

test('storage failure prevents untracked notifications; native failure permits retry; history expires', async () => {
  let disk = parseLedger(null), posted = false;
  await assert.rejects(deliverNearbyAlert([strike], disk, now,
    async () => { throw new Error('storage'); }, async () => { posted = true; }));
  assert.equal(posted, false);
  await assert.rejects(deliverNearbyAlert([strike], disk, now,
    async value => { disk = value; }, async () => { throw new Error('native'); }));
  assert.deepEqual(disk, parseLedger(null));
  await deliverNearbyAlert([strike], disk, now, async value => { disk = value; }, async () => { posted = true; });
  assert.equal(posted, true);
  await deliverNearbyAlert([], disk, now + 3600000, async value => { disk = value; }, async () => {});
  assert.deepEqual(disk.seen, {});
  for (const raw of ['null', '[]', '{"seen":{},"lastNotifiedAt":"bad"}']) assert.throws(() => parseLedger(raw));
});

test('official explicit empty warning sentinel is accepted, other provider messages remain errors', () => {
  assert.deepEqual(parseWarnings({ message: 'Brak ostrzeżeń meteorologicznych' }), { warnings: [], rejected: 0 });
  assert.throws(() => parseWarnings({ message: 'Service unavailable' }));
  assert.throws(() => parseWarnings({ message: 'Brak ostrzeżeń meteorologicznych', error: true }));
});