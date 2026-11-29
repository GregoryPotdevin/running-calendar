import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { Avatar, DistanceBadge, Spinner, StatusPill } from '../components/bits';
import { Icon } from '../components/Icon';
import { toggleFavorite, updateNames } from '../data/api';
import { fullName, useApp } from '../data/store';
import { formatDuration, MONTHS_SHORT, parseISODate, todayISO } from '../lib/dates';
import { distanceCategory } from '../lib/distances';
import type { Participation, Race } from '../lib/types';
import { placeLabel } from '../lib/geo';

const PR_CATS = [
  { id: '5k', label: '5K' },
  { id: '10k', label: '10K' },
  { id: 'semi', label: 'SEMI / 20K' },
  { id: 'marathon', label: 'MARATHON' }
] as const;

function NameEditor({ uid, first, last, onClose }: { uid: string; first: string; last: string; onClose: () => void }) {
  const [f, setF] = useState(first);
  const [l, setL] = useState(last);
  return (
    <form
      className="card pad form"
      onSubmit={async (e) => {
        e.preventDefault();
        await updateNames(uid, f, l);
        onClose();
      }}
    >
      <div className="row2">
        <div className="field">
          <label htmlFor="fn">Prénom</label>
          <input id="fn" required maxLength={40} value={f} onChange={(e) => setF(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ln">Nom</label>
          <input id="ln" required maxLength={40} value={l} onChange={(e) => setL(e.target.value)} />
        </div>
      </div>
      <button className="btn btn--dark btn--block">Enregistrer</button>
    </form>
  );
}

export default function Profile() {
  const { id } = useParams();
  const nav = useNavigate();
  const { memberById, participations, raceById, user, priv, groups } = useApp();
  const [editing, setEditing] = useState(false);
  const m = id ? memberById.get(id) : undefined;
  const today = todayISO();

  const data = useMemo(() => {
    const mine = participations
      .filter((p) => p.uid === id)
      .map((p) => ({ p, r: raceById.get(p.raceId) }))
      .filter((x): x is { p: Participation; r: Race } => !!x.r);
    const upcoming = mine.filter((x) => x.r.date >= today).sort((a, b) => a.r.date.localeCompare(b.r.date));
    const past = mine.filter((x) => x.r.date < today && x.p.status === 'registered').sort((a, b) => b.r.date.localeCompare(a.r.date));
    const prs = new Map<string, number>();
    for (const x of past) {
      if (!x.p.timeSeconds || x.r.kind !== 'road') continue;
      const c = distanceCategory(x.r);
      if (!prs.has(c) || x.p.timeSeconds < prs.get(c)!) prs.set(c, x.p.timeSeconds);
    }
    const year = String(new Date().getFullYear());
    return {
      upcoming,
      past,
      prs,
      reg: upcoming.filter((x) => x.p.status === 'registered').length,
      maybe: upcoming.filter((x) => x.p.status === 'interested').length,
      ranThisYear: past.filter((x) => x.r.date.startsWith(year) && x.p.chronoPrompt !== 'dnr').length
    };
  }, [participations, raceById, id, today]);

  if (!m) return <Spinner label="Membre introuvable…" />;
  const isMe = m.id === user?.uid;
  const isFav = priv.favorites.includes(m.id);

  return (
    <div className="profile">
      <section className="hero">
        <div className="hero__bar">
          <button className="iconbtn iconbtn--light" onClick={() => nav(-1)} aria-label="Retour">
            <Icon name="back" />
          </button>
          <span className="spacer" />
          {!isMe ? (
            <button className={`favbtn${isFav ? ' is-on' : ''}`} aria-pressed={isFav} onClick={() => user && toggleFavorite(user.uid, m.id, isFav)}>
              <span aria-hidden="true">★</span> {isFav ? 'Favori' : 'Mettre en favori'}
            </button>
          ) : (
            <button className="iconbtn iconbtn--light" onClick={() => signOut(auth)} aria-label="Se déconnecter">
              <Icon name="logout" />
            </button>
          )}
        </div>
        <div className="hero__main">
          <Avatar member={m} size={64} fav={isFav} />
          <div>
            <h1 className="display display--hero">{fullName(m)}</h1>
            <div className="hero__meta">{groups.filter((g) => m.groupIds.includes(g.id)).map((g) => g.name).join(' · ')}</div>
            {isMe && (
              <button className="linkbtn linkbtn--light" onClick={() => setEditing((e) => !e)}>
                Modifier mon nom
              </button>
            )}
          </div>
        </div>
        <div className="kpis">
          <div><strong>{data.reg}</strong><span>inscrit{data.reg > 1 ? 's' : ''}</span></div>
          <div><strong>{data.maybe}</strong><span>y pense</span></div>
          <div><strong>{data.ranThisYear}</strong><span>courues en {new Date().getFullYear()}</span></div>
        </div>
      </section>

      <div className="detail__body">
        {editing && <NameEditor uid={m.id} first={m.firstName} last={m.lastName} onClose={() => setEditing(false)} />}

        <section>
          <h2 className="sectiontitle">À venir</h2>
          {data.upcoming.length === 0 && <p className="muted small">Rien de prévu pour l'instant.</p>}
          <div className="stackgap">
            {data.upcoming.map(({ p, r }) => {
              const d = parseISODate(r.date);
              return (
                <Link key={p.id} to={`/course/${r.id}`} className="card minirace">
                  <span className="minirace__date">
                    <strong>{d.getDate()}</strong>
                    <span>{MONTHS_SHORT[d.getMonth()].toUpperCase()}</span>
                  </span>
                  <span className="minirace__text">
                    <strong>{r.name}</strong>
                    <span className="muted small">
                      <DistanceBadge race={r} size="sm" /> {placeLabel(r)}
                    </span>
                  </span>
                  <StatusPill status={p.status} />
                </Link>
              );
            })}
          </div>
        </section>

        <section className="card pad">
          <h2 className="cardtitle">Records perso (déclarés)</h2>
          <div className="prs">
            {PR_CATS.map((c) => (
              <div key={c.id}>
                <span>{c.label}</span>
                <strong className="mono">{data.prs.has(c.id) ? formatDuration(data.prs.get(c.id)!) : '—'}</strong>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="sectiontitle">Courues</h2>
          {data.past.length === 0 && <p className="muted small">Pas encore de course passée.</p>}
          <ul className="card history">
            {data.past.map(({ p, r }) => {
              const d = parseISODate(r.date);
              return (
                <li key={p.id}>
                  <span className="muted small">
                    {d.getDate()} {MONTHS_SHORT[d.getMonth()]}
                  </span>
                  <Link to={`/course/${r.id}`}>
                    {r.name} <span className="muted small">· {placeLabel(r)}</span>
                  </Link>
                  <span className="mono">{p.timeSeconds ? formatDuration(p.timeSeconds) : p.chronoPrompt === 'dnr' ? 'non couru' : <span className="muted">—</span>}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <p className="muted small center">Seuls le prénom et le nom sont visibles par le club. Jamais d'e-mail ni de téléphone.</p>
      </div>
    </div>
  );
}
