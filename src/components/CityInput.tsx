import { useEffect, useId, useState } from 'react';
import { searchCities, type CityResult } from '../lib/geo';

/** Champ ville avec suggestions (API Adresse). Sans réseau, la saisie libre reste possible. */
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
  const [open, setOpen] = useState(false);
  const id = useId();

  useEffect(() => {
    if (!open || value.trim().length < 2) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchCities(value, ctrl.signal)
        .then(setResults)
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [value, open]);

  return (
    <div className="field combo">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={`${id}-list`}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && results.length > 0 && (
        <ul className="combo__list" id={`${id}-list`} role="listbox">
          {results.map((r) => (
            <li key={`${r.city}-${r.countryCode}-${r.postcode}-${r.context}`} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(r);
                  setOpen(false);
                }}
              >
                <strong>{r.city}</strong>{' '}
                <span className="muted">
                  {r.countryCode === 'FR' ? [r.postcode, r.context].filter(Boolean).join(' · ') : [r.context, r.country].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
