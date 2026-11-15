import React, { useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, Clock3, ExternalLink, RefreshCw } from 'lucide-react';
import { useUpcomingContests } from '../../hooks/useUpcomingContests';
import {
  CONTEST_PLATFORMS,
  formatContestDuration,
  getPlatformAccent,
  getPlatformLabel,
} from '../../utils/contestCalendarMonth';
import {
  ContestPlatformFilter,
  ContestTimeFilter,
  filterAndSortUpcomingContests,
  formatContestLocalTime,
  getUpcomingContestCountdown,
  getUpcomingViewState,
} from '../../utils/upcomingContests';

export const UpcomingContestSection: React.FC = () => {
  const { response, loading, error, refetch } = useUpcomingContests();
  const [platformFilter, setPlatformFilter] = useState<ContestPlatformFilter>('ALL');
  const [timeFilter, setTimeFilter] = useState<ContestTimeFilter>('ALL_UPCOMING');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const contests = filterAndSortUpcomingContests(response?.contests ?? [], platformFilter, timeFilter, now);
  const viewState = getUpcomingViewState({ loading, error, response, visibleContestCount: contests.length });
  const generatedAt = response ? formatContestLocalTime(response.generatedAt).dateTime : null;

  return (
    <section className="contest-calendar-section" aria-labelledby="upcoming-contests-title">
      <div className="contest-calendar-heading">
        <div>
          <div className="contest-calendar-title">
            <CalendarDays size={19} aria-hidden="true" />
            <h2 id="upcoming-contests-title">Upcoming Contests</h2>
          </div>
          <p>Contest times are shown in your local timezone.</p>
        </div>
        <div className="contest-calendar-controls">
          <div className="contest-calendar-filter">
            <label htmlFor="contest-platform-filter">Platform</label>
            <select id="contest-platform-filter" value={platformFilter}
              onChange={(event) => setPlatformFilter(event.target.value as ContestPlatformFilter)}>
              <option value="ALL">All platforms</option>
              {CONTEST_PLATFORMS.map((platform) => (
                <option key={platform.code} value={platform.code}>{platform.label}</option>
              ))}
            </select>
          </div>
          <div className="contest-calendar-filter">
            <label htmlFor="contest-time-filter">When</label>
            <select id="contest-time-filter" value={timeFilter}
              onChange={(event) => setTimeFilter(event.target.value as ContestTimeFilter)}>
              <option value="ALL_UPCOMING">All upcoming</option>
              <option value="NEXT_7_DAYS">Next 7 days</option>
              <option value="NEXT_30_DAYS">Next 30 days</option>
            </select>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void refetch()} disabled={loading} aria-label="Refresh upcoming contests">
            <RefreshCw size={14} className={loading ? 'spinner' : ''} /> Refresh
          </button>
        </div>
      </div>

      {viewState === 'error' && error && (
        <div className="contest-calendar-state error" role="alert">
          <AlertCircle size={18} aria-hidden="true" /><span>{error}</span>
          <button type="button" className="btn btn-secondary" onClick={() => void refetch()} disabled={loading}>Retry</button>
        </div>
      )}
      {viewState === 'loading' && <div className="contest-calendar-state" role="status">Loading contest schedule…</div>}
      {viewState === 'empty' && (
        <div className="contest-calendar-state" role="status">No upcoming contests are currently listed.</div>
      )}
      {contests.length > 0 && (
        <div className="contest-calendar-list">
          {contests.map((contest) => {
            const localTime = formatContestLocalTime(contest.startTimeUtc);
            const countdown = getUpcomingContestCountdown(contest, now);
            const platformName = contest.platformDisplayName || getPlatformLabel(contest.platform);
            const accent = getPlatformAccent(contest.platform);
            return (
              <article className="contest-calendar-card" key={`${contest.platform}:${contest.id}`}>
                <div className="contest-calendar-card-main">
                  <div className="contest-calendar-card-heading">
                    <span
                      className="contest-calendar-platform"
                      style={{ color: accent, backgroundColor: `color-mix(in srgb, ${accent} 12%, transparent)` }}
                    >
                      {platformName}
                    </span>
                    <h3>{contest.title}</h3>
                  </div>
                  <p className="contest-calendar-datetime">
                    <CalendarDays size={15} aria-hidden="true" />
                    <time dateTime={contest.startTimeUtc}>{localTime.dateTime}</time>
                    <span className="contest-calendar-zone">{localTime.timeZone}</span>
                  </p>
                  <div className="contest-calendar-meta">
                    <span><Clock3 size={14} aria-hidden="true" /> {formatContestDuration(contest.durationSeconds)}</span>
                    <span className={`contest-calendar-countdown ${countdown.state}`} aria-live="off">{countdown.label}</span>
                  </div>
                </div>
                {contest.contestUrl && (
                  <a className="contest-calendar-link" href={contest.contestUrl} target="_blank" rel="noopener noreferrer">
                    Open official contest <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
      {generatedAt && <p className="contest-calendar-freshness">Schedule updated {generatedAt}</p>}
    </section>
  );
};
