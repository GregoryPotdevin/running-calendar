import { describe, expect, it } from 'vitest';
import { buildProgramme, groupEvents } from './programme';
import { badgeLabel } from './distances';
import { placeLabel } from './geo';
import { isoWeek, parseISODate, saturdayOnOrAfter, toISODate } from './dates';
import type { Race } from './types';

const race = (p: Partial<Race> & Pick<Race, 'id' | 'date'>): Race => ({
  name: p.id,
  kind: 'road',
  distanceKm: 10,
  city: 'Versailles',
  full: false,
  groupIds: ['g'],
  createdBy: 'u',
  createdByName: 'U',
  ...p
});

describe('groupEvents', () => {
  it('fusionne les courses même date / même ville et trie par distance', () => {
    const g = groupEvents([
      race({ id: 'marathon', date: '2027-04-25', city: 'Deauville', distanceKm: 42.195 }),
      race({ id: 'semi', date: '2027-04-25', city: 'deauville', distanceKm: 21.1 }),
      race({ id: 'autre', date: '2027-04-25', city: 'Caen', distanceKm: 10 })
    ]);
    expect(g).toHaveLength(2);
    const deauville = g.find((e) => e.races.length === 2)!;
    expect(deauville.races.map((r) => r.id)).toEqual(['semi', 'marathon']);
  });
});

describe('buildProgramme', () => {
  const today = '2026-11-29'; // dimanche
  it('liste chaque week-end, même vide, avec samedi et dimanche séparés et triés', () => {
    const rows = buildProgramme(
      [
        race({ id: 'dim', date: '2026-12-06' }),
        race({ id: 'sam', date: '2026-12-05', kind: 'trail', distanceKm: 23 }),
        race({ id: 'jeudi', date: '2026-12-31' })
      ],
      { from: '2026-11-28', weeks: 6, today, showFreeWeekends: true }
    );
    const weekends = rows.filter((r) => r.type === 'weekend');
    expect(weekends).toHaveLength(6);
    const first = weekends[1];
    if (first.type !== 'weekend') throw new Error();
    expect(first.days.map((d) => d.date)).toEqual(['2026-12-05', '2026-12-06']);
    const weekday = rows.find((r) => r.type === 'weekday');
    expect(weekday && weekday.type === 'weekday' && weekday.date).toBe('2026-12-31');
    // le jeudi 31 apparaît avant le week-end du 2-3 janvier
    const idxWeekday = rows.findIndex((r) => r.type === 'weekday');
    const idxJan = rows.findIndex((r) => r.type === 'weekend' && r.saturday === '2027-01-02');
    expect(idxWeekday).toBeLessThan(idxJan);
  });

  it('masque les week-ends libres si demandé', () => {
    const rows = buildProgramme([race({ id: 'a', date: '2026-12-06' })], { from: '2026-11-30', weeks: 4, today, showFreeWeekends: false });
    expect(rows.filter((r) => r.type === 'weekend')).toHaveLength(1);
  });

  it('compte les courses par mois', () => {
    const rows = buildProgramme([race({ id: 'a', date: '2026-12-06' }), race({ id: 'b', date: '2026-12-13' })], { from: '2026-11-30', weeks: 3, today, showFreeWeekends: true });
    const dec = rows.find((r) => r.type === 'month');
    expect(dec && dec.type === 'month' && dec.raceCount).toBe(2);
  });
});

describe('utilitaires', () => {
  it('libellés de dossard', () => {
    expect(badgeLabel({ kind: 'road', distanceKm: 21.1 })).toBe('21K');
    expect(badgeLabel({ kind: 'road', distanceKm: 42.195 })).toBe('42K');
    expect(badgeLabel({ kind: 'road', distanceKm: 8 })).toBe('8 KM');
    expect(badgeLabel({ kind: 'trail', distanceKm: 23 })).toBe('23 KM');
    expect(badgeLabel({ kind: 'hyrox', distanceKm: null })).toBe('HYROX');
  });
  it('dates', () => {
    expect(toISODate(saturdayOnOrAfter(parseISODate('2026-11-29')))).toBe('2026-11-28');
    expect(toISODate(saturdayOnOrAfter(parseISODate('2026-12-02')))).toBe('2026-12-05');
    expect(isoWeek(parseISODate('2026-12-06'))).toBe(49);
  });
});

describe('pays', () => {
  it('affiche le pays seulement hors de France', () => {
    expect(placeLabel({ city: 'Versailles', country: null, countryCode: null })).toBe('Versailles');
    expect(placeLabel({ city: 'Lyon', country: 'France', countryCode: 'FR' })).toBe('Lyon');
    expect(placeLabel({ city: 'Barcelone', country: 'Espagne', countryCode: 'ES' })).toBe('Barcelone, Espagne');
    expect(placeLabel({ city: 'Bruges', country: 'Belgique', countryCode: null })).toBe('Bruges, Belgique');
  });
  it('ne fusionne pas deux villes homonymes de pays différents', () => {
    const g = groupEvents([
      race({ id: 'a', date: '2027-05-01', city: 'Valence', countryCode: 'FR', country: 'France' }),
      race({ id: 'b', date: '2027-05-01', city: 'Valence', countryCode: 'ES', country: 'Espagne' })
    ]);
    expect(g).toHaveLength(2);
    expect(g.map((e) => e.city).sort()).toEqual(['Valence', 'Valence, Espagne']);
  });
});
