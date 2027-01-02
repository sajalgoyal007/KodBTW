import { Community } from './Community';
import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  Search,
  Trophy,
  GraduationCap,
  X,
} from 'lucide-react';
import { AppNavbar } from '../components/layout/AppNavbar';
import { useLeaderboard } from '../hooks/useLeaderboard';
import { getPlatformCapability } from '../config/platformCapabilities';
import type { LeaderboardEntry, LeaderboardSort } from '../types/leaderboard';

const sorts: Record<LeaderboardSort, string> = { score: 'Score', solved: 'Solved', rating: 'Rating' };
const format = (n?: number | null) => (n == null ? '—' : n.toLocaleString('en-IN'));
const name = (r: LeaderboardEntry) => r.displayName || r.username || 'Developer';
const measures = [
  ['Score', 'weightedScore'],
  ['Solved', 'totalSolved'],
  ['Best rating', 'bestRating'],
  ['Contests', 'totalContests'],
] as const;

export function LeaderboardPage() {
  const [params] = useSearchParams();
  return params.get('view') === 'solves' ? <Community ranking /> : <OriginalView />;
}

function OriginalView() {
  const {
    leaderboard: board,
    myRank,
    loading,
    error,
    page,
    size,
    sort,
    college,
    setPage,
    setSort,
    setCollege,
    refetch,
  } = useLeaderboard();
  const [draft, setDraft] = useState('');
  const [chosen, compare] = useState<LeaderboardEntry[]>([]);
  const rows = (board?.entries || []).filter((r) => r.realDataOnly && !r.hasMockData);
  const mine = myRank?.realDataOnly && !myRank.hasMockData ? myRank : null;
  const pages = Math.ceil((board?.total || 0) / size);
  function filter(value: string) {
    setDraft(value);
    setCollege(value.trim());
  }
  function toggle(r: LeaderboardEntry) {
    compare((old) =>
      old.some((x) => x.userId === r.userId)
        ? old.filter((x) => x.userId !== r.userId)
        : [...old.slice(-1), r],
    );
  }
  const last = board?.lastSyncedAt;
  const time = last ? new Date(/[Z+]|-\d\d:\d\d$/.test(last) ? last : last + 'Z') : null;
  return (
    <div>
      <AppNavbar />
      <main className="kb-main">
        <div className="kb-row">
          <div>
            <h1>Leaderboard</h1>
            <p>Compare coding progress across connected profiles.</p>
          </div>
          <div className="kb-actions">
            <Link className="btn btn-primary" to="?view=solves">
              Regional &amp; platform rankings
            </Link>
            <button
              className="btn btn-secondary"
              disabled={loading}
              onClick={() => {
                compare([]);
                void refetch();
              }}
            >
              <RefreshCw size={15} className={loading ? 'st-spin' : ''} /> Refresh
            </button>
          </div>
        </div>
        {!error && !loading && (
          <>
            <section className="kb-ranks" aria-label="Your score ranks">
              <div className="kb-panel">
                <Trophy />
                <span>Global rank</span>
                <strong>{mine?.globalRank ? '#' + format(mine.globalRank) : 'Unranked'}</strong>
              </div>
              <div className="kb-panel">
                <GraduationCap />
                <span>College rank</span>
                <strong>{mine?.collegeRank ? '#' + format(mine.collegeRank) : '—'}</strong>
              </div>
              <div className="kb-panel">
                <Award />
                <span>Your score</span>
                <strong>{format(mine?.weightedScore)}</strong>
              </div>
            </section>
            {!mine && (
              <div className="kb-tip">
                No rank available. <Link to="/coding-profiles">Check your connections</Link> and sync a
                profile that reports statistics.
              </div>
            )}
          </>
        )}
        <details className="kb-panel kb-details">
          <summary>How are ranks calculated?</summary>
          <p>
            Score = easy × 1 + medium × 3 + hard × 6. Sources without difficulty data add no score. Equal
            scores are ordered by solves, then account ID. Your rank cards always use the score order and the
            exact college on your profile.
          </p>
          <p>
            College search matches part of a name. Positions in the table follow the current sort. Solves can
            overlap across platforms and ratings use different scales. Handles are self-reported. Only
            supported snapshots count, and link-only accounts add no points.
          </p>
        </details>
        <section className="kb-panel kb-board">
          <div className="kb-row">
            <div className="kb-tabs" aria-label="Order by">
              {(Object.keys(sorts) as LeaderboardSort[]).map((k) => (
                <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}>
                  {sorts[k]}
                </button>
              ))}
            </div>
            <form
              className="kb-actions"
              onSubmit={(e) => {
                e.preventDefault();
                filter(draft);
              }}
            >
              <div className="kb-search">
                <Search size={16} />
                <input
                  value={draft}
                  maxLength={120}
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label="Find college"
                  placeholder="Find a college"
                />
              </div>
              <button className="btn btn-secondary">Filter</button>
              {college && (
                <button type="button" className="btn btn-secondary" onClick={() => filter('')}>
                  Clear
                </button>
              )}
              {!college && mine?.college && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => filter(mine.college || '')}
                >
                  My college
                </button>
              )}
            </form>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : loading ? (
            <p role="status">Updating rankings…</p>
          ) : (
            <>
              <div className="kb-row kb-caption">
                <p>
                  {college || 'Global'} · {format(board?.total)} ranked
                </p>
                {time && Number.isFinite(time.getTime()) && (
                  <p>
                    Last update {time.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    {Date.now() - time.getTime() > 86400000 ? ' · Older than 24 hours' : ''}
                  </p>
                )}
              </div>
              {!rows.length ? (
                <div className="kb-empty">
                  <Trophy />
                  <h2>{college ? 'No college matches' : 'No ranked profiles yet'}</h2>
                  <p>
                    {college
                      ? 'Try a shorter college name or clear the filter.'
                      : 'Sync a supported profile to enter the rankings.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="kb-table" tabIndex={0} role="region" aria-label="Scrollable leaderboard">
                    <table>
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Developer</th>
                          <th>Score</th>
                          <th>Solved</th>
                          <th>Best rating</th>
                          <th>Contests</th>
                          <th>Compare</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.userId} className={r.isCurrentUser ? 'kb-you' : ''}>
                            <td>
                              <strong className={'kb-position pos-' + r.rank}>#{r.rank}</strong>
                            </td>
                            <td>
                              <div className="kb-aside">
                                <span className="kb-initial">{name(r).slice(0, 1).toUpperCase()}</span>
                                <div>
                                  {r.username ? (
                                    <Link to={'/u/' + encodeURIComponent(r.username)}>
                                      {name(r)} <ArrowUpRight size={12} />
                                    </Link>
                                  ) : (
                                    <strong>{name(r)}</strong>
                                  )}
                                  {r.isCurrentUser && <small> · You</small>}
                                  <p>{r.college || '—'}</p>
                                </div>
                              </div>
                            </td>
                            <td>{format(r.weightedScore)}</td>
                            <td>{format(r.totalSolved)}</td>
                            <td>
                              {format(r.bestRating)}
                              <p>{getPlatformCapability(r.bestRatingPlatform)?.displayName}</p>
                            </td>
                            <td>{format(r.totalContests)}</td>
                            <td>
                              <input
                                type="checkbox"
                                aria-label={'Compare ' + name(r)}
                                checked={chosen.some((c) => c.userId === r.userId)}
                                onChange={() => toggle(r)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {pages > 1 && (
                    <div className="kb-actions kb-caption">
                      <button
                        className="icon-button"
                        disabled={!page}
                        aria-label="Previous page"
                        onClick={() => setPage(page - 1)}
                      >
                        <ChevronLeft />
                      </button>
                      Page {page + 1} of {pages}
                      <button
                        className="icon-button"
                        disabled={page + 1 >= pages}
                        aria-label="Next page"
                        onClick={() => setPage(page + 1)}
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
        {!!chosen.length && (
          <section aria-live="polite" className="kb-panel">
            <div className="kb-row">
              <h2>Compare developers</h2>
              <button className="icon-button" aria-label="Clear comparison" onClick={() => compare([])}>
                <X size={16} />
              </button>
            </div>
            {chosen.length < 2 ? (
              <p>{name(chosen[0])} selected. Select a second developer to compare.</p>
            ) : (
              <div className="kb-table">
                <table>
                  <thead>
                    <tr>
                      <th>Metric</th>
                      {chosen.map((r) => (
                        <th key={r.userId}>{name(r)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {measures.map(([label, k]) => (
                      <tr key={k}>
                        <td>{label}</td>
                        {chosen.map((r) => (
                          <td key={r.userId}>{format(r[k])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
