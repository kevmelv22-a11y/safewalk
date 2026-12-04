import { useTranslation } from 'react-i18next';
import { i18n } from '../src/i18n';
import { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { router } from 'expo-router';
import { Screen, H1, P, Button, Card, Notice } from '../src/components/ui';
import { useProfile } from '../src/lib/queries';
import { getConsentedLocation } from '../src/lib/locationOnce';
import { formatDistance } from '../src/lib/safety';
import {
  OVERPASS_URL, SAFE_PLACES_DISCLAIMER_NL, PLACE_KIND_NL, overpassQuery, parseOverpass, placeNavigateUrl,
  type NearbyPlace, type PlaceKind,
} from '../src/lib/safePlaces';
import { loadPlacesCache, savePlacesCache, PLACES_CACHE_HINT } from '../src/lib/offlinePlaces';

const KIND_ORDER: PlaceKind[] = ['police', 'hospital', 'clinic', 'pharmacy', 'supermarket', 'fuel'];

export default function VeiligePlekken() {
  useTranslation();
  const profile = useProfile();
  const [places, setPlaces] = useState<NearbyPlace[] | null>(null);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const blocked = profile && profile.ageStatus !== 'adult';

  useEffect(() => {
    void loadPlacesCache().then((c) => {
      if (c) { setPlaces(c.places); setCachedAt(c.savedAt); }
    }).catch(() => {});
  }, []);

  const search = async () => {
    if (blocked) return setErr(i18n.t('ui.placesAgeErr'));
    setBusy(true); setErr(null);
    try {
      const loc = await getConsentedLocation();
      if (!loc.locationConsent || loc.lat === undefined || loc.lng === undefined) {
        setErr(i18n.t('ui.placesPerm'));
        return;
      }
      const body = overpassQuery(loc.lat, loc.lng);
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 20_000);
      const res = await fetch(OVERPASS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error('OVERPASS');
      const data = await res.json() as { elements?: [] };
      const parsed = parseOverpass(data, { lat: loc.lat, lng: loc.lng });
      setPlaces(parsed);
      setCachedAt(null);
      await savePlacesCache({ lat: loc.lat, lng: loc.lng, savedAt: Date.now(), places: parsed });
    } catch {
      const cached = await loadPlacesCache();
      if (cached) {
        setPlaces(cached.places);
        setCachedAt(cached.savedAt);
        setErr(i18n.t('ui.placesFailCached'));
      } else {
        setErr(i18n.t('ui.placesFail'));
      }
    } finally { setBusy(false); }
  };

  const openNav = (p: NearbyPlace) => {
    const url = placeNavigateUrl(p.lat, p.lng, Platform.OS);
    if (url) void Linking.openURL(url);
  };

  return (
    <Screen>
      <H1>{i18n.t('ui.placesTitle')}</H1>
      <Notice kind="info">{i18n.t('ui.placesDisclaimer')}</Notice>
      {blocked && <Notice kind="warn">{i18n.t('ui.placesAge')}</Notice>}
      <Button title={i18n.t('ui.placesSearch')} onPress={search} loading={busy} disabled={!!blocked} />
      <P muted>{i18n.t('ui.placesOverpass')}</P>
      {cachedAt && <Notice kind="info">{`${PLACES_CACHE_HINT} Opgehaald: ${new Date(cachedAt).toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam' })} (Europe/Amsterdam).`}</Notice>}
      {err && <Notice kind="warn">{err}</Notice>}
      {places && places.length === 0 && <Notice kind="info">{i18n.t('ui.placesNone')}</Notice>}
      {KIND_ORDER.map((kind) => {
        const group = (places ?? []).filter((p) => p.kind === kind);
        if (!group.length) return null;
        return (
          <Card key={kind}>
            <P>{i18n.t(kind === 'police' ? 'ui.placePolice' : kind === 'hospital' ? 'ui.placeHospital' : kind === 'clinic' ? 'ui.placeClinic' : kind === 'pharmacy' ? 'ui.placePharmacy' : kind === 'supermarket' ? 'ui.placeShop' : 'ui.placeFuel')}</P>
            {group.map((p) => (
              <Card key={p.id}>
                <P>{p.name}</P>
                <P muted>{formatDistance(p.distanceM)}{p.maybeOpen24h ? ' · volgens OSM 24 uur open' : p.openingHours ? ` · openingstijden (OSM): ${p.openingHours}` : ' · openingstijden onbekend'}</P>
                <Button title={i18n.t('ui.placesNav')} variant="secondary" onPress={() => openNav(p)} />
              </Card>
            ))}
          </Card>
        );
      })}
      <Button title={i18n.t('ui.placesHelplines')} variant="secondary" onPress={() => router.push('/hulplijnen')} />
    </Screen>
  );
}
