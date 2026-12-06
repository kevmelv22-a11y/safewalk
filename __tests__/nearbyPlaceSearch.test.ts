import storage from '@react-native-async-storage/async-storage';
import { loadPlacesCache, PLACES_CACHE_MAX_AGE_MS, savePlacesCache } from '../src/lib/offlinePlaces';
import * as Location from 'expo-location';
import { fetchNearbyPlaces, locateForPlaces, PLACE_TIMEOUT_MS } from '../src/lib/nearbyPlaceSearch';
import { OVERPASS_URL, parseOverpass } from '../src/lib/safePlaces';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
const existingPermission = jest.mocked(Location.getForegroundPermissionsAsync);
const prompt = jest.mocked(Location.requestForegroundPermissionsAsync);
const services = jest.mocked(Location.hasServicesEnabledAsync);
const location = jest.mocked(Location.getCurrentPositionAsync);
const status = (granted: boolean, canAskAgain: boolean) => ({ granted, canAskAgain } as Location.PermissionResponse);
const pos = { coords: { latitude: 52.3, longitude: 4.9 }, timestamp: 1 } as Location.LocationObject;

describe('location search permission', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    services.mockResolvedValue(true);
    location.mockResolvedValue(pos);
  });
  test('asks permission on first search, then reads a position', async () => {
    existingPermission.mockResolvedValue(status(false, true));
    prompt.mockResolvedValue(status(true, true));
    await expect(locateForPlaces()).resolves.toEqual({ kind: 'located', lat: 52.3, lng: 4.9 });
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(location).toHaveBeenCalledWith({ accuracy: Location.Accuracy.Balanced });
  });
  test('does not request again when access must be enabled in settings', async () => {
    existingPermission.mockResolvedValue(status(false, false));
    await expect(locateForPlaces()).resolves.toEqual({ kind: 'settings' });
    expect(prompt).not.toHaveBeenCalled();
    expect(location).not.toHaveBeenCalled();
  });
  test('does not read location when permission is still denied after the prompt', async () => {
    existingPermission.mockResolvedValue(status(false, true));
    prompt.mockResolvedValue(status(false, true));
    await expect(locateForPlaces()).resolves.toEqual({ kind: 'permission' });
    expect(location).not.toHaveBeenCalled();
  });
  test('distinguishes device services off and location read failure from denied permission', async () => {
    existingPermission.mockResolvedValue(status(true, true));
    services.mockResolvedValueOnce(false);
    await expect(locateForPlaces()).resolves.toEqual({ kind: 'services' });
    expect(location).not.toHaveBeenCalled();
    location.mockRejectedValueOnce(new Error('POSITION_UNAVAILABLE'));
    await expect(locateForPlaces()).resolves.toEqual({ kind: 'unavailable' });
    expect(prompt).not.toHaveBeenCalled();
  });
  test('does not misreport a timed out location read as a permission problem', async () => {
    jest.useFakeTimers();
    try {
      existingPermission.mockResolvedValue(status(true, true));
      location.mockReturnValue(new Promise(() => {}));
      const outcome = locateForPlaces();
      await jest.advanceTimersByTimeAsync(PLACE_TIMEOUT_MS);
      await expect(outcome).resolves.toEqual({ kind: 'unavailable' });
    } finally { jest.useRealTimers(); }
  });
});

describe('nearby place responses without external calls', () => {
  const mockFetch = jest.fn();
  const nativeFetch = globalThis.fetch;
  beforeEach(() => { mockFetch.mockReset(); globalThis.fetch = mockFetch; });
  afterEach(() => { globalThis.fetch = nativeFetch; });

  test('sends form-encoded coordinates directly to the single documented provider', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ elements: [] }) });
    await expect(fetchNearbyPlaces(52.3, 4.9)).resolves.toEqual([]);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(OVERPASS_URL);
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(decodeURIComponent(options.body)).toContain('around:2500,52.300000,4.900000');
    expect(decodeURIComponent(options.body)).toContain('out body center;');
  });

  test.each([{ error: 'slow' }, { elements: [], remark: 'runtime error: timeout' }, { elements: 10 }])(
    'does not present a malformed or partial response as zero results: %j', async (data) => {
      mockFetch.mockResolvedValue({ ok: true, json: async () => data });
      await expect(fetchNearbyPlaces(52.3, 4.9)).rejects.toThrow('OVERPASS_INCOMPLETE');
    },
  );

  test('does not fetch an invalid position', async () => {
    await expect(fetchNearbyPlaces(1000, 4.9)).rejects.toThrow('BAD_COORDS');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('times out while reading the body and aborts the request', async () => {
    jest.useFakeTimers();
    try {
      mockFetch.mockResolvedValue({ ok: true, json: () => new Promise(() => {}) });
      const outcome = expect(fetchNearbyPlaces(52.3, 4.9)).rejects.toThrow('TIMEOUT');
      await jest.advanceTimersByTimeAsync(PLACE_TIMEOUT_MS);
      await outcome;
      expect(mockFetch.mock.calls[0][1].signal.aborted).toBe(true);
    } finally { jest.useRealTimers(); }
  });

  test('does not treat conditional 24/7 as always open and keeps other categories visible', () => {
    const places = parseOverpass({ elements: [
      ...Array.from({ length: 42 }, (_, id) => ({ type: 'node', id, lat: 52.3, lon: 4.9, tags: { amenity: 'police', name: '  ' } })),
      { type: 'node', id: 100, lat: 52.31, lon: 4.91, tags: { amenity: 'pharmacy', opening_hours: '24/7; PH off' } },
    ] }, { lat: 52.3, lng: 4.9 });
    expect(places.filter((p) => p.kind === 'police')).toHaveLength(6);
    expect(places).toContainEqual(expect.objectContaining({ kind: 'pharmacy', maybeOpen24h: false }));
    expect(places[0].name).toBe('Politie');
  });
});

describe('offline nearby results', () => {
  const cacheKey = 'safewalk.offlinePlaces.v1';
  const recent = [{ id: 'node/1', kind: 'police' as const, name: 'Politiebureau', lat: 52.3, lng: 4.9, distanceM: 500, maybeOpen24h: false }];
  beforeEach(() => jest.clearAllMocks());

  test('saves only the result list and timestamp, not the original position', async () => {
    const legacyShape = { savedAt: 5000, places: recent, lat: 52.111, lng: 4.111 };
    await savePlacesCache(legacyShape);
    expect(storage.setItem).toHaveBeenLastCalledWith(cacheKey, JSON.stringify({ savedAt: 5000, places: recent }));
  });

  test('does not show expired or invalid cache entries', async () => {
    jest.mocked(storage.getItem).mockResolvedValueOnce(JSON.stringify({ savedAt: 5, places: recent }));
    await expect(loadPlacesCache(5 + PLACES_CACHE_MAX_AGE_MS)).resolves.toBeNull();
    expect(storage.removeItem).toHaveBeenCalledWith(cacheKey);
    jest.mocked(storage.getItem).mockResolvedValueOnce(JSON.stringify({ savedAt: 5, places: [null, { kind: 'police', lat: 'oops' }, recent[0]] }));
    await expect(loadPlacesCache(6)).resolves.toEqual({ savedAt: 5, places: recent });
  });

  test('a broken storage backend is treated as an absent cache', async () => {
    jest.mocked(storage.getItem).mockRejectedValueOnce(new Error('STORAGE_UNAVAILABLE'));
    await expect(loadPlacesCache()).resolves.toBeNull();
  });
});
