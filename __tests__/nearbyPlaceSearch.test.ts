import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_LANGS } from '../src/i18n/languages';
import { uiByLang } from '../src/i18n/messages/ui';
import { fetchNearbyPlaces, PlacesSearchError } from '../src/lib/nearbyPlaceSearch';
import { loadPlacesCache } from '../src/lib/offlinePlaces';
import { overpassMirrors, overpassQuery, overpassRegion, parseOverpass, readOverpassPayload } from '../src/lib/safePlaces';

const HOURS_UNVERIFIED: Record<(typeof APP_LANGS)[number], RegExp> = {
  nl: /niet geverifieerd/,
  en: /unverified/,
  de: /ungeprüft/,
  fr: /non vérifié/,
  es: /sin verificar/,
  tr: /doğrulanmadı/,
  ar: /غير مؤكد/,
  pl: /niezweryfikowane/,
};

describe('nearby place coordinates', () => {
  test('query is light, per category, and still asks for a center', () => {
    const q = overpassQuery(52.37, 4.89);
    expect(q).toMatch(/out tags center/);
    expect(q).not.toMatch(/out body/);
    expect(q).toMatch(/amenity"="police"/);
    expect(q).toMatch(/amenity"="hospital"/);
    expect(q.match(/out tags center/g)).toHaveLength(6);
  });

  test('ways use center, nodes use lat/lon, and one category cannot crowd out the others', () => {
    const hospitals = Array.from({ length: 8 }, (_, i) => ({
      type: 'node', id: i + 1, lat: 52.37 + i * 0.001, lon: 4.89, tags: { amenity: 'hospital', name: `H${i}` },
    }));
    const places = parseOverpass({
      elements: [
        {},
        { type: 'way', id: 9, center: { lat: 52.371, lon: 4.891 }, tags: { amenity: 'police' } },
        { type: 'node', id: 10, lat: 52.372, lon: 4.892, tags: { amenity: 'pharmacy', opening_hours: 'Mo-Fr 09:00-17:00' } },
        ...hospitals,
      ],
    }, { lat: 52.37, lng: 4.89 });
    expect(places.filter((p) => p.kind === 'hospital')).toHaveLength(6);
    expect(places.some((p) => p.kind === 'police' && p.lat === 52.371)).toBe(true);
    expect(places.find((p) => p.kind === 'pharmacy')?.maybeOpen24h).toBe(false);
    expect(places.find((p) => p.kind === 'pharmacy')?.openingHours).toMatch(/09:00/);
    expect(places.find((p) => p.kind === 'police')?.name.length).toBeGreaterThan(0);
  });

  test('opening hours from OSM stay labeled unverified in every language', () => {
    for (const lang of APP_LANGS) {
      const copy = uiByLang[lang];
      expect(copy.placesOpen24).toMatch(/OSM/);
      expect(copy.placesOpen24).toMatch(HOURS_UNVERIFIED[lang]);
      expect(copy.placesHours).toMatch(/OSM/);
      expect(copy.placesHours).toMatch(HOURS_UNVERIFIED[lang]);
      expect(copy.placesHours).toContain('{{hours}}');
    }
  });
});

const police = { type: 'node', id: 1, lat: 52.371, lon: 4.891, tags: { amenity: 'police', name: 'Bureau Centrum' } };
const stamp = '2026-12-12T14:00:00Z';

function asResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  } as Response;
}

function asFetch(impl: (url: string, init?: RequestInit) => Promise<Response> | Response): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) => Promise.resolve(impl(String(input), init))) as typeof fetch;
}

describe('overpass mirrors', () => {
  test('Amsterdam uses the Europe mirror first and skips the overloaded main instance', () => {
    expect(overpassRegion(52.37, 4.89)).toBe('eu');
    expect(overpassRegion(40.71, -74)).toBe('na');
    expect(overpassRegion(-33.87, 151.21)).toBe('oc');
    const mirrors = overpassMirrors(52.37, 4.89);
    expect(mirrors[0]).toBe('https://ovp.dresel.systems/api/interpreter');
    expect(mirrors).toContain('https://maps.vk.com/osm/tools/overpass/api/interpreter');
    expect(mirrors).toContain('https://overpass.private.coffee/api/interpreter');
    expect(mirrors.join(' ')).not.toMatch(/overpass-api\.de/);
  });

  test('rejects ban JSON, HTML, and an empty body with a broken timestamp', () => {
    expect(readOverpassPayload({ error: 'Your queries are permanently banned' }).ok).toBe(false);
    expect(readOverpassPayload({ elements: [], osm3s: { timestamp_osm_base: '119132' } }).ok).toBe(false);
    expect(readOverpassPayload({ remark: 'runtime error: Query timed out', elements: [] }).ok).toBe(false);
    const healthyEmpty = readOverpassPayload({ elements: [], osm3s: { timestamp_osm_base: stamp } });
    expect(healthyEmpty.ok && healthyEmpty.elements).toEqual([]);
    const partial = readOverpassPayload({ elements: [police], remark: 'runtime error: Query timed out', osm3s: { timestamp_osm_base: stamp } });
    expect(partial.ok && partial.elements).toHaveLength(1);
  });
});

