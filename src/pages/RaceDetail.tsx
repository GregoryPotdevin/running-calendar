import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { Avatar, DistanceBadge, FullStamp, Spinner } from '../components/bits';
import { ChronoForm } from '../components/ChronoPrompt';
import { Icon } from '../components/Icon';
import { ShareButtons } from '../components/ShareButtons';
import { StatusPicker } from '../components/StatusPicker';
import { addRaceToGroup, clearTime, deleteMessage, deleteRace, postMessage, setRaceFull } from '../data/api';
import { useRaceStats } from '../data/hooks';
import { fullName, shortName, useApp } from '../data/store';
import { formatDuration, formatLong, formatPace, formatShort, isRaceOver, relativeLabel } from '../lib/dates';
import { kindLabel, longDistanceLabel } from '../lib/distances';
import type { Message, Participation } from '../lib/types';
import { isAbroad, placeLabel } from '../lib/geo';

function PeopleList({ parts, dashed }: { parts: Participation[]; dashed?: boolean }) {
  const { memberById, priv } = useApp();
  const fav = new Set(priv.favorites);
  const list = parts.map((p) => memberById.get(p.uid)).filter((m) => !!m);
  if (!list.length) return <p className="muted small">Personne pour l'instant.</p>;
  return (
    <ul className="people">
      {list
        .sort((a, b) => Number(fav.has(b!.id)) - Number(fav.has(a!.id)) || a!.firstName.localeCompare(b!.firstName, 'fr'))
        .map((m) => (
          <li key={m!.id}>
            <Avatar member={m!} fav={fav.has(m!.id)} dashed={dashed} />
            <Link to={`/membre/${m!.id}`}>{fullName(m!)}</Link>
            {fav.has(m!.id) && <span className="favstar" aria-label="Favori">★</span>}
          </li>
        ))}
    </ul>
  );
}

