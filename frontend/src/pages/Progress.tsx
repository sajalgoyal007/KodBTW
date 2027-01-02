import { formatContestDuration } from '../utils/contestCalendarMonth';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, ArrowUpRight, Activity, CalendarDays, ExternalLink } from 'lucide-react';
import { useDashboardHistory } from '../hooks/useDashboardHistory';
import { useUpcomingContests } from '../hooks/useUpcomingContests';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';
import type { ContestMonthEvent } from '../types/contestCalendarMonth';
import { platformName, number } from './Workspace';

function ActivityGrid() {
  const [range, setRange] = useState<'90d' | '1y'>('90d');
  const { data, loading, error, refetch } = useDashboardHistory(range);
  const end = new Date((data?.rangeEnd || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z');
  const days = range === '90d' ? 90 : 365;
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const padding = (start.getUTCDay() + 6) % 7;
  const series = data?.platforms || [];
  const points = new Map<string, number>();
  for (const platform of series) {
    for (const point of platform.points) {
      if (point.totalSolved == null || point.totalSolvedChange == null) continue;
      points.set(point.date, (points.get(point.date) ?? 0) + Math.max(0, point.totalSolvedChange));
    }
  }
  return (
    <section className="kb-panel kb-activity">
      <div className="kb-row">
        <h2>
          <Activity size={18} /> Solve history
        </h2>
        <div className="kb-tabs">
          {(['90d', '1y'] as const).map((v) => (
            <button key={v} aria-pressed={range === v} onClick={() => setRange(v)}>
              {v === '90d' ? '90 days' : '1 year'}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <p role="status">Loading history…</p>
      ) : error ? (
        <button className="btn btn-secondary" onClick={refetch}>
          Retry history
        </button>
      ) : !points.size ? (
        <div className="ws-baseline">
          {data?.snapshotDates.length ? (
            <>
              <p>Starting point · {data.snapshotDates[data.snapshotDates.length - 1]}</p>
              <div>
                {data.platforms.map((p) => {
                  const last = p.points
                    .slice()
                    .reverse()
                    .find((d) => d.totalSolved != null);
                  return (
                    last && (
                      <span key={p.platform}>
                        {platformName(p.platform)} <b>{number(last.totalSolved)}</b>
                      </span>
                    )
                  );
                })}
              </div>
              <p>Daily changes appear after the next comparable sync.</p>
            </>
          ) : (
            <p>No solve history in this range yet.</p>
          )}
        </div>
      ) : (
        <>
          <div
            className="kb-chart"
            role="img"
            aria-label={
              points.size + ' days with comparable snapshots. Darker squares indicate more new solves.'
            }
          >
            {Array.from({ length: days + padding }, (_, i) => {
              if (i < padding) return <i key={i} style={{ visibility: 'hidden' }} />;
              const day = new Date(start.getTime() + (i - padding) * 86400000).toISOString().slice(0, 10);
              const n = points.get(day);
              return (
                <i
                  key={day}
                  title={day + ' · ' + (n == null ? 'No comparison' : n + ' new solves')}
                  data-level={n == null ? '' : n >= 8 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0}
                />
              );
            })}
          </div>
          <div className="kb-row">
            <p>
              {points.size
                ? 'Increases since the previous sync, shown on the sync date.'
                : 'Compare daily snapshots after your next sync.'}
            </p>
            <span className="kb-key">
              Less <i data-level="0" />
              <i data-level="1" />
              <i data-level="2" />
              <i data-level="3" />
              <i data-level="4" /> More
            </span>
          </div>
        </>
      )}
    </section>
  );
}

export function calendarLink(events: ContestMonthEvent[]) {
  const stamp = (s: string) =>
    new Date(s)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const clean = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/[\r\n]+/g, ' ')
      .replace(/[,;]/g, '\\$&');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KodBTW//Contest Calendar//EN'];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + encodeURIComponent(e.id) + '@kodbtw.vercel.app',
      'DTSTAMP:' + stamp(new Date().toISOString()),
      'DTSTART:' + stamp(e.startTimeUtc),
      'DTEND:' + stamp(e.endTimeUtc),
      'SUMMARY:' + clean(e.title),
      'DESCRIPTION:' + clean(e.platformDisplayName + ' ' + e.contestUrl),
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + clean(e.title),
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR', '');
  const file = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = file;
  a.download = 'kodbtw-contests.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(file), 1000);
}

export function OverviewHeader() {
  const { user } = useAuth();
  const { profile } = useProfile();
  return (
    <div className="kb-row kb-welcome">
      <div>
        <span className="kb-kicker">
          {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(
            new Date(),
          )}
        </span>
        <h1>Welcome back, {(profile?.displayName || user?.name || 'coder').trim().split(/\s+/)[0]}</h1>
      </div>
      <div className="kb-actions">
        <Link to="/dashboard?view=practice" className="btn btn-secondary">
          Practice log
        </Link>
        <Link
          to={profile?.username ? '/u/' + encodeURIComponent(profile.username) : '/profile'}
          className="btn btn-primary"
        >
          {profile?.username ? 'View public profile' : 'Set up profile'} <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  );
}

export function Progress() {
  const { response, loading, error, refetch } = useUpcomingContests(3);
  return (
    <>
      <div className="ws-timeline">
        <ActivityGrid />
        <section className="kb-panel ws-agenda">
          <div className="kb-row">
            <h2>
              <CalendarDays size={18} /> Contest agenda
            </h2>
            <Link className="kb-link" to="/contest-calendar">
              Full calendar →
            </Link>
          </div>
          {loading ? (
            <p role="status">Loading schedule…</p>
          ) : error ? (
            <button className="btn btn-secondary" onClick={refetch}>
              Retry schedule
            </button>
          ) : !response?.contests.length ? (
            <p>No upcoming contests in the current feed.</p>
          ) : (
            response.contests.slice(0, 3).map((event) => (
              <div key={event.id} className="kb-item kb-row">
                <div className="kb-aside">
                  <div className="kb-date">
                    {new Date(event.startTimeUtc).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </div>
                  <div>
                    <strong>{event.title}</strong>
                    <p>
                      {event.platformDisplayName} ·{' '}
                      {new Date(event.startTimeUtc).toLocaleTimeString('en-IN', {
                        hour: 'numeric',
                        minute: '2-digit',
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      IST · {formatContestDuration(event.durationSeconds)}
                    </p>
                  </div>
                </div>
                <div className="kb-actions">
                  <button
                    className="icon-button"
                    aria-label={'Add to calendar with a 15 minute reminder: ' + event.title}
                    title="Add to calendar (.ics)"
                    onClick={() => calendarLink([event])}
                  >
                    <CalendarPlus size={17} />
                  </button>
                  {/^https?:\/\//i.test(event.contestUrl) && (
                    <a className="btn btn-secondary" target="_blank" rel="noreferrer" href={event.contestUrl}>
                      View <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </>
  );
}
