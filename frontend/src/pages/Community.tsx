import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CalendarDays, Trophy, RotateCw } from 'lucide-react';
import { apiClient } from '../services/api/apiClient';
import { getAccountConnectablePlatforms, getPlatformCapability } from '../config/platformCapabilities';
import { AppNavbar } from '../components/layout/AppNavbar';
import './community.css';

type Result = {
  groupName: string;
  missing: string | null;
  days: Record<string, number>;
  totals: Record<string, number>;
  solved: number;
  participants: number;
  myRank: number | null;
  members: { id: number; username: string | null; name: string | null; solved: number; position: number }[];
};
const scopes = { ME: 'Me', COLLEGE: 'College', STATE: 'State', COUNTRY: 'Country', GLOBAL: 'Global' };
const fmt = (x: number) => x.toLocaleString('en-IN');
const options = getAccountConnectablePlatforms();
const platformLabel = (key: string) => getPlatformCapability(key)?.displayName ?? key;
function monthDate(offset: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
}

export function Community({ ranking = false }: { ranking?: boolean }) {
  const [offset, move] = useState(0);
  const [scope, choose] = useState(ranking ? 'GLOBAL' : 'ME');
  const [platform, pick] = useState('');
  const [page, setPage] = useState(0);
  const [revision, reload] = useState(0);
  const [response, setResponse] = useState<{ key: string; data?: Result }>();
  const date = monthDate(offset);
  const month = date.toISOString().slice(0, 7);
  const days = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const label = date.toLocaleString('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const query = new URLSearchParams({ scope, month, page: String(page) });
  if (platform) query.set('platform', platform);
  const path = '/api/community/activity?' + query;
  const key = path + '#' + revision;
  useEffect(() => {
    const ctrl = new AbortController();
    apiClient<Result>(path, { signal: ctrl.signal })
      .then((data) => {
        if (!ctrl.signal.aborted) setResponse({ key, data });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setResponse({ key });
      });
    return () => ctrl.abort();
  }, [path, key]);
  const r = response?.key === key ? response.data : undefined;
  const total = Object.values(r?.days ?? {}).reduce((a, b) => a + b, 0);
  const highest = Math.max(...Object.values(r?.days ?? {}), 1);
  const today = new Date().toISOString().slice(0, 10);
  function select(platform: string) {
    pick(platform);
    setPage(0);
  }
  const calendar = (
    <section className="kb-panel cm-calendar">
      <div className="kb-row">
        <h2>
          <CalendarDays size={17} />
          {label}
        </h2>
        <div className="kb-actions">
          <button
            className="icon-button"
            disabled={offset <= -60}
            aria-label="Previous month"
            onClick={() => move(offset - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button className="btn btn-secondary" onClick={() => move(0)}>
            Today
          </button>
          <button
            className="icon-button"
            disabled={!offset}
            aria-label="Next month"
            onClick={() => move(offset + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="cm-grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = month + '-' + String(i + 1).padStart(2, '0');
          const v = r?.days[day];
          return (
            <div
              key={day}
              aria-current={day === today ? 'date' : undefined}
              title={day + ' · ' + (v == null ? 'No data' : fmt(v) + ' new solves')}
              style={{
                gridColumnStart: i === 0 ? ((date.getUTCDay() + 6) % 7) + 1 : undefined,
                background: v
                  ? 'color-mix(in srgb,var(--color-primary) ' +
                    (9 + Math.round(25 * Math.sqrt(v / highest))) +
                    '%,var(--color-bg-card))'
                  : undefined,
              }}
            >
              <span>{i + 1}</span>
              <b>
                {v == null
                  ? day > today
                    ? ''
                    : '–'
                  : v > 999
                    ? Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v)
                    : fmt(v)}
              </b>
            </div>
          );
        })}
      </div>
      <p>
        New solves by sync date (UTC). The first sync sets a baseline. A dash means no snapshot. Gaps can
        include work from earlier days.
      </p>
    </section>
  );
  const board = (
    <section className="kb-panel cm-board">
      <div className="kb-row">
        <h2>
          <Trophy size={17} />
          Most questions solved
        </h2>
        <small>All time</small>
      </div>
      {r?.members.map((m) => (
        <div key={m.id} className="cm-person" data-me={m.position === r.myRank}>
          <small>#{fmt(m.position)}</small>
          {m.username ? (
            <Link to={'/u/' + encodeURIComponent(m.username)}>
              {m.name || m.username}
              {m.position === r.myRank ? ' · You' : ''}
            </Link>
          ) : (
            <span>{m.name || 'Developer'}</span>
          )}
          <strong>{fmt(m.solved)}</strong>
        </div>
      ))}
      {r && r.participants > 10 && (
        <div className="kb-actions">
          <button
            className="icon-button"
            aria-label="Previous ranking page"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {page + 1} / {Math.ceil(r.participants / 10)}
          <button
            className="icon-button"
            aria-label="Next ranking page"
            disabled={(page + 1) * 10 >= r.participants}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
      <p>
        Ranks use the latest reported totals. Ties use account order. Handles and profile regions are
        self-reported.
      </p>
    </section>
  );
  return (
    <div>
      <AppNavbar />
      <main className="kb-main cm">
        <div className="kb-row">
          <div>
            <h1>{ranking ? 'Question rankings' : 'Solve calendar'}</h1>
            <p>Explore recorded progress across KodBTW profiles.</p>
          </div>
          <div className="kb-actions">
            <Link className="btn btn-secondary" to={ranking ? '/leaderboard' : '/contest-calendar'}>
              {ranking ? 'Score leaderboard' : 'Contest schedule'}
            </Link>
            <button
              aria-label="Refresh activity"
              className="icon-button"
              onClick={() => reload(revision + 1)}
            >
              <RotateCw size={16} />
            </button>
          </div>
        </div>
        <div className="kb-row cm-controls">
          <div className="kb-tabs">
            {Object.entries(scopes).map(([k, v]) => (
              <button
                key={k}
                aria-pressed={scope === k}
                onClick={() => {
                  choose(k);
                  setPage(0);
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <select
            className="form-input"
            aria-label="Coding platform"
            value={platform}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All platforms</option>
            {options.map((o) => (
              <option key={o.id} value={o.accountPlatform}>
                {o.displayName}
                {o.id === 'ALGOMASTER' ? ' · Link only' : ''}
              </option>
            ))}
          </select>
        </div>
        <div aria-live="polite" className="cm-stack">
          {response?.key !== key ? (
            <p role="status">Loading activity…</p>
          ) : !r ? (
            <div className="kb-tip">
              Activity is unavailable.{' '}
              <button className="btn btn-secondary" onClick={() => reload(revision + 1)}>
                Retry
              </button>
            </div>
          ) : r.missing ? (
            <div className="kb-tip">
              Add your {r.missing} to see this group. <Link to="/profile">Edit profile →</Link>
            </div>
          ) : (
            <>
              <div className="kb-row">
                <h2>
                  {r.groupName} · {platform ? platformLabel(platform) : 'All platforms'}
                </h2>
                <small>
                  {fmt(r.participants)} {r.participants === 1 ? 'developer' : 'developers'} with solve counts
                </small>
              </div>
              {!r.participants ? (
                <div className="kb-panel">
                  <h2>No reported solves yet</h2>
                  <p>
                    {platform === 'ALGOMASTER'
                      ? 'AlgoMaster provides profile links only.'
                      : 'Only connected profiles with a published solve count appear here. Rating-only sources are excluded.'}
                  </p>
                  <Link className="kb-link" to="/coding-profiles">
                    Manage connections →
                  </Link>
                </div>
              ) : (
                <>
                  <section className="kb-panel cm-summary">
                    <div>
                      <span>Total questions · All time</span>
                      <strong>{fmt(r.solved)}</strong>
                    </div>
                    <div>
                      <span>New solves · {label}</span>
                      <strong>+{fmt(total)}</strong>
                    </div>
                    <div>
                      <span>Your solve rank</span>
                      <strong>
                        {scope === 'ME' ? 'Personal' : r.myRank ? '#' + fmt(r.myRank) : 'Unranked'}
                      </strong>
                    </div>
                  </section>
                  <div
                    className={'cm-layout ' + (scope === 'ME' ? 'cm-single' : ranking ? 'cm-reverse' : '')}
                  >
                    {scope === 'ME' ? (
                      calendar
                    ) : ranking ? (
                      <>
                        {board}
                        {calendar}
                      </>
                    ) : (
                      <>
                        {calendar}
                        {board}
                      </>
                    )}
                  </div>
                  <section className="kb-panel">
                    <div className="kb-row">
                      <h2>Questions by platform</h2>
                      {platform && (
                        <button className="btn btn-secondary" onClick={() => select('')}>
                          Show all
                        </button>
                      )}
                    </div>
                    {Object.entries(r.totals)
                      .sort((a, b) => b[1] - a[1])
                      .map(([k, v]) => (
                        <button className="cm-bar" key={k} onClick={() => select(k)}>
                          <span>{platformLabel(k)}</span>
                          <progress max={r.solved || 1} value={v} />
                          <b>{fmt(v)}</b>
                        </button>
                      ))}
                    <p>
                      Totals add reported platform counts. The same problem may appear on more than one site.
                    </p>
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
