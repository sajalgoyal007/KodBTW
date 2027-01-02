import { recommend, type Question } from './recommend';
import type { DashboardStatsResponse } from '../types/dashboard';
import { useState, useMemo, useEffect } from 'react';
import { BookOpenCheck, Plus, Trash2, Pencil, Target, Search, Bookmark, Check, Download } from 'lucide-react';
import { GitHubPractice } from './GitHubPractice';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AppNavbar } from '../components/layout/AppNavbar';

type Problem = {
  id: string;
  title: string;
  url: string;
  level: string;
  tags: string;
  notes: string;
  solved: string;
  review: string;
  starred: boolean;
};

function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

const blank: Problem = {
  id: '',
  title: '',
  url: '',
  level: 'Medium',
  tags: '',
  notes: '',
  solved: '',
  review: '',
  starred: false,
};
const safeLink = (value: string) => {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
};

function useJournal() {
  const { user } = useAuth();
  const key = 'kodbtw.practice.v1.' + user?.id;
  const [failed, setFailed] = useState(false);
  const [journal, setJournal] = useState<{ rows: Problem[]; goal: number }>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      if (Array.isArray(value?.rows) && Number.isInteger(value.goal) && value.goal > 0) return value;
    } catch {
      /* Storage may be disabled. */
    }
    return { rows: [], goal: 5 };
  });
  function save(rows: Problem[], goal = journal.goal) {
    try {
      localStorage.setItem(key, JSON.stringify({ rows, goal }));
      setJournal({ rows, goal });
      setFailed(false);
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }
  return { ...journal, failed, save };
}

function summary(rows: Problem[]) {
  const now = new Date();
  const today = dayKey(now);
  now.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const start = dayKey(now);
  return {
    done: rows.filter((row) => row.solved && row.solved >= start && row.solved <= today).length,
    due: rows.filter((row) => row.review && row.review <= today).length,
  };
}

export function GoalCard() {
  const { rows, goal } = useJournal();
  const { done, due } = summary(rows);
  return (
    <Link to="/dashboard?view=practice" className="kb-panel kb-goal">
      <span className="kb-kicker">
        <Target size={16} /> Weekly practice
      </span>
      <strong>
        {done} <small>/ {goal} problems</small>
      </strong>
      <progress value={Math.min(done, goal)} max={goal} aria-label="Weekly practice goal" />
      <span>{due ? due + ' due for review' : 'Open practice log'} →</span>
    </Link>
  );
}

