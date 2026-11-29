import { useApp, initials } from '../data/store';
import { badgeLabel } from '../lib/distances';
import type { Member, Participation, Race } from '../lib/types';
import { Icon } from './Icon';

export function DistanceBadge({ race, size = 'md' }: { race: Pick<Race, 'kind' | 'distanceKm'>; size?: 'sm' | 'md' | 'lg' }) {
  return <span className={`dist dist--${race.kind} dist--${size}`}>{badgeLabel(race)}</span>;
}

export function StatusPill({ status }: { status: Participation['status'] | null | undefined }) {
  if (status === 'registered')
    return (
      <span className="pill pill--in">
        <Icon name="check" size={13} /> INSCRIT
      </span>
    );
  if (status === 'interested') return <span className="pill pill--maybe">J'Y PENSE</span>;
  return null;
}

export function FullStamp({ big = false }: { big?: boolean }) {
  return <span className={`stamp${big ? ' stamp--big' : ''}`}>COMPLET</span>;
}

const AVATAR_COLORS = ['#F4C9B8', '#C9D6E8', '#D3E4CF', '#E7DCC0', '#DCD2EE', '#F2D7A6'];
function colorFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function Avatar({ member, size = 32, fav = false, dashed = false }: { member: Member; size?: number; fav?: boolean; dashed?: boolean }) {
  return (
    <span
      className={`avatar${fav ? ' avatar--fav' : ''}${dashed ? ' avatar--dashed' : ''}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36), background: dashed ? undefined : colorFor(member.id) }}
      title={`${member.firstName} ${member.lastName}`}
    >
      {initials(member)}
    </span>
  );
}

/** Pile d'avatars des inscrits (favoris en premier, anneau orange). */
export function AvatarStack({ uids, max = 5 }: { uids: string[]; max?: number }) {
  const { memberById, priv } = useApp();
  const fav = new Set(priv.favorites);
  const members = uids
    .map((u) => memberById.get(u))
    .filter((m): m is Member => !!m)
    .sort((a, b) => Number(fav.has(b.id)) - Number(fav.has(a.id)));
  const shown = members.slice(0, max);
  return (
    <span className="stack">
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={28} fav={fav.has(m.id)} />
      ))}
      {members.length > max && <span className="stack__more">+{members.length - max}</span>}
    </span>
  );
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="spinner" role="status">
      <span className="spinner__dot" />
      {label}
    </div>
  );
}
