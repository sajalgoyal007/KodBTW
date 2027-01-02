import { formatContestDuration } from '../../utils/contestCalendarMonth';
import { useEffect, useState } from 'react';
import { CalendarDays, ArrowUpRight, RefreshCw } from 'lucide-react';
import { useUpcomingContests } from '../../hooks/useUpcomingContests';
import { CommandCenterSection } from './CommandCenterSection';
function relative(ms: number) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  if (min < 60) return min + 'm';
  if (min < 1440) return Math.floor(min / 60) + 'h ' + (min % 60) + 'm';
  return Math.floor(min / 1440) + 'd ' + (Math.floor(min / 60) % 24) + 'h';
}
export function HeroDashboardVisual() {
  const { loading, error, response, refetch } = useUpcomingContests(24);
  const [now, tick] = useState(Date.now);
  const [selected, select] = useState('');
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const events = (response?.contests ?? [])
    .filter((e) => Date.parse(e.endTimeUtc) > now)
    .sort((a, b) => Date.parse(a.startTimeUtc) - Date.parse(b.startTimeUtc))
    .slice(0, 4);
  const current = events.find((e) => e.id === selected) ?? events[0];
  const diff = current ? Date.parse(current.startTimeUtc) - now : 0;
  const date = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
  return (
    <section id="schedule" className="kd-agenda" aria-label="Upcoming contests">
      <div className="kd-agenda-top">
        <svg viewBox="0 0 500 240" preserveAspectRatio="none" aria-hidden="true">
          {Array.from({ length: 27 }, (_, i) => (
            <path
              key={i}
              d={
                'M 0 ' +
                (265 - i * 3) +
                ' Q 275 ' +
                (300 - i * 6) +
                ' 360 ' +
                (154 + i * 2) +
                ' T 550 ' +
                (12 + i * 6)
              }
            />
          ))}
        </svg>
        <div className="kd-between">
          <span>
            <CalendarDays size={17} /> Contest schedule
          </span>
          <button
            title="Refresh schedule"
            aria-label="Refresh schedule"
            onClick={() => void refetch()}
            disabled={loading}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        {current ? (
          <div aria-live="polite">
            <div className="kd-label">
              {current.platformDisplayName} · {diff > 0 ? 'Starts in ' + relative(diff) : 'In progress'}
            </div>
            <h2>
              {current.contestUrl ? (
                <a href={current.contestUrl} target="_blank" rel="noreferrer">
                  {current.title} <ArrowUpRight size={24} />
                </a>
              ) : (
                current.title
              )}
            </h2>
            <time dateTime={current.startTimeUtc}>
              {date.format(new Date(current.startTimeUtc))} · {formatContestDuration(current.durationSeconds)}
            </time>
          </div>
        ) : (
          <div role="status">
            <h2>{loading ? 'Loading contests…' : error ? 'Schedule unavailable' : 'No upcoming contests'}</h2>
            <p>{loading ? 'Checking the latest schedule.' : 'Refresh to check for new events.'}</p>
          </div>
        )}
      </div>
      {current && <CommandCenterSection events={events} active={current.id} select={select} />}
      {error && current && <small role="status">Refresh failed. Showing the last loaded schedule.</small>}
    </section>
  );
}
