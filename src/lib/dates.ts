/** Utilitaires de dates. Toutes les dates de course sont des chaînes locales YYYY-MM-DD. */

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  r.setDate(r.getDate() + n);
  return r;
}

export function todayISO(now = new Date()): string {
  return toISODate(now);
}

/** 0 = lundi … 6 = dimanche */
export function weekdayMon0(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function isWeekend(d: Date): boolean {
  return weekdayMon0(d) >= 5;
}

/** Samedi du week-end auquel appartient la date (ou du week-end suivant si en semaine). */
export function saturdayOnOrAfter(d: Date): Date {
  const wd = weekdayMon0(d);
  if (wd === 6) return addDays(d, -1);
  return addDays(d, 5 - wd);
}

/** Numéro de semaine ISO 8601. */
export function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MONTHS_SHORT = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
export const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const DAYS_SHORT = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];

export function dayShort(d: Date): string {
  return DAYS_SHORT[weekdayMon0(d)];
}

/** « dim 6 déc » */
export function formatShort(iso: string): string {
  const d = parseISODate(iso);
  return `${dayShort(d)} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** « dimanche 6 décembre 2026 » */
export function formatLong(iso: string): string {
  const d = parseISODate(iso);
  return `${DAYS[weekdayMon0(d)]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((parseISODate(toISO).getTime() - parseISODate(fromISO).getTime()) / 86400000);
}

export function relativeLabel(iso: string, today = todayISO()): string {
  const n = daysBetween(today, iso);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n === -1) return 'hier';
  if (n > 0) return `dans ${n} jours`;
  return 'terminée';
}

/** Une course est « finie » à partir de 18h le jour J, ou le lendemain. */
export function isRaceOver(iso: string, now = new Date()): boolean {
  const today = toISODate(now);
  if (iso < today) return true;
  return iso === today && now.getHours() >= 18;
}

export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.round(totalSeconds % 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatPace(totalSeconds: number, km: number | null): string | null {
  if (!km || km <= 0) return null;
  const per = totalSeconds / km;
  return `${Math.floor(per / 60)}:${pad(Math.round(per % 60))} /km`;
}
