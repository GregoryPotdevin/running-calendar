import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventCard } from '../components/EventCard';
import { Spinner } from '../components/bits';
import { useScopeFilter, type Scope } from '../data/hooks';
import { useApp } from '../data/store';
import { addDays, dayShort, isoWeek, MONTHS_SHORT, parseISODate, saturdayOnOrAfter, toISODate, todayISO, weekdayMon0 } from '../lib/dates';
import { DISTANCE_FILTERS, matchesFilter, type DistanceFilter } from '../lib/distances';
import { buildProgramme, type DayBlock } from '../lib/programme';

function usePersisted<T extends string>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => (localStorage.getItem(key) as T) || initial);
  return [v, (nv: T) => (localStorage.setItem(key, nv), setV(nv))];
}

export function ScopeTabs({ scope, setScope }: { scope: Scope; setScope: (s: Scope) => void }) {
  const items: { v: Scope; label: string }[] = [
    { v: 'club', label: 'Club' },
    { v: 'fav', label: '★ Favoris' },
    { v: 'me', label: 'Moi' }
  ];
  return (
    <div className="seg seg--dark" role="group" aria-label="Afficher">
      {items.map((i) => (
        <button key={i.v} type="button" aria-pressed={scope === i.v} className={scope === i.v ? 'is-on' : ''} onClick={() => setScope(i.v)}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

export function DistanceChips({ value, onChange }: { value: DistanceFilter; onChange: (d: DistanceFilter) => void }) {
  return (
    <div className="chips" role="group" aria-label="Distance">
      {DISTANCE_FILTERS.map((d) => (
        <button key={d.id} type="button" aria-pressed={value === d.id} className={`chip${value === d.id ? ' is-on' : ''}`} onClick={() => onChange(d.id)}>
          {d.label}
        </button>
      ))}
    </div>
  );
}

function DayLabel({ iso }: { iso: string }) {
  const d = parseISODate(iso);
  return (
    <div className="daylabel">
      {dayShort(d).toUpperCase()} {d.getDate()}
    </div>
  );
}

function Day({ block, label }: { block: DayBlock; label: boolean }) {
  return (
    <div className="day">
      {label && <DayLabel iso={block.date} />}
      <div className="day__events">
        {block.events.map((e) => (
          <EventCard key={e.key} event={e} showDate={false} />
        ))}
      </div>
    </div>
  );
}

export default function Programme() {
  const { races, me, isActive } = useApp();
  const [scope, setScope] = usePersisted<Scope>('scope', 'club');
  const [dist, setDist] = usePersisted<DistanceFilter>('dist', 'all');
  const [showFree, setShowFree] = usePersisted<'1' | '0'>('showFree', '1');
  // 6 mois affichés par défaut (26 semaines), +3 mois à chaque clic
  const [weeks, setWeeks] = useState(26);
  const [weeksBack, setWeeksBack] = useState(0);
  const scopeFilter = useScopeFilter(scope);

  const today = todayISO();
  const rows = useMemo(() => {
    const t = parseISODate(today);
    // si on est le week-end, on part du samedi ; sinon d'aujourd'hui
    const start = weekdayMon0(t) >= 5 ? saturdayOnOrAfter(t) : t;
    const from = toISODate(addDays(start, -7 * weeksBack));
    const filtered = races.filter((r) => matchesFilter(r, dist) && scopeFilter(r));
    return buildProgramme(filtered, { from, weeks: weeks + weeksBack, today, showFreeWeekends: showFree === '1' });
  }, [races, dist, scopeFilter, today, weeks, weeksBack, showFree]);

  if (!isActive || !me) return <Spinner />;

  const freeText = scope === 'club' ? 'Week-end libre' : scope === 'fav' ? 'Aucun favori ne court' : 'Tu ne cours pas ce week-end';

  return (
    <div className="programme">
      <div className="programme__head">
        <ScopeTabs scope={scope} setScope={setScope} />
      </div>
      <div className="filters">
        <DistanceChips value={dist} onChange={setDist} />
        <label className="check">
          <input type="checkbox" checked={showFree === '1'} onChange={(e) => setShowFree(e.target.checked ? '1' : '0')} />
          Week-ends libres
        </label>
      </div>

      <button type="button" className="linkbtn" onClick={() => setWeeksBack((w) => w + 4)}>
        ↑ Voir les semaines précédentes
      </button>

      <div className="timeline">
        {rows.map((row) => {
          if (row.type === 'month')
            return (
              <h2 key={row.key} className="monthhead">
                <span>{row.label.split(' ')[0]}</span>
                {row.raceCount > 0 && <small>{row.raceCount} course{row.raceCount > 1 ? 's' : ''}</small>}
              </h2>
            );
          if (row.type === 'today')
            return (
              <div key={row.key} className="todayline">
                <span>AUJOURD'HUI</span>
              </div>
            );
          if (row.type === 'weekday') {
            const d = parseISODate(row.date);
            return (
              <section key={row.key} className="wrow wrow--weekday" aria-label={`En semaine, ${dayShort(d)} ${d.getDate()}`}>
                <div className="wrow__date">
                  <span className="tag">SEMAINE</span>
                  <span className="wrow__days wrow__days--sm">
                    {dayShort(d).toUpperCase()} {d.getDate()}
                  </span>
                </div>
                <div className="wrow__body">
                  <Day block={row.day} label={false} />
                </div>
              </section>
            );
          }
          const sat = parseISODate(row.saturday);
          const sun = parseISODate(row.sunday);
          const days = sat.getMonth() === sun.getMonth() ? `${sat.getDate()}–${sun.getDate()}` : `${sat.getDate()}/${sun.getDate()}`;
          if (!row.days.length)
            return (
              <section key={row.key} className="wrow wrow--free" aria-label={`Week-end du ${sat.getDate()} ${MONTHS_SHORT[sat.getMonth()]}`}>
                <div className="wrow__date">
                  <span className="wrow__days wrow__days--muted">{days}</span>
                </div>
                <div className="wrow__body">
                  <div className="free">
                    <span>{freeText}</span>
                    {scope === 'club' && <Link to={`/ajouter?date=${row.saturday}`}>+ Ajouter</Link>}
                  </div>
                </div>
              </section>
            );
          return (
            <section key={row.key} className="wrow" aria-label={`Week-end du ${sat.getDate()} ${MONTHS_SHORT[sat.getMonth()]}`}>
              <div className="wrow__date">
                <span className="wrow__days">{days}</span>
                <span className="wrow__sub">S · D</span>
                <span className="wrow__week">sem. {isoWeek(sat)}</span>
              </div>
              <div className="wrow__body">
                {row.days.map((b) => (
                  <Day key={b.date} block={b} label />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <button type="button" className="btn btn--outline btn--block" onClick={() => setWeeks((w) => w + 12)}>
        Voir les 3 mois suivants
      </button>
    </div>
  );
}
