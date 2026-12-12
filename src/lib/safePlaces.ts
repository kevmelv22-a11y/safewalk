import { i18n } from '../i18n';
import { navigationLinks } from '../../convex/liveShare';
import { validCoords } from './coords';

/**
 * Gratis Overpass-mirrors zonder API-sleutel. Alleen aanroepen na een tik van de gebruiker.
 * overpass-api.de staat hier bewust niet bij: die instantie weigert app-verkeer (502, time-out,
 * of HTTP 200 met een ban-fout) en de gebruikersvoorwaarden sluiten apps uit.
 * Dresel is per werelddeel (Geofabrik, dagelijks). VK Maps en Private.coffee zijn wereldwijd.
 */
export const OVERPASS_USER_AGENT = 'SafeWalk/1.0 (nl.safewalk.app; nearby-places; support@vonkbyte.nl)';
export const OVERPASS_REGION_MIRRORS = {
  eu: 'https://ovp.dresel.systems/api/interpreter',
  na: 'https://ovp.dresel.systems/api-na/interpreter',
  ca: 'https://ovp.dresel.systems/api-ca/interpreter',
  sa: 'https://ovp.dresel.systems/api-sa/interpreter',
  as: 'https://ovp.dresel.systems/api-as/interpreter',
  af: 'https://ovp.dresel.systems/api-af/interpreter',
  oc: 'https://ovp.dresel.systems/api-oc/interpreter',
} as const;
export const OVERPASS_GLOBAL_MIRRORS = [
  'https://maps.vk.com/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
] as const;
export type OverpassRegion = keyof typeof OVERPASS_REGION_MIRRORS;
export const OVERPASS_RADIUS_M = 2500;
/** Per categorie, zodat een drukke categorie (supermarkt) de rest niet van de server afsnijdt. */
export const OVERPASS_PER_KIND = 8;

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

const OVERPASS_FILTERS = [
  'nwr["amenity"="police"]',
  'nwr["amenity"="hospital"]',
  'nwr["amenity"="clinic"]',
  'nwr["amenity"="pharmacy"]',
  'nwr["shop"="supermarket"]',
  'nwr["amenity"="fuel"]',
] as const;

/**
 * Lichte query: tags + middelpunt, geen volledige way-geometrie (`out body` maakt antwoorden
 * groot en laat de server op time-out lopen). Elke categorie krijgt een eigen limiet.
 */
export function overpassQuery(lat: number, lng: number, radiusM = OVERPASS_RADIUS_M): string {
  if (!validCoords(lat, lng)) throw new Error('BAD_COORDS');
  const r = Math.min(Math.max(Math.round(radiusM), 200), 5000);
  const around = `(around:${r},${lat.toFixed(6)},${lng.toFixed(6)})`;
  const blocks = OVERPASS_FILTERS.map((filter) => `${filter}${around};\nout tags center ${OVERPASS_PER_KIND};`).join('\n');
  return `[out:json][timeout:12];\n${blocks}`;
}

/** Ruwe Geofabrik-doos. Een misser valt terug op een wereldwijde mirror. */
export function overpassRegion(lat: number, lng: number): OverpassRegion | null {
  if (!validCoords(lat, lng)) return null;
  if (lat >= -50 && lat <= 0 && lng >= 110 && lng <= 180) return 'oc';
  if (lat >= -50 && lat <= 10 && lng >= -180 && lng <= -120) return 'oc';
  if (lng <= -30) {
    if (lat >= 23) return 'na';
    if (lat >= 7 && lng >= -92 && lng <= -77) return 'ca';
    if (lat >= 14) return 'na';
    return 'sa';
  }
  if (lat >= 34 && lat <= 72 && lng >= -25 && lng <= 45) return 'eu';
  if (lat >= -35 && lat < 37 && lng >= -20 && lng <= 52) return 'af';
  if (lng > 45 || (lat > 0 && lng >= 26)) return 'as';
  return null;
}

export function overpassMirrors(lat: number, lng: number): string[] {
  const region = overpassRegion(lat, lng);
  const regional = region ? OVERPASS_REGION_MIRRORS[region] : null;
  return regional ? [regional, ...OVERPASS_GLOBAL_MIRRORS] : [...OVERPASS_GLOBAL_MIRRORS];
}

export function readOverpassPayload(data: unknown): { ok: true; elements: OverpassEl[]; healthy: boolean } | { ok: false } {
  if (typeof data !== 'object' || data === null) return { ok: false };
  const rec = data as Record<string, unknown>;
  if (typeof rec.error === 'string' && rec.error.trim()) return { ok: false };
  if (!Array.isArray(rec.elements)) return { ok: false };
  const remark = typeof rec.remark === 'string' ? rec.remark : '';
  if (remark && /error|timed out|timeout|runtime/i.test(remark) && rec.elements.length === 0) return { ok: false };
  const osm = rec.osm3s;
  const ts = osm && typeof osm === 'object' && typeof (osm as { timestamp_osm_base?: unknown }).timestamp_osm_base === 'string'
    ? (osm as { timestamp_osm_base: string }).timestamp_osm_base
    : '';
  const healthy = /^\d{4}-\d{2}-\d{2}T/.test(ts);
  if (rec.elements.length === 0 && !healthy) return { ok: false };
  return { ok: true, elements: rec.elements as OverpassEl[], healthy };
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
