import { useEffect, useId, useRef, useState } from 'react';
import { searchCities, type CityResult } from '../lib/geo';

type SearchState = 'idle' | 'loading' | 'done' | 'error';

/**
 * Champ ville avec suggestions (France + monde). Sans réseau, la saisie libre reste possible.
 * Mobile : la liste a une hauteur bornée et défile dans son cadre ; un toucher dans la liste
 * (y compris pour la faire défiler) ne la referme pas.
 */
export function CityInput({
  label,
  value,
  onChange,
  onPick,
  required
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onPick: (c: CityResult) => void;
  required?: boolean;
}) {
  const [results, setResults] = useState<CityResult[]>([]);
  const [state, setState] = useState<SearchState>('idle');
  const [open, setOpen] = useState(false);
  const inList = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open || value.trim().length < 2) {
      setResults([]);
      setState('idle');
      return;
    }
    const ctrl = new AbortController();
    setState('loading');
    const t = setTimeout(() => {
      searchCities(value, ctrl.signal)
        .then((r) => {
          setResults(r);
          setState('done');
        })
        .catch(() => !ctrl.signal.aborted && setState('error'));
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value, open]);

  const pick = (r: CityResult) => {
    onPick(r);
    setOpen(false);
    inList.current = false;
    inputRef.current?.blur();
  };

  const showList = open && value.trim().length >= 2 && (results.length > 0 || state !== 'idle');

  return (
    <div className="field combo">
      <label htmlFor={id}>{label}</label>
      <input
        ref={inputRef}
        id={id}
        value={value}
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => value.trim().length >= 2 && setOpen(true)}
        onBlur={() => {
          // un toucher dans la liste (sélection ou défilement) ne doit pas la fermer
          if (!inList.current) setOpen(false);
        }}
      />
      {showList && (
        <ul
          className="combo__list"
          id={`${id}-list`}
          role="listbox"
          onPointerDown={() => (inList.current = true)}
          onPointerUp={() => setTimeout(() => (inList.current = false), 400)}
          onPointerCancel={() => setTimeout(() => (inList.current = false), 400)}
        >
          {results.map((r) => (
            <li key={`${r.city}-${r.countryCode}-${r.postcode}-${r.context}-${r.lat}`} role="option" aria-selected={false}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(r)}>
                <strong>{r.city}</strong>{' '}
                <span className="muted">
                  {r.countryCode === 'FR' ? [r.postcode, r.context].filter(Boolean).join(' · ') : [r.context, r.country].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
          {state === 'loading' && results.length === 0 && <li className="combo__status">Recherche…</li>}
          {state === 'done' && results.length === 0 && (
            <li className="combo__status">Aucune ville trouvée. Tu peux garder ta saisie et préciser le pays plus bas.</li>
          )}
          {state === 'error' && <li className="combo__status">Recherche indisponible. Garde ta saisie et précise le pays plus bas.</li>}
        </ul>
      )}
    </div>
  );
}