describe('fetchNearbyPlaces', () => {
  const online = async () => true;
  const base = { online, timeoutMs: 1000, overallMs: 5000 };

  test('returns places from the first healthy mirror and sends a SafeWalk user agent', async () => {
    let init: RequestInit | undefined;
    const fetchImpl = asFetch(async (_url, next) => {
      init = next;
      return asResponse({ elements: [police], osm3s: { timestamp_osm_base: stamp } });
    });
    const places = await fetchNearbyPlaces(52.37, 4.89, { ...base, mirrors: ['https://ok.example/api'], fetchImpl });
    expect(places.map((p) => p.name)).toEqual(['Bureau Centrum']);
    expect(places[0].distanceM).toBeGreaterThan(0);
    expect(places[0].distanceM).toBeLessThan(2500);
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['User-Agent']).toMatch(/SafeWalk/);
    expect(decodeURIComponent(String(init?.body))).toMatch(/out tags center/);
    expect(decodeURIComponent(String(init?.body))).not.toMatch(/out body/);
  });

  test('fails over a 502, an HTML error page, and a ban JSON body', async () => {
    const seen: string[] = [];
    const fetchImpl = asFetch(async (url) => {
      seen.push(url);
      if (url.includes('busy')) return asResponse('at capacity', 502);
      if (url.includes('html')) return asResponse('<html><p>runtime error: open64</p></html>', 200);
      if (url.includes('ban')) return asResponse({ error: 'permanently banned' }, 200);
      return asResponse({ elements: [police], osm3s: { timestamp_osm_base: stamp } });
    });
    const places = await fetchNearbyPlaces(52.37, 4.89, {
      ...base,
      mirrors: ['https://busy.example/api', 'https://html.example/api', 'https://ban.example/api', 'https://ok.example/api'],
      fetchImpl,
    });
    expect(places).toHaveLength(1);
    expect(seen).toHaveLength(4);
  });

  test('uses the next mirror when the first one times out', async () => {
    jest.useFakeTimers();
    const seen: string[] = [];
    const fetchImpl = asFetch((url, init) => {
      seen.push(url);
      if (url.includes('slow')) {
        return new Promise<Response>((_resolve, reject) => {
          const abort = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          if (init?.signal?.aborted) abort();
          else init?.signal?.addEventListener('abort', abort);
        });
      }
      return Promise.resolve(asResponse({ elements: [police], osm3s: { timestamp_osm_base: stamp } }));
    });
    const pending = fetchNearbyPlaces(52.37, 4.89, {
      ...base,
      mirrors: ['https://slow.example/api', 'https://ok.example/api'],
      fetchImpl,
    });
    await jest.advanceTimersByTimeAsync(1000);
    await expect(pending).resolves.toEqual([expect.objectContaining({ kind: 'police', name: 'Bureau Centrum' })]);
    expect(seen).toEqual(['https://slow.example/api', 'https://ok.example/api']);
    jest.useRealTimers();
  });

  test('offline does not call a mirror', async () => {
    let calls = 0;
    const fetchImpl = asFetch(async () => { calls += 1; return asResponse({}); });
    await expect(fetchNearbyPlaces(52.37, 4.89, { ...base, online: async () => false, fetchImpl, mirrors: ['https://ok.example/api'] }))
      .rejects.toMatchObject({ code: 'OFFLINE', name: 'PlacesSearchError' });
    expect(calls).toBe(0);
    await expect(fetchNearbyPlaces(999, 0, { ...base, fetchImpl })).rejects.toBeInstanceOf(PlacesSearchError);
  });

  test('all mirrors down is unreachable, a healthy empty list is a real empty result', async () => {
    const down = asFetch(async () => asResponse('nope', 504));
    await expect(fetchNearbyPlaces(52.37, 4.89, { ...base, mirrors: ['https://a.example/api'], fetchImpl: down })).rejects.toMatchObject({ code: 'UNREACHABLE' });
    const empty = asFetch(async () => asResponse({ elements: [], osm3s: { timestamp_osm_base: stamp } }));
    await expect(fetchNearbyPlaces(52.37, 4.89, { ...base, mirrors: ['https://a.example/api', 'https://b.example/api'], fetchImpl: empty })).resolves.toEqual([]);
  });

  test('a saved list does not keep the search point', async () => {
    await AsyncStorage.setItem('safewalk.offlinePlaces.v1', JSON.stringify({
      savedAt: Date.now(), lat: 52.1, lng: 4.3,
      places: [{ id: 'n/1', kind: 'police', name: 'Bureau', lat: 52.2, lng: 4.4, distanceM: 12, maybeOpen24h: false }],
    }));
    const loaded = await loadPlacesCache();
    expect(loaded?.places).toHaveLength(1);
    const raw = JSON.parse(String(await AsyncStorage.getItem('safewalk.offlinePlaces.v1'))) as { lat?: number; lng?: number };
    expect(raw.lat).toBeUndefined();
    expect(raw.lng).toBeUndefined();
  });
});
