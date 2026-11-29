/**
 * Géocodage des villes via l'API Adresse (Base Adresse Nationale) — gratuite, sans clé, France uniquement.
 * https://adresse.data.gouv.fr/api-doc/adresse
 */
export interface CityResult {
  city: string;
  postcode: string;
  context: string;
  lat: number;
  lng: number;
}

export async function searchCities(q: string, signal?: AbortSignal): Promise<CityResult[]> {
  if (q.trim().length < 2) return [];
  const url = `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&type=municipality&limit=6&autocomplete=1`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    features: { geometry: { coordinates: [number, number] }; properties: { city: string; postcode: string; context: string } }[];
  };
  return json.features.map((f) => ({
    city: f.properties.city,
    postcode: f.properties.postcode,
    context: f.properties.context,
    lng: f.geometry.coordinates[0],
    lat: f.geometry.coordinates[1]
  }));
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
