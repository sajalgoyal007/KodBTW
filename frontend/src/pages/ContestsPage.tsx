import { Link } from 'react-router-dom';
import { AppNavbar } from '../components/layout/AppNavbar';
import { useContests } from '../hooks/useContests';
import { UpcomingContestSection } from '../components/contests/UpcomingContestSection';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { Mark, number, platformName } from './Workspace';

export function ContestsPage() {
  const { stats, overviewMetrics, loading, error, refetch } = useContests();
  const rows = (stats?.platforms ?? []).filter(
    (p) => p.rating != null || p.contestsParticipated != null || p.maxRating != null,
  );
  return (
    <div className="kb-main">
      <AppNavbar />
      <main className="kb-main ws-contests">
        <div className="kb-row">
          <div>
            <h1>Contests</h1>
            <p>Track your ratings and plan your next round.</p>
          </div>
          <Link className="btn btn-primary" to="/contest-calendar">
            <CalendarDays size={16} />
            Open calendar
          </Link>
        </div>
        <section className="kb-panel">
          <div className="kb-row">
            <h2>
              {overviewMetrics.totalContests != null
                ? number(overviewMetrics.totalContests) + ' contest entries'
                : 'Contest standings'}
            </h2>
            <button
              className="icon-button"
              aria-label="Refresh contest statistics"
              disabled={loading}
              onClick={() => void refetch()}
            >
              <RefreshCw size={16} className={loading ? 'st-spin' : ''} />
            </button>
          </div>
          {error ? (
            <p role="alert">
              {error}{' '}
              <button className="btn btn-secondary" onClick={() => void refetch()}>
                Retry
              </button>
            </p>
          ) : loading ? (
            <p role="status">Loading standings…</p>
          ) : rows.length ? (
            rows.map((p) => (
              <div className="ws-source" key={p.platform}>
                <Mark platform={p.platform} />
                <div className="ws-handle">
                  <strong>{platformName(p.platform)}</strong>
                  <small>@{p.username}</small>
                </div>
                <div className="ws-cells">
                  {(
                    [
                      ['Contests', p.contestsParticipated],
                      ['Rating', p.rating],
                      ['Peak rating', p.maxRating],
                      ['Rank', p.rank],
                    ] as const
                  ).map(([label, v]) => (
                    <span key={label}>
                      <small>{label}</small>
                      {number(v)}
                    </span>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <p>
              <Link className="kb-link" to="/coding-profiles">
                Connect a competitive profile ↗
              </Link>{' '}
              to see your standings.
            </p>
          )}
        </section>
        <UpcomingContestSection />
      </main>
    </div>
  );
}
