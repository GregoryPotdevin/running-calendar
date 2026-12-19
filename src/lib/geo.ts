/**
 * Géocodage des villes, gratuit et sans clé :
 * - France : API Adresse (Base Adresse Nationale), très précise sur les petites communes
 *   https://adresse.data.gouv.fr/api-doc/adresse
 * - Monde : Photon (OpenStreetMap) https://photon.komoot.io
 */
import type { Race } from './types';

export interface CityResult {
  city: string;
  postcode: string;
  /** département / région / état, pour distinguer les homonymes */
  context: string;
  country: string;
  /** code ISO 3166-1 alpha-2 en majuscules (FR, BE, ES…) */
  countryCode: string;
  lat: number;
  lng: number;
}

async function searchFrance(q: string, signal?: AbortSignal): Promise<CityResult[]> {
  const url = `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&type=municipality&limit=5&autocomplete=1`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`api-adresse ${res.status}`);
  const json = (await res.json()) as {
    features: { geometry: { coordinates: [number, number] }; properties: { city: string; postcode: string; context: string } }[];
  };
  return json.features.map((f) => ({
    city: f.properties.city,
    postcode: f.properties.postcode,
    context: f.properties.context,
    country: 'France',
    countryCode: 'FR',
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1]
  }));
}

const PLACE_TYPES = new Set(['city', 'town', 'village', 'municipality', 'hamlet', 'locality', 'suburb', 'district']);

async function searchWorld(q: string, signal?: AbortSignal): Promise<CityResult[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lang=fr&layer=city`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`photon ${res.status}`);
  const json = (await res.json()) as {
    features: {
      geometry: { coordinates: [number, number] };
      properties: { name?: string; country?: string; countrycode?: string; state?: string; county?: string; postcode?: string; type?: string; osm_value?: string };
    }[];
  };
  return json.features
    .filter((f) => f.properties.name && f.properties.countrycode && PLACE_TYPES.has(f.properties.type ?? f.properties.osm_value ?? 'city'))
    .map((f) => ({
      city: f.properties.name!,
      postcode: f.properties.postcode ?? '',
      context: [f.properties.county, f.properties.state].filter(Boolean).join(', '),
      country: f.properties.country ?? f.properties.countrycode!.toUpperCase(),
      countryCode: f.properties.countrycode!.toUpperCase(),
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1]
    }));
}

/** Villes françaises en premier, puis le reste du monde ; sans doublons. */
export async function searchCities(q: string, signal?: AbortSignal): Promise<CityResult[]> {
  if (q.trim().length < 2) return [];
  const [fr, world] = await Promise.allSettled([searchFrance(q, signal), searchWorld(q, signal)]);
  const frList = fr.status === 'fulfilled' ? fr.value : [];
  const worldList = world.status === 'fulfilled' ? world.value : [];
  // si l'API française répond, Photon ne sert qu'à l'étranger ; sinon on garde tout
  const abroad = frList.length || fr.status === 'fulfilled' ? worldList.filter((r) => r.countryCode !== 'FR') : worldList;
  const seen = new Set<string>();
  const unique = [...frList, ...abroad].filter((r) => {
    const k = `${r.city.toLowerCase()}|${r.countryCode}|${r.context.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  // pertinence : nom identique à la saisie, puis commençant par la saisie, puis le reste ;
  // à pertinence égale, l'ordre d'origine (France d'abord) est conservé
  const nq = normalize(q);
  const rank = (r: CityResult) => {
    const n = normalize(r.city);
    return n === nq ? 0 : n.startsWith(nq) ? 1 : 2;
  };
  return unique
    .map((r, i) => ({ r, i, k: rank(r) }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.r)
    .slice(0, 8);
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** La course a-t-elle lieu hors de France ? (anciennes courses sans pays = France) */
export function isAbroad(r: Pick<Race, 'country' | 'countryCode'>): boolean {
  if (r.countryCode) return r.countryCode.toUpperCase() !== 'FR';
  return !!r.country && !/^france$/i.test(r.country.trim());
}

/** « Versailles » en France, « Barcelone, Espagne » à l'étranger. */
export function placeLabel(r: Pick<Race, 'city' | 'country' | 'countryCode'>): string {
  return isAbroad(r) ? `${r.city}, ${r.country || r.countryCode}` : r.city;
}
