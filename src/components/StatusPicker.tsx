import { useState } from 'react';
import { setParticipation } from '../data/api';
import { useRaceStats } from '../data/hooks';
import { useApp } from '../data/store';
import type { ParticipationStatus, Race } from '../lib/types';
import { Icon } from './Icon';

export function StatusPicker({ race }: { race: Race }) {
  const { user } = useApp();
  const mine = useRaceStats()(race.id).mine;
  const [busy, setBusy] = useState(false);
  const current = mine?.status ?? null;
  const pick = async (s: ParticipationStatus | null) => {
    if (!user || busy || s === current) return;
    setBusy(true);
    try {
      await setParticipation(race, user.uid, s);
    } finally {
      setBusy(false);
    }
  };
  const opts: { v: ParticipationStatus | null; label: string; mark: React.ReactNode; cls: string }[] = [
    { v: 'registered', label: 'Inscrit', mark: <Icon name="check" size={18} />, cls: 'in' },
    { v: 'interested', label: "J'y pense", mark: '?', cls: 'maybe' },
    { v: null, label: 'Non', mark: '–', cls: 'no' }
  ];
  return (
    <div className="picker" role="radiogroup" aria-label="Mon statut">
      {opts.map((o) => (
        <button
          key={o.cls}
          type="button"
          role="radio"
          aria-checked={current === o.v}
          className={`picker__opt picker__opt--${o.cls}${current === o.v ? ' is-on' : ''}`}
          onClick={() => pick(o.v)}
          disabled={busy}
        >
          <span className="picker__mark">{o.mark}</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}
