import { addDays, parseISODate, toISODate, weekdayMon0, MONTHS } from './dates';
import { distanceSortKey } from './distances';
import type { Race } from './types';
import { placeLabel } from './geo';

/** Plusieurs courses le même jour au même endroit (ex. Semi + Marathon de Deauville) → une carte fusionnée. */
export interface EventGroup {
  key: string;
  date: string;
  city: string;
  races: Race[];
}

export interface DayBlock {
  date: string;
  events: EventGroup[];
}

export type ProgrammeRow =
  | { type: 'month'; key: string; label: string; raceCount: number }
  | { type: 'today'; key: string }
  | { type: 'weekend'; key: string; saturday: string; sunday: string; days: DayBlock[] }
  | { type: 'weekday'; key: string; date: string; day: DayBlock };

export function normalizeCity(city: string): string {
  return city
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Regroupe les courses d'une même journée par lieu, tri par distance à l'intérieur, puis par nom de ville. */
export function groupEvents(races: Race[]): EventGroup[] {
  const map = new Map<string, EventGroup>();
  for (const r of races) {
    const key = `${r.date}|${normalizeCity(r.city)}|${(r.countryCode ?? 'FR').toUpperCase()}`;
    const g = map.get(key) ?? { key, date: r.date, city: placeLabel(r), races: [] };
    g.races.push(r);
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) {
    g.races.sort((a, b) => distanceSortKey(a) - distanceSortKey(b) || a.name.localeCompare(b.name, 'fr'));
  }
  return groups.sort((a, b) => (a.races[0].startTime ?? '99').localeCompare(b.races[0].startTime ?? '99') || a.city.localeCompare(b.city, 'fr'));
}

export interface BuildOptions {
  /** Premier jour affiché (YYYY-MM-DD) */
  from: string;
  /** Nombre de semaines affichées */
  weeks: number;
  today: string;
  showFreeWeekends: boolean;
}

/**
 * Construit la chronologie : un bloc par week-end (même vide), les jours de semaine
 * n'apparaissent que s'ils ont une course. Dans un week-end, samedi et dimanche restent
 * deux jours distincts, triés.
 */
export function buildProgramme(races: Race[], opts: BuildOptions): ProgrammeRow[] {
  const byDate = new Map<string, Race[]>();
  for (const r of races) {
    const list = byDate.get(r.date) ?? [];
    list.push(r);
    byDate.set(r.date, list);
  }
  const dayBlock = (iso: string): DayBlock | null => {
    const list = byDate.get(iso);
    return list && list.length ? { date: iso, events: groupEvents(list) } : null;
  };

  const start = parseISODate(opts.from);
  const monday = addDays(start, -weekdayMon0(start));
  const rows: ProgrammeRow[] = [];
  let currentMonth = '';
  const monthCounts = new Map<string, number>();
  const monthRowIndex = new Map<string, number>();

  const ensureMonth = (iso: string) => {
    const d = parseISODate(iso);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (key !== currentMonth) {
      currentMonth = key;
      monthRowIndex.set(key, rows.length);
      rows.push({ type: 'month', key: `m-${key}`, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, raceCount: 0 });
    }
    return key;
  };
  const count = (monthKey: string, n: number) => monthCounts.set(monthKey, (monthCounts.get(monthKey) ?? 0) + n);

  for (let w = 0; w < opts.weeks; w++) {
    const mon = addDays(monday, w * 7);
    for (let i = 0; i < 5; i++) {
      const iso = toISODate(addDays(mon, i));
      if (iso < opts.from) continue;
      const block = dayBlock(iso);
      if (!block) continue;
      const mk = ensureMonth(iso);
      count(mk, block.events.reduce((n, e) => n + e.races.length, 0));
      rows.push({ type: 'weekday', key: `d-${iso}`, date: iso, day: block });
    }
    const sat = toISODate(addDays(mon, 5));
    const sun = toISODate(addDays(mon, 6));
    if (sun < opts.from) continue;
    const days = [sat, sun].filter((iso) => iso >= opts.from).map(dayBlock).filter((b): b is DayBlock => b !== null);
    if (!days.length && !opts.showFreeWeekends) continue;
    const mk = ensureMonth(sat < opts.from ? sun : sat);
    count(mk, days.reduce((n, d) => n + d.events.reduce((m, e) => m + e.races.length, 0), 0));
    rows.push({ type: 'weekend', key: `w-${sat}`, saturday: sat, sunday: sun, days });
  }

  for (const [mk, idx] of monthRowIndex) {
    const row = rows[idx];
    if (row.type === 'month') row.raceCount = monthCounts.get(mk) ?? 0;
  }

  // Repère « aujourd'hui » : avant la première ligne qui commence après aujourd'hui.
  const firstDate = (r: ProgrammeRow) => (r.type === 'weekend' ? r.saturday : r.type === 'weekday' ? r.date : null);
  const idx = rows.findIndex((r) => {
    const d = firstDate(r);
    return d !== null && d > opts.today;
  });
  const hasPastRows = rows.some((r) => {
    const d = firstDate(r);
    return d !== null && d <= opts.today;
  });
  if (hasPastRows) {
    let at = idx === -1 ? rows.length : idx;
    // ne pas séparer un en-tête de mois de sa première ligne
    if (at > 0 && rows[at - 1].type === 'month') at -= 1;
    rows.splice(at, 0, { type: 'today', key: 'today' });
  }
  return rows;
}
