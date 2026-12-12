import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, H1, P, Button, Card, Notice } from '../src/components/ui';
import { useProfile } from '../src/lib/queries';
import { fetchNearbyPlaces, locateForPlaces, PlacesSearchError } from '../src/lib/nearbyPlaceSearch';
import { formatDistance } from '../src/lib/safety';
import { PLACE_KIND_KEYS, PLACE_KIND_ORDER, placeNavigateUrl, type NearbyPlace } from '../src/lib/safePlaces';
import { loadPlacesCache, savePlacesCache, type PlacesCache } from '../src/lib/offlinePlaces';

type Issue = 'placesPerm' | 'placesSettingsNeeded' | 'placesServicesOff' | 'placesLocationUnavailable'
  | 'placesFail' | 'placesFailCached' | 'placesOffline' | 'placesOfflineCached'
  | 'placesOpenFailed' | 'placesSettingsFailed' | 'placesStale';

export default function VeiligePlekken() {
  const { t, i18n } = useTranslation();
  const profile = useProfile();
  const canSearch = profile?.ageStatus === 'adult';
  const [results, setResults] = useState<{ list: NearbyPlace[]; cachedAt?: number } | null>(null);
  const [issue, setIssue] = useState<Issue | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const canStillSearch = useRef(false);
  const started = useRef(0);

  useEffect(() => {
    canStillSearch.current = canSearch;
    if (!canSearch) return;
    let active = true;
    const atStart = started.current;
    void loadPlacesCache().then((c) => {
      if (c && active && started.current === atStart) {
        setResults((current) => current ?? { list: c.places, cachedAt: c.savedAt });
      }
    }).catch(() => {});
    return () => { active = false; canStillSearch.current = false; };
  }, [canSearch]);

  const showCachedResults = (cache: PlacesCache | null) => setResults(cache ? { list: cache.places, cachedAt: cache.savedAt } : null);

  const search = async () => {
    if (!canSearch || inFlight.current) return;
    inFlight.current = true;
    started.current += 1;
    setBusy(true);
    setIssue(null);
    try {
      const loc = await locateForPlaces();
      if (!canStillSearch.current) return;
      if (loc.kind !== 'located') {
        showCachedResults(await loadPlacesCache());
        setIssue(loc.kind === 'settings' ? 'placesSettingsNeeded' : loc.kind === 'permission' ? 'placesPerm'
          : loc.kind === 'services' ? 'placesServicesOff' : 'placesLocationUnavailable');
        return;
      }
      const list = await fetchNearbyPlaces(loc.lat, loc.lng);
      if (!canStillSearch.current) return;
      setResults({ list });
      setIssue(loc.stale ? 'placesStale' : null);
      void savePlacesCache({ savedAt: Date.now(), places: list }).catch(() => {});
    } catch (e) {
      const cached = await loadPlacesCache();
      showCachedResults(cached);
      const offline = e instanceof PlacesSearchError && e.code === 'OFFLINE';
      const hasCache = !!cached?.places.length;
      setIssue(offline
        ? (hasCache ? 'placesOfflineCached' : 'placesOffline')
        : (hasCache ? 'placesFailCached' : 'placesFail'));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const openSettings = async () => {
    try { await Linking.openSettings(); }
    catch { setIssue('placesSettingsFailed'); }
  };

  const openNav = async (p: NearbyPlace) => {
    const url = placeNavigateUrl(p.lat, p.lng, Platform.OS);
    if (!url) return;
    try { await Linking.openURL(url); }
    catch { setIssue('placesOpenFailed'); }
  };

  const cachedAt = results?.cachedAt;

  return (
    <Screen>
      <H1>{t('ui.placesTitle')}</H1>
      <Notice kind="info">{t('ui.placesDisclaimer')}</Notice>
      <P muted>{t('ui.placesOverpass')}</P>
      {canSearch ? <Button title={t('ui.placesSearch')} onPress={() => { void search(); }} loading={busy} /> : (
        <Notice kind="warn">{t(profile?.ageStatus && profile.ageStatus !== 'unknown' ? 'ui.placesAge' : 'ui.placesProfilePending')}</Notice>
      )}
      {canSearch && issue && (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ gap: 8 }}>
          <Notice kind={issue === 'placesStale' ? 'info' : 'warn'}>{t(`ui.${issue}`)}</Notice>
          {Platform.OS !== 'web' && (issue === 'placesSettingsNeeded' || issue === 'placesSettingsFailed') && (
            <Button title={t('ui.placesOpenSettings')} variant="secondary" onPress={() => { void openSettings(); }} />
          )}
        </View>
      )}
      {canSearch && cachedAt !== undefined && !!results?.list.length && (
        <Notice kind="info">{t('ui.placesCache')} {t('ui.placesFetched', { when: new Date(cachedAt).toLocaleString(i18n.language) })}</Notice>
      )}
      {canSearch && results?.list.length === 0 && cachedAt === undefined && <Notice kind="info">{t('ui.placesNone')}</Notice>}
      {canSearch && PLACE_KIND_ORDER.map((kind) => {
        const group = results?.list.filter((p) => p.kind === kind) ?? [];
        if (!group.length) return null;
        return (
          <View key={kind} style={{ gap: 8 }}>
            <P style={{ fontWeight: '700' }}>{t(PLACE_KIND_KEYS[kind])}</P>
            {group.map((p) => (
              <Card key={p.id}>
                <P style={{ fontWeight: '600' }}>{p.name}</P>
                <P muted>{formatDistance(p.distanceM)}{' · '}{p.openingHours === '24/7' ? t('ui.placesOpen24')
                  : p.openingHours ? t('ui.placesHours', { hours: p.openingHours }) : t('ui.placesHoursUnknown')}</P>
                <Button title={t('ui.placesNav')} hint={p.name} variant="secondary" onPress={() => { void openNav(p); }} />
              </Card>
            ))}
          </View>
        );
      })}
      <Button title={t('ui.placesHelplines')} variant="secondary" onPress={() => router.push('/hulplijnen')} />
    </Screen>
  );
}
