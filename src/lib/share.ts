import { formatLong } from './dates';
import { longDistanceLabel } from './distances';
import type { Race } from './types';
import { placeLabel } from './geo';

export function raceUrl(raceId: string): string {
  return `${window.location.origin}/course/${raceId}`;
}

export function shareText(race: Race, extra?: string): string {
  const lines = [
    `🏃 ${race.name} — ${longDistanceLabel(race)}`,
    `📅 ${formatLong(race.date)}${race.startTime ? ` · ${race.startTime}` : ''}`,
    `📍 ${placeLabel(race)}`
  ];
  if (race.full) lines.push('⚠️ Complet');
  if (extra) lines.push(extra);
  lines.push(raceUrl(race.id));
  return lines.join('\n');
}

/** Lien WhatsApp universel (ouvre l'app sur mobile, WhatsApp Web sur ordinateur). */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Fichier .ics d'une course (journée entière ou horaire si connu). */
export function icsForRace(race: Race): string {
  const d = race.date.replace(/-/g, '');
  const esc = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, '\\n');
  let when: string[];
  if (race.startTime && /^\d{2}:\d{2}$/.test(race.startTime)) {
    const t = race.startTime.replace(':', '') + '00';
    when = [`DTSTART;TZID=Europe/Paris:${d}T${t}`, `DURATION:PT3H`];
  } else {
    const next = new Date(Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6, 8)) + 1);
    const n = `${next.getFullYear()}${String(next.getMonth() + 1).padStart(2, '0')}${String(next.getDate()).padStart(2, '0')}`;
    when = [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${n}`];
  }
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Allure//Club//FR',
    'BEGIN:VEVENT',
    `UID:${race.id}@allure`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    ...when,
    `SUMMARY:${esc(`${race.name} (${longDistanceLabel(race)})`)}`,
    `LOCATION:${esc(placeLabel(race))}`,
    `URL:${raceUrl(race.id)}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

export function downloadIcs(race: Race) {
  const blob = new Blob([icsForRace(race)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${race.name.replace(/[^\w\-]+/g, '-')}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
