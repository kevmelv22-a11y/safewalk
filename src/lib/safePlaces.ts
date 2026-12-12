import { i18n } from '../i18n';
import { navigationLinks } from '../../convex/liveShare';
import { validCoords } from './coords';

/** Publieke Overpass-endpoint (gratis, geen sleutel). Alleen aanroepen na een tik van de gebruiker. */
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
export const OVERPASS_RADIUS_M = 2500;

export type PlaceKind = 'police' | 'hospital' | 'clinic' | 'pharmacy' | 'supermarket' | 'fuel';

export type NearbyPlace = {
  id: string;
  kind: PlaceKind;
  name: string;
  lat: number;
  lng: number;
  distanceM: number;
  openingHours?: string;
  maybeOpen24h: boolean;
};

export const PLACE_KIND_KEYS = {
  police: 'ui.placePolice',
  hospital: 'ui.placeHospital',
  clinic: 'ui.placeClinic',
  pharmacy: 'ui.placePharmacy',
  supermarket: 'ui.placeShop',
  fuel: 'ui.placeFuel',
} as const satisfies Record<PlaceKind, string>;
export const PLACE_KIND_ORDER = Object.keys(PLACE_KIND_KEYS) as PlaceKind[];

/** @deprecated Use PLACE_KIND_KEYS with i18n.t so the label follows the active language. */
export const PLACE_KIND_NL: Record<PlaceKind, string> = {
  police: i18n.t('ui.placePolice'),
  hospital: i18n.t('ui.placeHospital'),
  clinic: i18n.t('ui.placeClinic'),
  pharmacy: i18n.t('ui.placePharmacy'),
  supermarket: i18n.t('ui.placeShop'),
  fuel: i18n.t('ui.placeFuel'),
};

export const SAFE_PLACES_DISCLAIMER_NL =
  i18n.t('ui.placesDisclaimer');

export function overpassQuery(lat: number, lng: number, radiusM = OVERPASS_RADIUS_M): string {
  if (!validCoords(lat, lng)) throw new Error('BAD_COORDS');
  const r = Math.min(Math.max(Math.round(radiusM), 200), 5000);
  const around = `(around:${r},${lat.toFixed(6)},${lng.toFixed(6)})`;
  return `[out:json][timeout:20];(
  nwr["amenity"="police"]${around};
  nwr["amenity"="hospital"]${around};
  nwr["amenity"="clinic"]${around};
  nwr["amenity"="pharmacy"]${around};
  nwr["shop"="supermarket"]${around};
  nwr["amenity"="fuel"]${around};
);out body center;`;
}

export function classifyTags(tags: Record<string, string> | undefined): PlaceKind | null {
  if (!tags) return null;
  if (tags.amenity === 'police') return 'police';
  if (tags.amenity === 'hospital') return 'hospital';
  if (tags.amenity === 'clinic') return 'clinic';
  if (tags.amenity === 'pharmacy') return 'pharmacy';
  if (tags.shop === 'supermarket') return 'supermarket';
  if (tags.amenity === 'fuel') return 'fuel';
  return null;
}

function haversineM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const dLat = (bLat - aLat) * Math.PI / 180;
  const dLng = (bLng - aLng) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

type OverpassEl = {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

export function parseOverpass(data: { elements?: OverpassEl[] } | null | undefined, origin: { lat: number; lng: number }): NearbyPlace[] {
  if (!validCoords(origin.lat, origin.lng)) return [];
  const out: NearbyPlace[] = [];
  const seen = new Set<string>();
  for (const el of data?.elements ?? []) {
    if (!el || typeof el !== 'object') continue;
    const kind = classifyTags(el.tags);
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!kind || !validCoords(lat, lng)) continue;
    const plat = lat as number;
    const plng = lng as number;
    const id = `${el.type ?? 'n'}/${el.id ?? `${plat},${plng}`}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const rawHours = el.tags?.opening_hours;
    const hours = typeof rawHours === 'string' ? rawHours.trim() : '';
    const named = [el.tags?.name, el.tags?.['name:nl']].find((candidate) => typeof candidate === 'string' && candidate.trim());
    const name = (named?.trim() || i18n.t(PLACE_KIND_KEYS[kind])).trim();
    out.push({
      id,
      kind,
      name,
      lat: plat,
      lng: plng,
      distanceM: Math.round(haversineM(origin.lat, origin.lng, plat, plng)),
      openingHours: hours || undefined,
      maybeOpen24h: hours === '24/7',
    });
  }
  out.sort((a, b) => a.distanceM - b.distanceM);
  // Een drukke categorie verdringt de andere categorieën niet.
  return PLACE_KIND_ORDER.flatMap((kind) => out.filter((p) => p.kind === kind).slice(0, 6));
}

export function placeNavigateUrl(lat: number, lng: number, os: string): string | null {
  const links = navigationLinks(lat, lng);
  if (!links) return null;
  return os === 'ios' ? links.apple : links.google;
}
