import type { Race, RaceKind } from './types';

export const ROAD_PRESETS: { label: string; km: number }[] = [
  { label: '5K', km: 5 },
  { label: '10K', km: 10 },
  { label: '20K', km: 20 },
  { label: 'Semi 21K', km: 21.1 },
  { label: 'Marathon', km: 42.195 }
];

export type DistanceFilter = 'all' | '5k' | '10k' | 'semi' | 'marathon' | 'trail' | 'hyrox' | 'other';

export const DISTANCE_FILTERS: { id: DistanceFilter; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: '5k', label: '5K' },
  { id: '10k', label: '10K' },
  { id: 'semi', label: '20K / Semi' },
  { id: 'marathon', label: 'Marathon' },
  { id: 'trail', label: 'Trail' },
  { id: 'hyrox', label: 'Hyrox' },
  { id: 'other', label: 'Autre' }
];

const near = (a: number, b: number) => Math.abs(a - b) < 0.3;

export function distanceCategory(r: Pick<Race, 'kind' | 'distanceKm'>): Exclude<DistanceFilter, 'all'> {
  if (r.kind === 'trail') return 'trail';
  if (r.kind === 'hyrox') return 'hyrox';
  const km = r.distanceKm ?? 0;
  if (near(km, 5)) return '5k';
  if (near(km, 10)) return '10k';
  if (near(km, 20) || near(km, 21.1)) return 'semi';
  if (near(km, 42.195)) return 'marathon';
  return 'other';
}

export function matchesFilter(r: Race, f: DistanceFilter): boolean {
  return f === 'all' || distanceCategory(r) === f;
}

function trimKm(km: number): string {
  return Number.isInteger(km) ? String(km) : km.toFixed(1).replace('.', ',').replace(/,0$/, '');
}

/** Texte du « dossard » : 10K, 21K, 42K, 8 KM, 23 KM, HYROX */
export function badgeLabel(r: Pick<Race, 'kind' | 'distanceKm'>): string {
  if (r.kind === 'hyrox') return 'HYROX';
  const km = r.distanceKm ?? 0;
  if (r.kind === 'road') {
    const cat = distanceCategory(r);
    if (cat === '5k') return '5K';
    if (cat === '10k') return '10K';
    if (near(km, 20)) return '20K';
    if (near(km, 21.1)) return '21K';
    if (cat === 'marathon') return '42K';
  }
  return `${trimKm(km)} KM`;
}

export function kindLabel(kind: RaceKind): string {
  return kind === 'road' ? 'Route' : kind === 'trail' ? 'Trail' : 'Hyrox';
}

export function longDistanceLabel(r: Race): string {
  if (r.kind === 'hyrox') {
    const f = r.hyroxFormat === 'doubles' ? 'Doubles' : r.hyroxFormat === 'relay' ? 'Relais' : 'Solo';
    return `Hyrox · ${f}`;
  }
  const cat = distanceCategory(r);
  const base = r.kind === 'trail' ? 'Trail' : 'Route';
  const named = r.kind === 'road' && cat === 'semi' && near(r.distanceKm ?? 0, 21.1) ? 'Semi-marathon' : r.kind === 'road' && cat === 'marathon' ? 'Marathon' : null;
  const km = `${trimKm(r.distanceKm ?? 0)} km`;
  const dplus = r.kind === 'trail' && r.elevation ? ` · ${r.elevation} m D+` : '';
  return named ? `${named} · ${km}` : `${base} · ${km}${dplus}`;
}

/** Ordre de tri à distance égale de date / lieu : route courte → longue, puis trail, puis Hyrox. */
export function distanceSortKey(r: Pick<Race, 'kind' | 'distanceKm'>): number {
  const km = r.distanceKm ?? 0;
  if (r.kind === 'hyrox') return 10000;
  return km;
}
