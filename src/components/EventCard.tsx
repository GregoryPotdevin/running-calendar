import { Link } from 'react-router-dom';
import { useRaceStats } from '../data/hooks';
import { formatShort, isRaceOver } from '../lib/dates';
import type { EventGroup } from '../lib/programme';
import type { Race } from '../lib/types';
import { AvatarStack, DistanceBadge, FullStamp, StatusPill } from './bits';
import { Icon } from './Icon';
import { whatsappUrl, shareText } from '../lib/share';
import { placeLabel } from '../lib/geo';

function Counts({ race }: { race: Race }) {
  const s = useRaceStats()(race.id);
  return (
    <span className="counts">
      <strong>{s.registered.length}</strong> inscrit{s.registered.length > 1 ? 's' : ''}
      {s.interested.length > 0 && <span className="muted"> · {s.interested.length} y pense{s.interested.length > 1 ? 'nt' : ''}</span>}
      {s.favNames.length > 0 && <span className="muted"> · ★ {s.favNames.slice(0, 2).join(', ')}{s.favNames.length > 2 ? '…' : ''}</span>}
    </span>
  );
}

function ChronoNudge({ race }: { race: Race }) {
  const s = useRaceStats()(race.id);
  if (!isRaceOver(race.date) || s.mine?.status !== 'registered' || s.mine.timeSeconds) return null;
  const n = s.registered.filter((p) => p.timeSeconds).length;
  return (
    <span className="nudge">
      <Icon name="clock" size={16} /> Course terminée{n ? ` — ${n} chrono${n > 1 ? 's' : ''} saisi${n > 1 ? 's' : ''}` : ''} · <u>Saisir mon temps</u>
    </span>
  );
}

function ShareMini({ race }: { race: Race }) {
  return (
    <a
      className="iconbtn iconbtn--wa"
      href={whatsappUrl(shareText(race))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Partager ${race.name} sur WhatsApp`}
      onClick={(e) => e.stopPropagation()}
    >
      <Icon name="whatsapp" size={18} />
    </a>
  );
}

/** Carte d'une course, ou carte fusionnée si plusieurs distances le même jour au même endroit. */
export function EventCard({ event, showDate = true }: { event: EventGroup; showDate?: boolean }) {
  const stats = useRaceStats();
  if (event.races.length === 1) {
    const r = event.races[0];
    const s = stats(r.id);
    return (
      <article className="card race">
        <Link to={`/course/${r.id}`} className="race__main">
          <DistanceBadge race={r} />
          <span className="race__text">
            <span className="race__name">{r.name}</span>
            <span className="race__meta">
              <Icon name="pin" size={14} /> {placeLabel(r)}
              {showDate && ` · ${formatShort(r.date)}`}
              {r.startTime ? ` · ${r.startTime}` : ''}
            </span>
          </span>
          <span className="race__badges">
            <StatusPill status={s.mine?.status} />
            {r.full && <FullStamp />}
          </span>
        </Link>
        <div className="race__foot">
          <AvatarStack uids={s.registered.map((p) => p.uid)} max={4} />
          <Counts race={r} />
          <ShareMini race={r} />
        </div>
        <ChronoNudge race={r} />
      </article>
    );
  }
  return (
    <article className="card race race--multi">
      <header className="race__multihead">
        <Icon name="pin" size={14} /> {event.city}
        {showDate && ` · ${formatShort(event.date)}`}
        <span className="muted"> · {event.races.length} distances</span>
      </header>
      {event.races.map((r) => {
        const s = stats(r.id);
        return (
          <div key={r.id} className="race__row">
            <Link to={`/course/${r.id}`} className="race__main">
              <DistanceBadge race={r} />
              <span className="race__text">
                <span className="race__name">{r.name}</span>
                <span className="race__meta">
                  <Counts race={r} />
                </span>
              </span>
              <span className="race__badges">
                <StatusPill status={s.mine?.status} />
                {r.full && <FullStamp />}
              </span>
            </Link>
            <ShareMini race={r} />
            <ChronoNudge race={r} />
          </div>
        );
      })}
    </article>
  );
}
