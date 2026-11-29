import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CityInput } from '../components/CityInput';
import { DistanceBadge, Spinner } from '../components/bits';
import { useRaceStats } from '../data/hooks';
import { useApp } from '../data/store';
import { addDays, isWeekend, MONTHS_SHORT, parseISODate, toISODate, todayISO } from '../lib/dates';
import { matchesFilter, type DistanceFilter } from '../lib/distances';
import { distanceKm } from '../lib/geo';
import { normalizeCity } from '../lib/programme';
import type { Race } from '../lib/types';
import { placeLabel } from '../lib/geo';
import { DistanceChips } from './Programme';

const RaceMap = lazy(() => import('../components/RaceMap'));

export default function Explore() {
  const { allRaces, groupId } = useApp();
  const stats = useRaceStats();
  const today = todayISO();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [q, setQ] = useState('');
  const [dist, setDist] = useState<DistanceFilter>('all');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(toISODate(addDays(new Date(), 120)));
  const [weekendsOnly, setWeekendsOnly] = useState(false);
  const [around, setAround] = useState('');
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(40);

  const results = useMemo(() => {
    const nq = normalizeCity(q);
    return allRaces
      .filter((r) => r.date >= from && (!to || r.date <= to))
      .filter((r) => matchesFilter(r, dist))
      .filter((r) => !weekendsOnly || isWeekend(parseISODate(r.date)))
      .filter((r) => !nq || normalizeCity(`${r.name} ${r.city} ${r.country ?? ''}`).includes(nq))
      .filter((r) => !center || (r.lat != null && r.lng != null && distanceKm(center, { lat: r.lat, lng: r.lng }) <= radius))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [allRaces, from, to, dist, weekendsOnly, q, center, radius]);

  const clubLine = (r: Race) => {
    const s = stats(r.id);
    if (!r.groupIds.includes(groupId)) return 'Au programme d’un autre groupe';
    if (s.registered.length) return `${s.registered.length} du club inscrit${s.registered.length > 1 ? 's' : ''}`;
    if (s.interested.length) return `${s.interested.length} du club y pense${s.interested.length > 1 ? 'nt' : ''}`;
    return 'Personne du club pour l’instant';
  };

  return (
    <div className="explore">
      <div className="subhead">
        <h1 className="display">Explorer</h1>
        <div className="seg seg--dark" role="group" aria-label="Affichage">
          <button aria-pressed={view === 'list'} className={view === 'list' ? 'is-on' : ''} onClick={() => setView('list')}>
            Liste
          </button>
          <button aria-pressed={view === 'map'} className={view === 'map' ? 'is-on' : ''} onClick={() => setView('map')}>
            Carte
          </button>
        </div>
      </div>

      <div className="searchbox">
        <label className="sr-only" htmlFor="xq">
          Rechercher une course ou une ville
        </label>
        <input id="xq" type="search" placeholder="Course, ville…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <details className="card more">
        <summary>
          Filtres{' '}
          <span className="muted small">
            &nbsp;· du {from.split('-').reverse().slice(0, 2).join('/')} au {to ? to.split('-').reverse().slice(0, 2).join('/') : '…'}
            {center ? ` · ${radius} km autour de ${around}` : ''}
            {weekendsOnly ? ' · week-ends' : ''}
          </span>
        </summary>
        <div className="row2">
          <div className="field">
            <label htmlFor="from">Du</label>
            <input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="to">Au</label>
            <input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <CityInput
          label="Autour de"
          value={around}
          onChange={(v) => {
            setAround(v);
            if (!v) setCenter(null);
          }}
          onPick={(c) => {
            setAround(c.city);
            setCenter({ lat: c.lat, lng: c.lng });
          }}
        />
        {center && (
          <label className="field">
            <span>
              Rayon : <strong>{radius} km</strong>
            </span>
            <input type="range" min={5} max={200} step={5} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
          </label>
        )}
        <label className="check">
          <input type="checkbox" checked={weekendsOnly} onChange={(e) => setWeekendsOnly(e.target.checked)} /> Week-ends uniquement
        </label>
      </details>
      <DistanceChips value={dist} onChange={setDist} />

      <p className="muted small">{results.length} course{results.length > 1 ? 's' : ''} trouvée{results.length > 1 ? 's' : ''}</p>

      {view === 'map' ? (
        <Suspense fallback={<Spinner label="Chargement de la carte…" />}>
          <RaceMap races={results} center={center} />
          {results.some((r) => r.lat == null) && <p className="muted small">Les courses sans ville géolocalisée n'apparaissent pas sur la carte.</p>}
        </Suspense>
      ) : (
        <div className="stackgap">
          {results.map((r) => {
            const d = parseISODate(r.date);
            return (
              <Link key={r.id} to={`/course/${r.id}`} className="card minirace">
                <span className="minirace__date">
                  <strong>{d.getDate()}</strong>
                  <span>{MONTHS_SHORT[d.getMonth()].toUpperCase()}</span>
                </span>
                <span className="minirace__text">
                  <span>
                    <DistanceBadge race={r} size="sm" /> <strong>{r.name}</strong>
                  </span>
                  <span className="muted small">
                    {placeLabel(r)}
                    {center && r.lat != null && r.lng != null ? ` · ${Math.round(distanceKm(center, { lat: r.lat, lng: r.lng }))} km` : ''}
                  </span>
                  <span className="small strong">{clubLine(r)}</span>
                </span>
              </Link>
            );
          })}
          {results.length === 0 && (
            <div className="free">
              <span>Aucune course avec ces filtres.</span>
              <Link to="/ajouter">+ Ajouter</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
