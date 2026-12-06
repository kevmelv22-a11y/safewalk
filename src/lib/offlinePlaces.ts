import AsyncStorage from '@react-native-async-storage/async-storage';
import { validCoords } from './coords';
import { PLACE_KIND_KEYS, type NearbyPlace } from './safePlaces';

const KEY = 'safewalk.offlinePlaces.v1';
export const PLACES_CACHE_MAX_AGE_MS = 24 * 3600_000;

export type PlacesCache = {
  savedAt: number;
  places: NearbyPlace[];
};

export async function savePlacesCache({ savedAt, places }: PlacesCache): Promise<void> {
  // Bewaar geen exacte zoeklocatie. Een oude cache met zoekcoördinaten wordt overschreven.
  await AsyncStorage.setItem(KEY, JSON.stringify({ savedAt, places }));
}

function isPlace(place: unknown): place is NearbyPlace {
  if (typeof place !== 'object' || place === null) return false;
  const p = place as Partial<NearbyPlace>;
  return typeof p.id === 'string' && typeof p.kind === 'string' && Object.prototype.hasOwnProperty.call(PLACE_KIND_KEYS, p.kind)
    && typeof p.name === 'string' && validCoords(p.lat, p.lng) && typeof p.distanceM === 'number' && Number.isFinite(p.distanceM)
    && (p.openingHours === undefined || typeof p.openingHours === 'string');
}

export async function loadPlacesCache(now = Date.now()): Promise<PlacesCache | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as PlacesCache;
    if (!c || !Array.isArray(c.places) || !Number.isFinite(c.savedAt)) return null;
    if (c.savedAt > now || now - c.savedAt >= PLACES_CACHE_MAX_AGE_MS) {
      await AsyncStorage.removeItem(KEY);
      return null;
    }
    const clean = { savedAt: c.savedAt, places: c.places.filter(isPlace) };
    // Migreer de oude cache zonder de oorspronkelijke zoekcoördinaten nog te bewaren.
    if ('lat' in c || 'lng' in c) await savePlacesCache(clean).catch(() => {});
    return clean;
  } catch { return null; }
}
