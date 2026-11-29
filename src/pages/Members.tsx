import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/bits';
import { toggleFavorite } from '../data/api';
import { fullName, useApp } from '../data/store';
import { formatShort, todayISO } from '../lib/dates';
import { badgeLabel } from '../lib/distances';
import type { Member } from '../lib/types';
import { normalizeCity } from '../lib/programme';
import { placeLabel } from '../lib/geo';

export default function Members() {
  const { members, priv, user, participations, raceById, group } = useApp();
  const [q, setQ] = useState('');
  const fav = new Set(priv.favorites);
  const today = todayISO();

  const nextOf = useMemo(() => {
    const m = new Map<string, { count: number; next?: string; maybe: number }>();
    for (const p of participations) {
      const r = raceById.get(p.raceId);
      if (!r || r.date < today) continue;
      const e = m.get(p.uid) ?? { count: 0, maybe: 0 };
      if (p.status === 'registered') {
        e.count++;
        const cur = e.next ? raceById.get(e.next) : undefined;
        if (!cur || r.date < cur.date) e.next = r.id;
      } else e.maybe++;
      m.set(p.uid, e);
    }
    return m;
  }, [participations, raceById, today]);

  const filtered = members.filter((m) => !q || normalizeCity(fullName(m)).includes(normalizeCity(q)));
  const favs = filtered.filter((m) => fav.has(m.id));
  const others = filtered.filter((m) => !fav.has(m.id));

  const Row = ({ m }: { m: Member }) => {
    const info = nextOf.get(m.id);
    const next = info?.next ? raceById.get(info.next) : undefined;
    const isFav = fav.has(m.id);
    return (
      <li className="member">
        <Avatar member={m} size={42} fav={isFav} />
        <Link to={`/membre/${m.id}`} className="member__text">
          <strong>
            {fullName(m)}
            {m.id === user?.uid && <span className="muted"> (moi)</span>}
          </strong>
          <span className="muted small">
            {next
              ? `${info!.count} à venir · prochaine : ${badgeLabel(next)} ${placeLabel(next)}, ${formatShort(next.date)}`
              : info?.maybe
                ? `Rien de confirmé · ${info.maybe} envie${info.maybe > 1 ? 's' : ''}`
                : 'Rien de prévu'}
          </span>
        </Link>
        {m.id !== user?.uid && (
          <button
            className={`starbtn${isFav ? ' is-on' : ''}`}
            aria-pressed={isFav}
            aria-label={isFav ? `Retirer ${fullName(m)} des favoris` : `Ajouter ${fullName(m)} aux favoris`}
            onClick={() => user && toggleFavorite(user.uid, m.id, isFav)}
          >
            ★
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="members">
      <div className="subhead">
        <h1 className="display">Membres</h1>
        <span className="muted small">{group?.name} · {members.length}</span>
      </div>
      <div className="searchbox">
        <label className="sr-only" htmlFor="q">
          Rechercher un membre
        </label>
        <input id="q" type="search" placeholder="Rechercher un membre" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {favs.length > 0 && (
        <>
          <h2 className="sectiontitle sectiontitle--fav">★ Mes favoris · {favs.length}</h2>
          <ul className="memberlist">
            {favs.map((m) => (
              <Row key={m.id} m={m} />
            ))}
          </ul>
        </>
      )}
      <h2 className="sectiontitle">{favs.length ? 'Tout le club' : 'Membres'}</h2>
      {favs.length === 0 && <p className="muted small">Touche ★ pour mettre quelqu'un en favori : ses courses ressortent dans l'onglet « Favoris ».</p>}
      <ul className="memberlist">
        {others.map((m) => (
          <Row key={m.id} m={m} />
        ))}
      </ul>
    </div>
  );
}
