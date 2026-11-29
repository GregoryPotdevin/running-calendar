import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventCard } from '../components/EventCard';
import { Icon } from '../components/Icon';
import { useRaceStats } from '../data/hooks';
import { useApp } from '../data/store';
import { addDays, DAYS, MONTHS, parseISODate, toISODate, todayISO, weekdayMon0 } from '../lib/dates';
import { groupEvents } from '../lib/programme';
import type { Race } from '../lib/types';

export default function Month() {
  const { races } = useApp();
  const stats = useRaceStats();
  const today = todayISO();
  const [cursor, setCursor] = useState(() => {
    const t = parseISODate(today);
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [sel, setSel] = useState(today);

  const byDate = useMemo(() => {
    const m = new Map<string, Race[]>();
    for (const r of races) m.set(r.date, [...(m.get(r.date) ?? []), r]);
    return m;
  }, [races]);

  const weeks = useMemo(() => {
    const first = addDays(cursor, -weekdayMon0(cursor));
    const res: Date[][] = [];
    for (let w = 0; w < 6; w++) {
      const row = Array.from({ length: 7 }, (_, i) => addDays(first, w * 7 + i));
      if (w > 3 && row[0].getMonth() !== cursor.getMonth()) break;
      res.push(row);
    }
    return res;
  }, [cursor]);

  const [anim, setAnim] = useState<'' | 'from-right' | 'from-left'>('');
  const move = (n: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + n, 1);
    setCursor(next);
    setAnim(n > 0 ? 'from-right' : 'from-left');
    // jour sélectionné : aujourd'hui si on revient sur le mois courant, sinon le 1er du mois
    const t = parseISODate(today);
    setSel(t.getFullYear() === next.getFullYear() && t.getMonth() === next.getMonth() ? today : toISODate(next));
  };

  // Balayage horizontal sur la grille : gauche → mois suivant, droite → mois précédent
  const touch = useRef<{ x: number; y: number; t: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const p = e.touches[0];
    touch.current = { x: p.clientX, y: p.clientY, t: Date.now() };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - start.x;
    const dy = p.clientY - start.y;
    // geste franchement horizontal, assez long, et pas trop lent (évite les faux positifs en scrollant)
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - start.t < 800) move(dx < 0 ? 1 : -1);
  };
  const selRaces = byDate.get(sel) ?? [];
  const selDate = parseISODate(sel);

  return (
    <div className="month">
      <div className="month__head">
        <button className="iconbtn iconbtn--light" onClick={() => move(-1)} aria-label="Mois précédent">
          <Icon name="back" />
        </button>
        <h1 className="display">
          {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
        </h1>
        <button className="iconbtn iconbtn--light" onClick={() => move(1)} aria-label="Mois suivant">
          <Icon name="back" className="flip" />
        </button>
      </div>
      <div
        className="mgrid"
        role="grid"
        aria-label={`${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div key={`${cursor.getFullYear()}-${cursor.getMonth()}`} className={`mgrid__weeks${anim ? ` mgrid__weeks--${anim}` : ''}`}>
        <div className="mgrid__row mgrid__row--head" role="row">
          {['L', 'M', 'M', 'J', 'V', 'SAM', 'DIM'].map((d, i) => (
            <span key={i} role="columnheader" className={i > 4 ? 'is-we' : ''}>
              {d}
            </span>
          ))}
        </div>
        {weeks.map((row) => (
          <div className="mgrid__row" role="row" key={toISODate(row[0])}>
            {row.map((d, i) => {
              const iso = toISODate(d);
              const list = byDate.get(iso) ?? [];
              const out = d.getMonth() !== cursor.getMonth();
              const cls = ['mgrid__day', i > 4 ? 'is-we' : '', out ? 'is-out' : '', iso === sel ? 'is-sel' : '', iso === today ? 'is-today' : ''].join(' ');
              return (
                <button
                  key={iso}
                  role="gridcell"
                  className={cls}
                  onClick={() => setSel(iso)}
                  aria-label={`${d.getDate()} ${MONTHS[d.getMonth()]}${list.length ? `, ${list.length} course${list.length > 1 ? 's' : ''}` : ''}`}
                  aria-selected={iso === sel}
                >
                  <span>{d.getDate()}</span>
                  <span className="dots">
                    {list.slice(0, 3).map((r) => {
                      const st = stats(r.id).mine?.status;
                      return <span key={r.id} className={`dot ${st === 'registered' ? 'dot--in' : st === 'interested' ? 'dot--maybe' : ''}`} />;
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
        </div>
        <div className="legend small muted">
          <span><span className="dot dot--in" /> inscrit</span>
          <span><span className="dot dot--maybe" /> j'y pense</span>
          <span><span className="dot" /> le club</span>
        </div>
      </div>
      <h2 className="sectiontitle">
        {DAYS[weekdayMon0(selDate)]} {selDate.getDate()} {MONTHS[selDate.getMonth()]}
      </h2>
      {selRaces.length ? (
        <div className="stackgap">
          {groupEvents(selRaces).map((e) => (
            <EventCard key={e.key} event={e} showDate={false} />
          ))}
        </div>
      ) : (
        <div className="free">
          <span>Rien de prévu ce jour-là.</span>
          <Link to={`/ajouter?date=${sel}`}>+ Ajouter</Link>
        </div>
      )}
    </div>
  );
}
