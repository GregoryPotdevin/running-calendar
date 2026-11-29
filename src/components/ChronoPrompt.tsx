import { useEffect, useMemo, useRef, useState } from 'react';
import { saveTime, setChronoPrompt } from '../data/api';
import { useApp } from '../data/store';
import { formatDuration, formatPace, formatShort, isRaceOver } from '../lib/dates';
import type { Race } from '../lib/types';
import { placeLabel } from '../lib/geo';
import { DistanceBadge } from './bits';

export function TimeInputs({ value, onChange }: { value: { h: string; m: string; s: string }; onChange: (v: { h: string; m: string; s: string }) => void }) {
  const set = (k: 'h' | 'm' | 's') => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value.replace(/\D/g, '').slice(0, 2) });
  return (
    <div className="timeinputs">
      <label>
        H<input inputMode="numeric" value={value.h} onChange={set('h')} aria-label="Heures" placeholder="0" />
      </label>
      <span className="timeinputs__sep">:</span>
      <label>
        MIN<input inputMode="numeric" value={value.m} onChange={set('m')} aria-label="Minutes" placeholder="00" />
      </label>
      <span className="timeinputs__sep">:</span>
      <label>
        SEC<input inputMode="numeric" value={value.s} onChange={set('s')} aria-label="Secondes" placeholder="00" />
      </label>
    </div>
  );
}

export function toSeconds(v: { h: string; m: string; s: string }): number | null {
  const h = Number(v.h || 0), m = Number(v.m || 0), s = Number(v.s || 0);
  if (m > 59 || s > 59) return null;
  const t = h * 3600 + m * 60 + s;
  return t > 0 ? t : null;
}

export function fromSeconds(t: number | null | undefined) {
  if (!t) return { h: '', m: '', s: '' };
  return { h: String(Math.floor(t / 3600)), m: String(Math.floor((t % 3600) / 60)).padStart(2, '0'), s: String(t % 60).padStart(2, '0') };
}

/** Saisie du chrono : utilisée dans la popup et sur la fiche course. */
export function ChronoForm({ race, onDone, onSkip }: { race: Race; onDone: (secs: number) => void; onSkip?: (v: 'skipped' | 'dnr') => void }) {
  const { user, participations } = useApp();
  const mine = participations.find((p) => p.raceId === race.id && p.uid === user?.uid);
  const [v, setV] = useState(() => fromSeconds(mine?.timeSeconds));
  const [busy, setBusy] = useState(false);
  const secs = toSeconds(v);
  const pace = secs ? formatPace(secs, race.distanceKm) : null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !secs) return;
    setBusy(true);
    try {
      await saveTime(race, user.uid, secs);
      onDone(secs);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit}>
      <TimeInputs value={v} onChange={setV} />
      <p className="muted small">{pace ? <>Allure : <strong className="mono">{pace}</strong></> : 'Ton temps officiel, ou celui de ta montre.'}</p>
      <button className="btn btn--primary btn--block" disabled={!secs || busy}>
        Enregistrer mon temps
      </button>
      {onSkip && (
        <div className="row2">
          <button type="button" className="btn btn--outline" onClick={() => onSkip('skipped')}>
            Passer
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => onSkip('dnr')}>
            Je n'ai pas couru
          </button>
        </div>
      )}
    </form>
  );
}

/**
 * Popup « Alors, ce chrono ? » : affichée une seule fois par course, à partir de 18h le jour J,
 * pour les courses où l'on était inscrit et sans temps saisi.
 */
export function ChronoPrompt() {
  const { user, participations, raceById } = useApp();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5 * 60 * 1000);
    return () => clearInterval(t);
  }, []);
  const pending = useMemo(() => {
    if (!user) return null;
    return (
      participations
        .filter((p) => p.uid === user.uid && p.status === 'registered' && !p.timeSeconds && !p.chronoPrompt && !dismissed.includes(p.raceId))
        .map((p) => raceById.get(p.raceId))
        .filter((r): r is Race => !!r && isRaceOver(r.date, now))
        // la plus récente d'abord ; on ne relance pas les courses de plus de 30 jours
        .filter((r) => (now.getTime() - new Date(r.date).getTime()) / 86400000 < 30)
        .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
    );
  }, [user, participations, raceById, dismissed, now]);

  const [saved, setSaved] = useState<{ race: Race; secs: number } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const show = !!(pending || saved);
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (show && !d.open) d.showModal();
    if (!show && d.open) d.close();
  }, [show]);

  if (!pending && !saved) return null;
  const race = pending ?? saved!.race;

  const close = () => {
    setDismissed((d) => [...d, race.id]);
    setSaved(null);
  };
  const skip = async (v: 'skipped' | 'dnr') => {
    if (user) await setChronoPrompt(race, user.uid, v);
    close();
  };

  return (
    <dialog ref={dialogRef} className="sheet" aria-labelledby="chrono-title" onCancel={(e) => { e.preventDefault(); }}>
      <div className="sheet__grip" aria-hidden="true" />
      <div className="sheet__race">
        <DistanceBadge race={race} />
        <div>
          <strong>{race.name}</strong>
          <div className="muted small">
            {placeLabel(race)} · {formatShort(race.date)}
          </div>
        </div>
      </div>
      {saved ? (
        <div className="center">
          <div className="eyebrow">ENREGISTRÉ</div>
          <div className="bigtime">{formatDuration(saved.secs)}</div>
          <button className="btn btn--dark btn--block" onClick={close}>
            Fermer
          </button>
        </div>
      ) : (
        <>
          <h2 id="chrono-title" className="display">Alors, ce chrono ?</h2>
          <ChronoForm
            race={race}
            onDone={(secs) => {
              setSaved({ race, secs });
              setDismissed((d) => [...d, race.id]);
            }}
            onSkip={skip}
          />
          <p className="muted small center">On ne te redemandera pas. Tu pourras toujours l'ajouter depuis la fiche de la course.</p>
        </>
      )}
    </dialog>
  );
}