export function Practice() {
  const { rows, goal, save, failed } = useJournal();
  const [params, setParams] = useSearchParams();
  const importing = params.get('import') === 'github';
  const [draft, edit] = useState<Problem | null>(null);
  const [query, search] = useState('');
  const [filter, select] = useState('All');
  const [pending, setPending] = useState('');
  const [target, setTarget] = useState(String(goal));
  const [message, setMessage] = useState('');
  const { done, due } = summary(rows);
  const today = dayKey();
  const visible = useMemo(
    () =>
      rows.filter(
        (r) =>
          (filter === 'All' ||
            (filter === 'Solved' && r.solved) ||
            (filter === 'To do' && !r.solved) ||
            (filter === 'Saved' && r.starred) ||
            (filter === 'Review' && r.review && r.review <= today)) &&
          [r.title, r.url, r.tags, r.level, r.notes]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
      ),
    [filter, query, rows, today],
  );
  const replace = (row: Problem) => save(rows.map((r) => (r.id === row.id ? row : r)));
  const start = (row: Problem) => {
    edit(row);
    setMessage('');
    setPending('');
  };
  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ goal, rows }, null, 2)], { type: 'application/json' }),
    );
    link.download = 'kodbtw-practice-' + today + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <div>
      <AppNavbar />
      <main className="kb-main">
        <div className="kb-row">
          <div>
            <h1>Practice log</h1>
            <p>Personal notes and goals are saved in this browser for your account.</p>
          </div>
          <div className="kb-actions">
            <button
              className="btn btn-secondary"
              aria-expanded={importing}
              onClick={() =>
                setParams(importing ? { view: 'practice' } : { view: 'practice', import: 'github' })
              }
            >
              {importing ? 'Close GitHub' : 'Browse GitHub'}
            </button>
            <button className="btn btn-secondary" disabled={!rows.length} onClick={download}>
              <Download size={15} /> Export
            </button>
            <button className="btn btn-primary" onClick={() => start(blank)}>
              <Plus size={16} /> Add problem
            </button>
          </div>
        </div>
        {importing && (
          <GitHubPractice
            added={new Set(rows.map((row) => row.url))}
            onAdd={(file) => {
              if (rows.some((row) => row.url === file.url)) return;
              const entry = {
                ...blank,
                id: crypto.randomUUID(),
                title: file.title || file.path.slice(0, 150),
                url: file.url,
                level: 'Unrated',
                starred: true,
                tags: 'GitHub',
                notes: file.path,
              };
              if (save([entry, ...rows])) {
                setMessage('Saved for review in this browser.');
                select('All');
                search('');
              }
            }}
          />
        )}
        <section className="kb-panel kb-row">
          <div>
            <span className="kb-kicker">
              <Target size={16} /> This week
            </span>
            <h2>
              {done} of {goal} solved
            </h2>
            <p>{due} due for review · Week starts Monday</p>
          </div>
          <form
            className="kb-actions"
            onSubmit={(e) => {
              e.preventDefault();
              if (save(rows, Number(target))) setMessage('Goal updated.');
            }}
          >
            <label>
              Weekly goal
              <input
                type="number"
                style={{ width: 95 }}
                required
                min="1"
                max="500"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
            </label>
            <button className="btn btn-secondary">Save goal</button>
          </form>
        </section>
        {failed && <p role="alert">This browser could not save the changes. Check available storage.</p>}
        {message && <p role="status">{message}</p>}
        {draft && (
          <form
            className="kb-panel kb-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.title.trim() || (draft.url && !safeLink(draft.url))) {
                setMessage('Enter a title and use an HTTP or HTTPS problem link.');
                return;
              }
              const entry = { ...draft, title: draft.title.trim(), id: draft.id || crypto.randomUUID() };
              if (draft.id ? replace(entry) : save([entry, ...rows])) {
                edit(null);
                search('');
                select('All');
                setMessage('Problem saved.');
              }
            }}
          >
            <label>
              Problem name
              <input
                autoFocus
                required
                maxLength={150}
                value={draft.title}
                onChange={(e) => edit({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Problem URL
              <input
                type="url"
                placeholder="https://"
                value={draft.url}
                onChange={(e) => edit({ ...draft, url: e.target.value.trim() })}
              />
            </label>
            <label>
              Difficulty
              <select value={draft.level} onChange={(e) => edit({ ...draft, level: e.target.value })}>
                {['Unrated', 'Easy', 'Medium', 'Hard'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Topics or company
              <input
                maxLength={160}
                placeholder="Arrays, binary search"
                value={draft.tags}
                onChange={(e) => edit({ ...draft, tags: e.target.value })}
              />
            </label>
            <label>
              Solved on
              <input
                type="date"
                max={today}
                value={draft.solved}
                onChange={(e) => edit({ ...draft, solved: e.target.value })}
              />
            </label>
            <label>
              Review on
              <input
                type="date"
                value={draft.review}
                onChange={(e) => edit({ ...draft, review: e.target.value })}
              />
            </label>
            <label className="kb-wide">
              Notes
              <textarea
                rows={3}
                maxLength={5000}
                value={draft.notes}
                onChange={(e) => edit({ ...draft, notes: e.target.value })}
              />
            </label>
            <div className="kb-actions">
              <button className="btn btn-primary">Save problem</button>
              <button type="button" className="btn btn-secondary" onClick={() => edit(null)}>
                Cancel
              </button>
            </div>
          </form>
        )}
        <section className="kb-panel">
          <div className="kb-row">
            <div className="kb-tabs">
              {['All', 'To do', 'Solved', 'Saved', 'Review'].map((v) => (
                <button key={v} aria-pressed={filter === v} onClick={() => select(v)}>
                  {v}
                </button>
              ))}
            </div>
            <div className="kb-search">
              <Search size={16} />
              <input
                aria-label="Search practice log"
                placeholder="Search problems or tags"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
          </div>
          {!visible.length && (
            <div className="kb-empty">
              <BookOpenCheck />
              <h2>{rows.length ? 'No matches' : 'Start with one problem'}</h2>
              <p>
                {rows.length
                  ? 'Change the filter or search term.'
                  : 'Add a link, write down your approach and choose a review date.'}
              </p>
            </div>
          )}
          {visible.map((r) => (
            <article key={r.id} className="kb-item kb-row">
              <div className="kb-aside">
                <button
                  className="icon-button"
                  aria-label={'Solved ' + r.title}
                  aria-pressed={!!r.solved}
                  onClick={() => replace({ ...r, solved: r.solved ? '' : today })}
                >
                  <Check size={17} />
                </button>
                <div>
                  <strong>
                    {safeLink(r.url) ? (
                      <a href={r.url} target="_blank" rel="noreferrer">
                        {r.title} ↗
                      </a>
                    ) : (
                      r.title
                    )}
                  </strong>
                  <p>
                    {[r.level, r.tags, r.solved && 'Solved ' + r.solved, r.review && 'Review ' + r.review]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {r.notes && (
                    <details>
                      <summary>Notes</summary>
                      <p style={{ whiteSpace: 'pre-wrap' }}>{r.notes}</p>
                    </details>
                  )}
                </div>
              </div>
              <div className="kb-actions">
                {pending === r.id ? (
                  <>
                    <button
                      className="btn btn-secondary"
                      onClick={() => {
                        if (save(rows.filter((x) => x.id !== r.id))) {
                          setPending('');
                          if (draft?.id === r.id) edit(null);
                        }
                      }}
                    >
                      Confirm removal
                    </button>
                    <button className="btn btn-secondary" onClick={() => setPending('')}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      aria-label={'Bookmark ' + r.title}
                      className="icon-button"
                      aria-pressed={r.starred}
                      onClick={() => replace({ ...r, starred: !r.starred })}
                    >
                      <Bookmark size={16} />
                    </button>
                    <button
                      aria-label={'Edit ' + r.title}
                      className="icon-button"
                      onClick={() => {
                        start(r);
                        window.scrollTo(0, 0);
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      aria-label={'Remove ' + r.title}
                      className="icon-button"
                      onClick={() => setPending(r.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

export function Recommendations({ stats }: { stats?: DashboardStatsResponse | null }) {
  const { rows, save, failed } = useJournal();
  const [site, setSite] = useState('All');
  const [index, move] = useState(0);
  const [notice, notify] = useState('');
  const rating = stats?.platforms.find((p) => p.platform === 'CODEFORCES')?.rating ?? null;
  const [catalog, setCatalog] = useState<Question[] | null>(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/practice-catalog.json', { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) throw Error();
        const verified = data.filter(
          (p) =>
            typeof p?.title === 'string' &&
            typeof p.tags === 'string' &&
            ((p.site === 'LeetCode' && /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/.test(p.url)) ||
              (p.site === 'Codeforces' &&
                /^https:\/\/codeforces\.com\/problemset\/problem\/\d+\/[A-Z]\d?$/.test(p.url))),
        );
        if (!ctrl.signal.aborted) setCatalog(verified);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setCatalog([]);
      });
    return () => ctrl.abort();
  }, [attempt]);
  const pool = useMemo(
    () => recommend(stats?.overview, rows, site, rating, catalog ?? []),
    [stats, rows, site, rating, catalog],
  );
  const item = pool[index % pool.length];
  return (
    <section className="kb-panel kb-picks">
      <div className="kb-row">
        <h2>
          <Target size={18} />
          Recommended for you
        </h2>
        <div className="kb-tabs">
          {['All', ...new Set(catalog?.map((q) => q.site))].map((k) => (
            <button
              key={k}
              aria-pressed={site === k}
              onClick={() => {
                setSite(k);
                move(0);
                notify('');
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      {!catalog ? (
        <p role="status">Finding practice problems…</p>
      ) : !catalog.length ? (
        <button
          className="btn btn-secondary"
          onClick={() => {
            setCatalog(null);
            retry((v) => v + 1);
          }}
        >
          Retry suggestions
        </button>
      ) : item ? (
        <>
          <div className="kb-row">
            <div>
              <span className="kb-kicker">
                {item.site} · {item.rating ?? item.level} · {item.tags}
              </span>
              <h3 aria-live="polite">{item.title}</h3>
              <p>{item.reason}</p>
            </div>
            <div className="kb-actions">
              <a className="btn btn-primary" rel="noreferrer" target="_blank" href={item.url}>
                Solve ↗
              </a>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  if (
                    save([
                      {
                        ...blank,
                        title: item.title,
                        tags: item.tags,
                        url: item.url,
                        level: item.level,
                        id: crypto.randomUUID(),
                        starred: true,
                      },
                      ...rows,
                    ])
                  )
                    notify(item.title + ' saved.');
                }}
              >
                Save to practice
              </button>
              <button
                className="btn btn-secondary"
                disabled={pool.length < 2}
                onClick={() => {
                  move(index + 1);
                  notify('');
                }}
              >
                Next
              </button>
            </div>
          </div>
          <small>Excludes your practice log. You may have solved it elsewhere.</small>
        </>
      ) : (
        <p>No more suggestions in this selection.</p>
      )}
      <div role="status">
        {failed ? 'Could not save to this browser.' : notice}{' '}
        {notice && (
          <Link className="kb-link" to="/dashboard?view=practice">
            Open log →
          </Link>
        )}
      </div>
    </section>
  );
}
