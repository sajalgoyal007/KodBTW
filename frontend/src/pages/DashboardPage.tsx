import React from 'react';
import { OverviewHeader, Progress } from './Progress';
import { Practice, Recommendations, GoalCard } from './Practice';
import './workspace.css';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDashboard } from '../hooks/useDashboard';
import { AppNavbar } from '../components/layout/AppNavbar';
import { Link } from 'react-router-dom';
import { Overview, Mark, number, platformName } from './Workspace';
import { getPlatformCapability } from '../config/platformCapabilities';
import {
  getDashboardDisplayState,
  hasAvailablePlatformStats,
  hasPartialPlatformStats,
} from '../utils/dashboardPresentation';
import { AlertCircle, ArrowUpRight, Layers, PlusCircle, RefreshCw } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [query] = useSearchParams();
  return query.get('view') === 'practice' ? <Practice /> : <Dashboard />;
};

function Dashboard() {
  const navigate = useNavigate();
  const {
    stats,
    accounts,
    accountsLoaded,
    accountsLoadError,
    loading,
    error,
    refetch,
    refreshAccount,
    refreshingAccountId,
    refreshFeedback,
  } = useDashboard();

  const overview = stats?.overview;
  const platforms = stats?.platforms ?? [];
  const hasAvailableStats = platforms.some(hasAvailablePlatformStats);
  const hasConnectedAccounts = accounts.length > 0 || (overview?.connectedPlatformsCount ?? 0) > 0;
  const displayState = getDashboardDisplayState({
    loading,
    error,
    hasStatsResponse: stats !== null,
    hasAvailableStats,
    hasConnectedAccounts,
    accountsLoaded,
    accountsLoadError,
  });
  const accountByPlatform = new Map<string, (typeof accounts)[number]>(
    accounts.map((account) => [account.platform, account]),
  );
  const partialStats = hasPartialPlatformStats(
    platforms,
    Math.max(overview?.connectedPlatformsCount ?? 0, accounts.length),
  );

  const ratings = platforms
    .filter(hasAvailablePlatformStats)
    .flatMap((p) => (p.rating == null ? [] : [p.rating]));
  const connected = (
    <section className="kb-panel ws-sources">
      <div className="kb-row">
        <h2>Connected profiles</h2>
        <Link className="kb-link" to="/coding-profiles">
          Manage <ArrowUpRight size={15} />
        </Link>
      </div>
      {platforms.map((p) => {
        const a = accountByPlatform.get(p.platform);
        const cap = getPlatformCapability(p.platform);
        const href =
          cap?.profileUrlFor?.(p.username) ??
          (p.profileUrl && /^https?:\/\//i.test(p.profileUrl) ? p.profileUrl : null);
        const busy = a?.id === refreshingAccountId;
        return (
          <div className="ws-source" key={p.platform}>
            <Mark platform={p.platform} />
            <div className="ws-handle">
              <strong>{platformName(p.platform)}</strong>
              {href ? (
                <a href={href} rel="noreferrer" target="_blank">
                  @{p.username} ↗
                </a>
              ) : (
                <small>@{p.username}</small>
              )}
            </div>
            {hasAvailablePlatformStats(p) ? (
              <div className="ws-cells">
                {(
                  [
                    ['Solved', p.totalProblemsSolved],
                    ['Contests', p.contestsParticipated],
                    ['Rating', p.rating],
                    ['Rank', p.rank],
                  ] as const
                ).map(
                  ([k, v]) =>
                    v != null && (
                      <span key={k}>
                        <small>{k}</small>
                        {number(v)}
                      </span>
                    ),
                )}
              </div>
            ) : (
              <small>{cap?.synchronizationEnabled ? 'Sync needed' : 'Link only'}</small>
            )}
            {a && cap?.synchronizationEnabled && (
              <button
                className="icon-button"
                disabled={refreshingAccountId !== null}
                aria-label={'Refresh ' + platformName(p.platform) + ' stats'}
                onClick={() => void refreshAccount(a.id)}
              >
                <RefreshCw size={16} className={busy ? 'st-spin' : ''} />
              </button>
            )}
          </div>
        );
      })}
      {refreshFeedback && (
        <p role={refreshFeedback.success ? 'status' : 'alert'}>{refreshFeedback.message}</p>
      )}
      {partialStats && <small>Some metrics are unavailable. Only reported values are counted.</small>}
    </section>
  );
  return (
    <div className="dashboard-page">
      <AppNavbar />
      <main className="dashboard-main" aria-label="Dashboard" aria-busy={loading}>
        <OverviewHeader />
        {loading && (
          <div className="dashboard-loading" role="status" aria-live="polite">
            <span className="sr-only">Loading your dashboard</span>
            <div className="dashboard-skeleton-metrics" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="card skeleton" />
              ))}
            </div>
            <div className="dashboard-skeleton-panels" aria-hidden="true">
              <div className="card skeleton" />
              <div className="card skeleton" />
            </div>
            <div className="dashboard-skeleton-platforms" aria-hidden="true">
              {[1, 2, 3].map((item) => (
                <div key={item} className="card skeleton" />
              ))}
            </div>
          </div>
        )}

        {displayState === 'error' && (
          <section className="card dashboard-state dashboard-state-error" role="alert">
            <span className="dashboard-state-icon">
              <AlertCircle size={25} aria-hidden="true" />
            </span>
            <div>
              <h2>Unable to load your dashboard</h2>
              <p>{error}</p>
            </div>
            <button onClick={() => void refetch()} className="btn btn-primary">
              <RefreshCw size={16} aria-hidden="true" /> Retry
            </button>
          </section>
        )}

        {!loading && error && displayState !== 'error' && (
          <div className="inline-notice" role="status">
            <AlertCircle size={16} aria-hidden="true" />
            {error}
            <button className="btn btn-secondary" onClick={() => void refetch()}>
              Retry
            </button>
          </div>
        )}

        {displayState === 'no-accounts' && (
          <section className="card dashboard-state dashboard-state-empty">
            <span className="dashboard-state-icon">
              <Layers size={27} aria-hidden="true" />
            </span>
            <div>
              <h2>No coding profiles yet</h2>
              <p>
                Connect a platform profile to bring your coding progress together. Only statistics the source
                provides will appear here.
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => navigate('/coding-profiles')}>
              <PlusCircle size={18} aria-hidden="true" /> Connect a profile
            </button>
          </section>
        )}

        {displayState === 'accounts-unconfirmed' && !loading && (
          <section className="card dashboard-state" role="status">
            <span className="dashboard-state-icon">
              <Layers size={25} aria-hidden="true" />
            </span>
            <div>
              <h2>
                {error ? 'Your profile list could not be confirmed' : 'Checking your connected profiles'}
              </h2>
              <p>{error ?? 'Your profile list has not finished loading yet.'}</p>
            </div>
            <button className="btn btn-secondary" onClick={() => void refetch()}>
              <RefreshCw size={16} aria-hidden="true" /> Retry
            </button>
          </section>
        )}

        {displayState === 'connected-unavailable' && (
          <section className="card dashboard-state dashboard-state-unavailable" role="status">
            <span className="dashboard-state-icon">
              <AlertCircle size={25} aria-hidden="true" />
            </span>
            <div>
              <h2>Profiles connected; statistics unavailable</h2>
              <p>
                Your connected accounts are still here. One or more sources may not provide live statistics
                yet, or the first sync has not completed. No missing metric is treated as zero.
              </p>
            </div>
            <div className="dashboard-state-actions">
              <button className="btn btn-secondary" onClick={() => void refetch()}>
                <RefreshCw size={16} aria-hidden="true" /> Reload dashboard
              </button>
              <button className="btn btn-ghost" onClick={() => navigate('/coding-profiles')}>
                Manage profiles
              </button>
            </div>
          </section>
        )}

        {!loading && displayState === 'ready' && overview && (
          <Overview personal overview={overview} best={ratings.length ? Math.max(...ratings) : null} />
        )}
        {!loading && displayState !== 'error' && (
          <>
            <div className="ws-focus">
              <Recommendations stats={stats} />
              <GoalCard />
            </div>
            {platforms.length > 0 && connected}
            <Progress key={platforms.map((p) => p.lastSyncedAt).join(',')} />
          </>
        )}
      </main>
    </div>
  );
}
