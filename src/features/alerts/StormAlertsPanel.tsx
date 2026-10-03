import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { type AlertLocation } from './model';
import { type StormAlertsState } from './useStormAlerts';

export function StormAlertsPanel({ alerts, mapLocation }: { alerts: StormAlertsState; mapLocation: AlertLocation }) {
  const { colors: c } = useTheme();
  const [radiusOverride, setRadius] = useState<10 | 25 | 50 | null>(null);
  const radius = radiusOverride ?? alerts.prefs.radiusKm;
  const disabled = alerts.busy || !alerts.ready;
  function button(label: string, action: () => unknown, unavailable = false) {
    return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || unavailable }}
      disabled={disabled || unavailable} onPress={() => { void action(); }} style={[styles.button, { backgroundColor: c.background, opacity: disabled || unavailable ? 0.5 : 1 }]}>
      <Text style={{ color: c.accent, fontSize: 16 }}>{label}</Text>
    </Pressable>;
  }
  return <View style={[styles.panel, { borderColor: c.border }]}>
    <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>Nearby lightning notifications</Text>
    <Text style={{ color: c.warning }}>Manual checks only. DMI does not allow background mobile updates. There is no monitoring while this app is closed.</Text>
    <Text style={{ color: c.muted }}>Notify about detections from the last 15 minutes near a saved location. Move the map or use Locate first; this location will not follow you in the background.</Text>
    <Text accessibilityLiveRegion="polite" style={{ color: c.text }}>
      {alerts.prefs.enabled ? `Enabled for ${alerts.prefs.location!.name} · ${alerts.prefs.radiusKm} km${!alerts.allowed ? ' · blocked by Android' : ''}` : 'Off'}
    </Text>
    {alerts.prefs.location && <Text style={{ color: c.muted }}>Saved coordinates: {alerts.prefs.location.center[1].toFixed(4)}, {alerts.prefs.location.center[0].toFixed(4)}</Text>}
    <Text style={{ color: c.muted }}>Map center: {mapLocation.name} ({mapLocation.center[1].toFixed(4)}, {mapLocation.center[0].toFixed(4)})</Text>
    <View style={styles.row}>{([10, 25, 50] as const).map(km => <Pressable key={km} accessibilityRole="radio" accessibilityState={{ checked: km === radius, disabled }}
      disabled={disabled} onPress={() => setRadius(km)} style={[styles.radius, { borderColor: c.border, backgroundColor: km === radius ? c.accent : c.background }]}>
      <Text style={{ color: km === radius ? c.onAccent : c.text }}>{km} km</Text>
    </Pressable>)}</View>
    {button(alerts.prefs.enabled ? 'Save map center and radius' : 'Enable for this map center', () => alerts.enable(mapLocation, radius))}
    {alerts.prefs.enabled && <>
      {button('Check nearby lightning now', alerts.check, !alerts.allowed)}
      {button('Turn off lightning notifications', alerts.disable)}
    </>}
    {button('Send test notification', alerts.test)}
    {button('Android notification settings', () => Linking.openSettings())}
    <Text style={{ color: c.muted }}>New detections are grouped into at most one notification every 15 minutes. No alert does not mean no lightning. DMI coverage in Poland is incomplete or unverified; locations are approximate.</Text>
    {!!alerts.status.checkedAt && <Text style={{ color: c.muted }}>Last successful check: {new Date(alerts.status.checkedAt).toLocaleString('en-GB')}. {alerts.status.nearbyCount} recent nearby detection(s) returned.</Text>}
    {!!alerts.status.latest && <Text style={{ color: c.muted }}>Latest returned occurrence: {new Date(alerts.status.latest).toLocaleString('en-GB')}</Text>}
    {alerts.status.failed && <Text style={{ color: c.warning }}>The latest check failed. Nearby lightning status is unknown.</Text>}
    {alerts.status.partial && <Text style={{ color: c.warning }}>The response was incomplete. Additional detections may exist.</Text>}
    {alerts.error && <Text accessibilityLiveRegion="polite" style={{ color: c.warning }}>{alerts.error}</Text>}
  </View>;
}
const styles = StyleSheet.create({ panel: { gap: 12, borderTopWidth: 1, paddingTop: 16 }, button: { minHeight: 48, justifyContent: 'center', padding: 12, borderRadius: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, radius: { minHeight: 48, minWidth: 72, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' } });
