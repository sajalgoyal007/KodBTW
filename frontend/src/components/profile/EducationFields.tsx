import { useId, useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import type { ProfileResponse } from '../../types/profile';
import './education.css';

type Directory = { universities: Record<string, string>; colleges: [string, string, string, string][] };
type Places = Record<string, Record<string, string[]>>;
type Option = { name: string; detail?: string; university?: string };
type Status = 'idle' | 'loading' | 'failed' | 'ready';
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
function useDirectory<T>(path: string, start: boolean) {
  const [data, set] = useState<T>();
  const [status, change] = useState<Status>('idle');
  useEffect(() => {
    if (!start) return;
    let active = true;
    change('loading');
    fetch(path)
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (active) {
          set(v);
          change('ready');
        }
      })
      .catch(() => {
        if (active) change('failed');
      });
    return () => {
      active = false;
    };
  }, [path, start]);
  return { data, status };
}
function suggestions(names: string[], q: string) {
  const v = norm(q);
  return names
    .filter((n) => n.length <= 255 && norm(n).includes(v))
    .sort((a, b) => Number(norm(b).startsWith(v)) - Number(norm(a).startsWith(v)))
    .slice(0, 8)
    .map((name) => ({ name }));
}
function SearchField({
  label,
  name,
  value,
  options,
  change,
  limit = 255,
  status,
  onStart,
  hint,
  onPick,
}: {
  label: string;
  name: string;
  value: string;
  options: Option[];
  change: (v: string) => void;
  limit?: number;
  status: Status;
  onStart?: () => void;
  hint?: string;
  onPick?: (o: Option) => void;
}) {
  const id = useId();
  const [open, toggle] = useState(false);
  const [index, highlight] = useState(-1);

  const pick = (o: Option) => {
    change(o.name);
    onPick?.(o);
    toggle(false);
    highlight(-1);
  };
  const show = open && !(options.length === 1 && options[0].name === value);
  useEffect(() => {
    if (show)
      requestAnimationFrame(() => document.getElementById(id + 'list')?.scrollIntoView({ block: 'nearest' }));
  }, [show, id, options.length]);
  useEffect(() => {
    if (show && index >= 0) document.getElementById(id + index)?.scrollIntoView({ block: 'nearest' });
  }, [show, index, id]);
  return (
    <div className="ed-search">
      <label htmlFor={id}>{label}</label>
      <div className="ed-box">
        <input
          id={id}
          name={name}
          value={value}
          autoComplete="off"
          maxLength={limit}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={show ? id + 'list' : undefined}
          aria-activedescendant={show && options[index] ? id + index : undefined}
          onFocus={() => {
            onStart?.();
            toggle(true);
          }}
          onClick={() => toggle(true)}
          onBlur={() => {
            toggle(false);
            highlight(-1);
          }}
          onChange={(e) => {
            change(e.target.value);
            highlight(-1);
            toggle(true);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Escape' && open) {
              e.preventDefault();
              e.stopPropagation();
              toggle(false);
              highlight(-1);
            }
            if (['ArrowDown', 'ArrowUp'].includes(e.key) && options.length) {
              e.preventDefault();
              toggle(true);
              highlight(
                e.key === 'ArrowDown'
                  ? (index + 1) % options.length
                  : index <= 0
                    ? options.length - 1
                    : index - 1,
              );
            }
            if (e.key === 'Enter' && show) {
              e.preventDefault();
              if (options[index]) pick(options[index]);
              else toggle(false);
            }
          }}
        />
        <ChevronDown size={16} />
      </div>
      {show && (
        <div className="ed-menu" id={id + 'list'} role="listbox" aria-label={label}>
          {options.map((o, i) => (
            <div
              role="option"
              aria-selected={index === i}
              key={i}
              id={id + i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
            >
              {o.name}
              {o.detail && <small>{o.detail}</small>}
            </div>
          ))}
          {!options.length && (
            <small role="status">
              {status === 'loading'
                ? 'Looking up suggestions…'
                : status === 'failed'
                  ? 'Directory unavailable. You can still type your answer.'
                  : hint || 'No match. You can use your own entry.'}
            </small>
          )}
        </div>
      )}
    </div>
  );
}
export function educationValues(f: FormData) {
  const value = (name: string) => String(f.get(name) ?? '').trim();
  return {
    college: value('college'),
    university: value('university'),
    country: value('country'),
    state: value('state'),
    location: value('location'),
    graduationYear: value('graduationYear') ? Number(value('graduationYear')) : null,
  };
}
export function EducationFields({ initial }: { initial?: ProfileResponse | null }) {
  const [country, setCountry] = useState(initial?.country ?? '');
  const [region, setRegion] = useState(initial?.state ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [college, setCollege] = useState(initial?.college ?? '');
  const [uni, setUni] = useState(initial?.university ?? '');
  const [affiliation, setAffiliation] = useState('');
  const [start, load] = useState(false);
  const { data: places, status } = useDirectory<Places>('/places.json', true);
  const india = !country.trim() || norm(country) === 'india';
  const org = useDirectory<Directory>('/institutions.json', start && india);
  const nation = Object.keys(places ?? {}).find((c) => norm(c) === norm(country));
  const regions = nation ? places?.[nation] : undefined;
  const state = Object.keys(regions ?? {}).find((s) => norm(s) === norm(region));
  const matches = useMemo(() => {
    const q = norm(college);
    if (!india || !org.data || q.length < 2) return [];
    const best: Option[] = [],
      others: Option[] = [];
    const terms = q.split(/\s+/);
    for (const [name, s, d, id] of org.data.colleges) {
      if (!name || name.length > 255) continue;
      const key = name.toLowerCase();
      if (!terms.every((t) => key.includes(t) || d.toLowerCase().includes(t))) continue;
      const opt = { name, detail: [d, s].filter(Boolean).join(', '), university: org.data.universities[id] };
      if (key.startsWith(q) && (!region || norm(s) === norm(region))) best.push(opt);
      else if (others.length < 8) others.push(opt);
      if (best.length === 8) break;
    }
    return [...best, ...others].slice(0, 8);
  }, [college, region, india, org.data]);
  return (
    <>
      <div className="ed-grid">
        <SearchField
          name="country"
          label="Country"
          limit={100}
          status={status}
          value={country}
          change={setCountry}
          options={suggestions(Object.keys(places ?? {}), country)}
        />
        <SearchField
          name="state"
          label="State / Province"
          limit={100}
          status={status}
          value={region}
          change={setRegion}
          options={suggestions(Object.keys(regions ?? {}), region)}
          hint={!nation ? 'Select a country for suggestions, or type a region.' : undefined}
        />
        <SearchField
          name="location"
          label="City / Location"
          status={status}
          value={location}
          change={setLocation}
          options={suggestions(state ? (regions?.[state] ?? []) : [], location)}
          hint={!state ? 'Select a state for suggestions, or type a city.' : undefined}
        />
        <label>
          Graduation year
          <select name="graduationYear" defaultValue={initial?.graduationYear ?? ''}>
            <option value="">Select year</option>
            {Array.from({ length: 41 }, (_, i) => (
              <option key={i}>{2040 - i}</option>
            ))}
          </select>
        </label>
      </div>
      <SearchField
        name="college"
        label="College"
        status={org.status}
        value={college}
        change={(v) => {
          if (uni === affiliation) setUni('');
          setCollege(v);
          setAffiliation('');
        }}
        options={matches}
        onStart={() => load(true)}
        onPick={(o) => {
          if (o.university && o.university.length <= 255) {
            setAffiliation(o.university);
            if (!uni || uni === affiliation) setUni(o.university);
          }
        }}
        hint={
          !india
            ? 'Type your college. Suggestions cover India.'
            : college.trim().length < 2
              ? 'Type at least two letters to search Indian colleges.'
              : undefined
        }
      />
      <SearchField
        name="university"
        label="University"
        value={uni}
        change={setUni}
        status={org.status}
        options={india ? suggestions(Object.values(org.data?.universities ?? {}), uni) : []}
        onStart={() => load(true)}
        hint={!india ? 'Type your university. Suggestions cover India.' : undefined}
      />
      {affiliation && uni !== affiliation && (
        <button type="button" className="ed-suggest" onClick={() => setUni(affiliation)}>
          Use listed university · {affiliation}
        </button>
      )}
      <small>
        Suggestions from{' '}
        <a href="/directory-credits.txt" target="_blank" rel="noreferrer">
          AISHE &amp; GeoNames
        </a>
        . You can also type your own details.
      </small>
    </>
  );
}
// Use the portion of the screen above software keyboards, including zoom/pan.
export function useVisibleScreen(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vp = window.visualViewport;
    if (!active || !vp) return;
    function fit() {
      if (!ref.current || !vp) return;
      const resized = ref.current.style.height !== vp.height + 'px';
      ref.current.style.height = vp.height + 'px';
      ref.current.style.top = vp.offsetTop + 'px';
      if (resized && ref.current.contains(document.activeElement)) {
        const focused = document.activeElement;
        requestAnimationFrame(() => focused?.scrollIntoView({ block: 'nearest' }));
      }
    }
    fit();
    vp.addEventListener('resize', fit);
    vp.addEventListener('scroll', fit);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      vp.removeEventListener('resize', fit);
      vp.removeEventListener('scroll', fit);
      document.body.style.overflow = old;
    };
  }, [active]);
  return ref;
}