function Messages({ raceId }: { raceId: string }) {
  const { me, isAdmin } = useApp();
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [text, setText] = useState('');
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'races', raceId, 'messages'), orderBy('createdAt', 'asc')), (s) =>
        setMsgs(s.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toMillis?.() ?? Date.now() }) as Message))
      ),
    [raceId]
  );
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me || !text.trim()) return;
    await postMessage(raceId, me, text);
    setText('');
  };
  return (
    <section className="card pad">
      <h2 className="cardtitle">Covoit' &amp; messages</h2>
      {msgs.length === 0 && <p className="muted small">Retrait des dossards, voiture, rendez-vous… c'est ici.</p>}
      <ul className="msgs">
        {msgs.map((m) => (
          <li key={m.id}>
            <div>
              <strong>{m.authorName}</strong>{' '}
              <span className="muted small">· {new Date(m.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
              <p>{m.text}</p>
            </div>
            {(isAdmin || m.authorUid === me?.id) && (
              <button
                className="iconbtn"
                aria-label="Supprimer ce message"
                onClick={() => confirm('Supprimer ce message ?') && deleteMessage(raceId, m.id)}
              >
                <Icon name="trash" size={18} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={send} className="msgform">
        <label className="sr-only" htmlFor="msg">
          Écrire au groupe
        </label>
        <input id="msg" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Écrire au groupe…" />
        <button className="btn btn--dark" disabled={!text.trim()}>
          Envoyer
        </button>
      </form>
    </section>
  );
}

function Chronos({ parts, km }: { parts: Participation[]; km: number | null }) {
  const { memberById, user, isAdmin } = useApp();
  const timed = parts.filter((p) => p.timeSeconds).sort((a, b) => a.timeSeconds! - b.timeSeconds!);
  const waiting = parts.filter((p) => !p.timeSeconds && p.chronoPrompt !== 'dnr');
  return (
    <>
      {timed.length === 0 && <p className="muted small">Aucun chrono saisi pour l'instant.</p>}
      <ol className="chronos">
        {timed.map((p, i) => {
          const m = memberById.get(p.uid);
          return (
            <li key={p.id} className={p.uid === user?.uid ? 'is-me' : ''}>
              <span className="chronos__rank">{i + 1}</span>
              <span className="chronos__name">{m ? shortName(m) : '—'}</span>
              <span className="mono muted small">{formatPace(p.timeSeconds!, km)?.replace(' /km', '')}</span>
              <span className="mono chronos__time">{formatDuration(p.timeSeconds!)}</span>
              {isAdmin && (
                <button className="iconbtn" aria-label="Effacer ce chrono" onClick={() => confirm('Effacer ce chrono ?') && clearTime(p.id)}>
                  <Icon name="trash" size={16} />
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {waiting.length > 0 && (
        <p className="muted small">
          En attente : {waiting.map((p) => memberById.get(p.uid)).filter(Boolean).map((m) => shortName(m!)).join(', ')}
        </p>
      )}
    </>
  );
}

export default function RaceDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { raceById, user, isAdmin, groupId, me } = useApp();
  const stats = useRaceStats();
  const [tab, setTab] = useState<'in' | 'maybe'>('in');
  const [editTime, setEditTime] = useState(false);
  const race = id ? raceById.get(id) : undefined;
  if (!race) return <Spinner label="Course introuvable ou en cours de chargement…" />;

  const s = stats(race.id);
  const over = isRaceOver(race.date);
  const canEdit = isAdmin || race.createdBy === user?.uid;
  const inMyGroup = race.groupIds.includes(groupId);

  return (
    <div className="detail">
      <section className="hero">
        <div className="hero__bar">
          <button className="iconbtn iconbtn--light" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))} aria-label="Retour">
            <Icon name="back" />
          </button>
          <span className="spacer" />
          {canEdit && (
            <Link className="iconbtn iconbtn--light" to={`/course/${race.id}/modifier`} aria-label="Modifier la course">
              <Icon name="edit" />
            </Link>
          )}
        </div>
        <div className="hero__main">
          <div className="bib">
            <DistanceBadge race={race} size="lg" />
            <span>{kindLabel(race.kind).toUpperCase()}</span>
          </div>
          <div>
            <div className="eyebrow eyebrow--light">
              {formatShort(race.date).toUpperCase()} · {relativeLabel(race.date).toUpperCase()}
            </div>
            <h1 className="display display--hero">{race.name}</h1>
            <div className="hero__meta">
              {placeLabel(race)}
              {race.startTime ? ` · départ ${race.startTime}` : ''}
            </div>
          </div>
        </div>
        <div className="hero__foot">
          <span>
            Ajoutée par <strong>{race.createdByName}</strong>
          </span>
          <span className="spacer" />
          {race.full && <FullStamp big />}
        </div>
      </section>

      <div className="detail__body">
        {!inMyGroup && me?.groupIds.includes(groupId) && (
          <section className="card pad notice">
            <p>Cette course n'est pas encore au programme de ton groupe.</p>
            <button className="btn btn--dark" onClick={() => addRaceToGroup(race.id, groupId)}>
              Ajouter au programme
            </button>
          </section>
        )}

        {!over ? (
          <section className="card pad">
            <h2 className="cardtitle">Et toi ?</h2>
            <StatusPicker race={race} />
            {race.registrationDeadline && (
              <p className="muted small">
                Clôture des inscriptions : <strong>{formatShort(race.registrationDeadline)}</strong>
              </p>
            )}
            <button className="btn btn--soft btn--block" onClick={() => user && setRaceFull(race.id, !race.full, user.uid)}>
              {race.full ? "Ce n'est plus complet" : "Signaler que c'est complet"}
            </button>
          </section>
        ) : (
          <section className="card pad">
            <h2 className="cardtitle">Chronos du club</h2>
            <Chronos parts={s.registered} km={race.distanceKm} />
            {s.mine?.status === 'registered' &&
              (editTime ? (
                <ChronoForm race={race} onDone={() => setEditTime(false)} />
              ) : (
                <button className="btn btn--primary btn--block" onClick={() => setEditTime(true)}>
                  {s.mine.timeSeconds ? 'Modifier mon temps' : 'Saisir mon temps'}
                </button>
              ))}
            {!s.mine && (
              <p className="muted small">Tu y étais ? <button className="linkbtn" onClick={() => setEditTime(true)}>Ajoute ton temps</button></p>
            )}
            {!s.mine && editTime && <ChronoForm race={race} onDone={() => setEditTime(false)} />}
          </section>
        )}

        <section className="card pad">
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'in'} className={tab === 'in' ? 'is-on' : ''} onClick={() => setTab('in')}>
              Inscrits · {s.registered.length}
            </button>
            <button role="tab" aria-selected={tab === 'maybe'} className={tab === 'maybe' ? 'is-on' : ''} onClick={() => setTab('maybe')}>
              Y pensent · {s.interested.length}
            </button>
          </div>
          {tab === 'in' ? <PeopleList parts={s.registered} /> : <PeopleList parts={s.interested} dashed />}
        </section>

        <section className="card pad">
          <dl className="facts">
            <dt>Date</dt>
            <dd>{formatLong(race.date)}</dd>
            <dt>Lieu</dt>
            <dd>{placeLabel(race)}{!isAbroad(race) && race.postcode ? ` (${race.postcode.slice(0, 2)})` : ''}</dd>
            <dt>Épreuve</dt>
            <dd>{longDistanceLabel(race)}</dd>
            {race.url && (
              <>
                <dt>Site</dt>
                <dd>
                  <a href={race.url} target="_blank" rel="noopener noreferrer">
                    Site officiel &amp; inscription ↗
                  </a>
                </dd>
              </>
            )}
          </dl>
          <ShareButtons race={race} />
        </section>

        <Messages raceId={race.id} />

        {canEdit && (
          <button
            className="btn btn--danger btn--block"
            onClick={async () => {
              if (!confirm(`Supprimer « ${race.name} » ? Les inscriptions et chronos associés seront perdus.`)) return;
              await deleteRace(race.id, isAdmin);
              nav('/');
            }}
          >
            <Icon name="trash" size={18} /> Supprimer la course{isAdmin && race.createdBy !== user?.uid ? ' (admin)' : ''}
          </button>
        )}
      </div>
    </div>
  );
}
