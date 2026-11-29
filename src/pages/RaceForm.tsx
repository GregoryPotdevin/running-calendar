import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CityInput } from '../components/CityInput';
import { DistanceBadge } from '../components/bits';
import { Icon } from '../components/Icon';
import { createRace, setParticipation, updateRace, type RaceInput } from '../data/api';
import { useApp } from '../data/store';
import { formatShort, todayISO } from '../lib/dates';
import { ROAD_PRESETS } from '../lib/distances';
import { normalizeCity } from '../lib/programme';
import type { HyroxFormat, ParticipationStatus, Race, RaceKind } from '../lib/types';
import { placeLabel } from '../lib/geo';

function similarity(a: string, b: string) {
  const ta = new Set(normalizeCity(a).split(' ').filter((w) => w.length > 2));
  const tb = new Set(normalizeCity(b).split(' ').filter((w) => w.length > 2));
  if (!ta.size || !tb.size) return 0;
  let n = 0;
  ta.forEach((w) => tb.has(w) && n++);
  return n / Math.min(ta.size, tb.size);
}

export default function RaceForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { me, raceById, allRaces, groupId, groups, user } = useApp();
  const editing = id ? raceById.get(id) : undefined;

  const [name, setName] = useState(editing?.name ?? '');
  const [kind, setKind] = useState<RaceKind>(editing?.kind ?? 'road');
  const presetMatch = editing?.kind === 'road' ? ROAD_PRESETS.find((p) => Math.abs(p.km - (editing.distanceKm ?? 0)) < 0.01) : undefined;
  const [preset, setPreset] = useState<string>(editing ? (presetMatch?.label ?? 'Autre') : '10K');
  const [km, setKm] = useState(editing?.distanceKm && !presetMatch ? String(editing.distanceKm).replace('.', ',') : '');
  const [elevation, setElevation] = useState(editing?.elevation ? String(editing.elevation) : '');
  const [hyrox, setHyrox] = useState<HyroxFormat>(editing?.hyroxFormat ?? 'solo');
  const [date, setDate] = useState(editing?.date ?? params.get('date') ?? '');
  const [startTime, setStartTime] = useState(editing?.startTime ?? '');
  const [city, setCity] = useState(editing?.city ?? '');
  const [country, setCountry] = useState(editing?.country ?? 'France');
  const [countryCode, setCountryCode] = useState<string | null>(editing?.countryCode ?? (editing ? null : 'FR'));
  const [geo, setGeo] = useState<{ lat: number; lng: number; postcode: string } | null>(
    editing?.lat && editing.lng ? { lat: editing.lat, lng: editing.lng, postcode: editing.postcode ?? '' } : null
  );
  const [url, setUrl] = useState(editing?.url ?? '');
  const [deadline, setDeadline] = useState(editing?.registrationDeadline ?? '');
  const [full, setFull] = useState(editing?.full ?? false);
  const [myStatus, setMyStatus] = useState<ParticipationStatus | null>(editing ? null : 'registered');
  const [selGroups, setSelGroups] = useState<string[]>(editing?.groupIds ?? [groupId]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const distanceKm = kind === 'hyrox' ? null : kind === 'road' && preset !== 'Autre' ? ROAD_PRESETS.find((p) => p.label === preset)!.km : Number(km.replace(',', '.')) || null;

  // Doublons possibles : même date ou nom proche
  const dupes = useMemo(() => {
    if (editing || (name.trim().length < 4 && !date)) return [] as Race[];
    return allRaces
      .filter((r) => r.date >= todayISO())
      .filter((r) => (date && r.date === date && (!city || normalizeCity(r.city) === normalizeCity(city))) || (name.length >= 4 && similarity(r.name, name) >= 0.6))
      .slice(0, 3);
  }, [allRaces, name, date, city, editing]);

  const myGroups = groups.filter((g) => me?.groupIds.includes(g.id));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!me || !user) return;
    if (kind !== 'hyrox' && !distanceKm) return setErr('Indique la distance.');
    if (!selGroups.length) return setErr('Choisis au moins un groupe.');
    const input: RaceInput = {
      name: name.trim(),
      date,
      startTime: startTime || null,
      kind,
      distanceKm,
      elevation: kind === 'trail' && elevation ? Number(elevation) : null,
      hyroxFormat: kind === 'hyrox' ? hyrox : null,
      city: city.trim(),
      country: country.trim() || 'France',
      countryCode: countryCode ?? (/^france$/i.test(country.trim()) || !country.trim() ? 'FR' : null),
      postcode: geo?.postcode ?? null,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      url: url.trim() || null,
      registrationDeadline: deadline || null,
      full,
      groupIds: selGroups
    };
    setBusy(true);
    try {
      if (editing) {
        await updateRace(editing.id, input);
        nav(`/course/${editing.id}`, { replace: true });
      } else {
        const newId = await createRace(input, me);
        if (myStatus) await setParticipation({ ...input, id: newId, createdBy: me.id, createdByName: '' }, user.uid, myStatus);
        nav(`/course/${newId}`, { replace: true });
      }
    } catch (e2) {
      const code = (e2 as { code?: string }).code;
      setErr(
        code === 'permission-denied'
          ? "Enregistrement refusé : ton profil n'est pas rattaché à ce groupe (ou il est mal configuré). Préviens un admin du club."
          : e2 instanceof Error
            ? e2.message
            : String(e2)
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-page">
      <div className="subhead">
        <button type="button" className="iconbtn iconbtn--light" onClick={() => nav(-1)} aria-label="Fermer">
          <Icon name="close" />
        </button>
        <h1 className="display">{editing ? 'Modifier la course' : 'Nouvelle course'}</h1>
      </div>
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="name">Nom de la course</label>
          <input id="name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Corrida de Noël" />
        </div>

        {dupes.length > 0 && (
          <div className="warn">
            <strong>Elle existe peut-être déjà :</strong>
            {dupes.map((r) => (
              <Link key={r.id} to={`/course/${r.id}`}>
                <DistanceBadge race={r} size="sm" /> {r.name} — {placeLabel(r)}, {formatShort(r.date)} →
              </Link>
            ))}
            <span className="small muted">Même lieu et même date mais autre distance ? Ajoute-la : elles seront regroupées sur une seule carte.</span>
          </div>
        )}

        <fieldset className="field">
          <legend>Type</legend>
          <div className="seg3">
            {(['road', 'trail', 'hyrox'] as RaceKind[]).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} className={`opt opt--${k}${kind === k ? ' is-on' : ''}`} onClick={() => setKind(k)}>
                {k === 'road' ? 'Route' : k === 'trail' ? 'Trail' : 'Hyrox'}
              </button>
            ))}
          </div>
        </fieldset>

        {kind === 'road' && (
          <fieldset className="field">
            <legend>Distance</legend>
            <div className="seg3 seg3--wrap">
              {[...ROAD_PRESETS.map((p) => p.label), 'Autre'].map((l) => (
                <button key={l} type="button" aria-pressed={preset === l} className={`opt opt--dist${preset === l ? ' is-on' : ''}`} onClick={() => setPreset(l)}>
                  {l}
                </button>
              ))}
            </div>
            {preset === 'Autre' && (
              <label className="inline">
                Distance <input inputMode="decimal" required value={km} onChange={(e) => setKm(e.target.value)} className="w-num" /> km
              </label>
            )}
          </fieldset>
        )}

        {kind === 'trail' && (
          <div className="row2">
            <div className="field">
              <label htmlFor="km">Distance (km)</label>
              <input id="km" inputMode="decimal" required value={km} onChange={(e) => setKm(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="dplus">
                D+ (m) <span className="muted small">facultatif</span>
              </label>
              <input id="dplus" inputMode="numeric" value={elevation} onChange={(e) => setElevation(e.target.value.replace(/\D/g, ''))} />
            </div>
          </div>
        )}

        {kind === 'hyrox' && (
          <fieldset className="field">
            <legend>Format</legend>
            <div className="seg3">
              {(['solo', 'doubles', 'relay'] as HyroxFormat[]).map((f) => (
                <button key={f} type="button" aria-pressed={hyrox === f} className={`opt${hyrox === f ? ' is-on' : ''}`} onClick={() => setHyrox(f)}>
                  {f === 'solo' ? 'Solo' : f === 'doubles' ? 'Doubles' : 'Relais'}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="row2">
          <div className="field">
            <label htmlFor="date">Date</label>
            <input id="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="time">
              Départ <span className="muted small">facultatif</span>
            </label>
            <input id="time" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
        </div>

        <CityInput
          label="Ville"
          required
          value={city}
          onChange={(v) => {
            setCity(v);
            setGeo(null);
          }}
          onPick={(c) => {
            setCity(c.city);
            setCountry(c.country);
            setCountryCode(c.countryCode);
            setGeo({ lat: c.lat, lng: c.lng, postcode: c.postcode });
          }}
        />
        <p className="hint">
          {geo
            ? `✓ Placée sur la carte${countryCode === 'FR' ? (geo.postcode ? ` (${geo.postcode})` : '') : ` · ${country}`}`
            : 'Choisis la ville dans la liste pour la placer sur la carte (France et étranger).'}
        </p>
        <div className="field">
          <label htmlFor="country">Pays</label>
          <input
            id="country"
            value={country}
            maxLength={60}
            onChange={(e) => {
              setCountry(e.target.value);
              setCountryCode(null);
            }}
          />
        </div>

        <details className="card more">
          <summary>Plus d'infos (facultatif)</summary>
          <div className="field">
            <label htmlFor="url">Lien d'inscription</label>
            <input id="url" type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="deadline">Clôture des inscriptions</label>
            <input id="deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} /> Déjà complet
          </label>
        </details>

        {!editing && (
          <fieldset className="field">
            <legend>Et toi ?</legend>
            <div className="seg3">
              <button type="button" className={`opt opt--in${myStatus === 'registered' ? ' is-on' : ''}`} aria-pressed={myStatus === 'registered'} onClick={() => setMyStatus('registered')}>
                ✓ Inscrit
              </button>
              <button type="button" className={`opt opt--maybe${myStatus === 'interested' ? ' is-on' : ''}`} aria-pressed={myStatus === 'interested'} onClick={() => setMyStatus('interested')}>
                J'y pense
              </button>
              <button type="button" className={`opt${myStatus === null ? ' is-on' : ''}`} aria-pressed={myStatus === null} onClick={() => setMyStatus(null)}>
                Juste l'ajouter
              </button>
            </div>
          </fieldset>
        )}

        {myGroups.length > 1 && (
          <fieldset className="field">
            <legend>Visible par</legend>
            {myGroups.map((g) => (
              <label key={g.id} className="check">
                <input
                  type="checkbox"
                  checked={selGroups.includes(g.id)}
                  onChange={(e) => setSelGroups((s) => (e.target.checked ? [...s, g.id] : s.filter((x) => x !== g.id)))}
                />
                {g.name}
              </label>
            ))}
          </fieldset>
        )}

        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn btn--dark btn--block btn--lg" disabled={busy}>
          {editing ? 'Enregistrer' : 'Ajouter au programme'}
        </button>
      </form>
    </div>
  );
}
