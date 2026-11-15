import {
  ContestMonthEvent,
  ContestPlatformCode,
  ContestUpcomingResponse,
} from '../types/contestCalendarMonth';

export type ContestPlatformFilter = 'ALL' | ContestPlatformCode;
export type ContestTimeFilter = 'ALL_UPCOMING' | 'NEXT_7_DAYS' | 'NEXT_30_DAYS';
export type ContestCalendarViewState = 'loading' | 'error' | 'empty' | 'contests';

/**
 * Filters the unified upcoming feed to contests that have not finished yet,
 * optionally by platform and start-time window, then de-duplicates and sorts.
 */
export function filterAndSortUpcomingContests(
  contests: readonly ContestMonthEvent[],
  platform: ContestPlatformFilter = 'ALL',
  timeRange: ContestTimeFilter = 'ALL_UPCOMING',
  nowMs = Date.now(),
): ContestMonthEvent[] {
  const rangeDays = timeRange === 'NEXT_7_DAYS' ? 7 : timeRange === 'NEXT_30_DAYS' ? 30 : null;
  const latestStartMs = rangeDays === null ? Number.POSITIVE_INFINITY : nowMs + rangeDays * 86_400_000;
  const unique = new Map<string, ContestMonthEvent>();

  for (const contest of contests) {
    const startMs = Date.parse(contest.startTimeUtc);
    if (!Number.isFinite(startMs)) continue;
    const endMs = Date.parse(contest.endTimeUtc);
    const effectiveEndMs = Number.isFinite(endMs)
      ? endMs
      : startMs + Math.max(0, contest.durationSeconds) * 1_000;
    if (effectiveEndMs <= nowMs) continue;
    if (platform !== 'ALL' && contest.platform !== platform) continue;
    if (startMs > latestStartMs) continue;
    const key = `${contest.platform}:${contest.id}`;
    if (!unique.has(key)) unique.set(key, contest);
  }

  return [...unique.values()]
    .sort((left, right) => Date.parse(left.startTimeUtc) - Date.parse(right.startTimeUtc)
      || left.platform.localeCompare(right.platform)
      || left.id.localeCompare(right.id));
}

export function getUpcomingViewState(options: {
  loading: boolean;
  error: string | null;
  response: ContestUpcomingResponse | null;
  visibleContestCount: number;
}): ContestCalendarViewState {
  if (options.loading && !options.response) return 'loading';
  if (options.error) return 'error';
  if (options.visibleContestCount === 0) return 'empty';
  return 'contests';
}

export function formatContestLocalTime(
  instant: string,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time',
  locale?: string,
): { dateTime: string; timeZone: string } {
  const date = new Date(instant);
  if (!Number.isFinite(date.getTime())) return { dateTime: 'Time unavailable', timeZone: '' };
  const formatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
    timeZone,
  });
  return {
    dateTime: formatter.format(date),
    timeZone,
  };
}

function formatRemaining(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function getUpcomingContestCountdown(
  contest: Pick<ContestMonthEvent, 'startTimeUtc' | 'endTimeUtc' | 'durationSeconds'>,
  nowMs = Date.now(),
): { state: 'upcoming' | 'running' | 'ended'; label: string } {
  const startMs = Date.parse(contest.startTimeUtc);
  const parsedEndMs = Date.parse(contest.endTimeUtc);
  const endMs = Number.isFinite(parsedEndMs)
    ? parsedEndMs
    : startMs + Math.max(0, contest.durationSeconds) * 1_000;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return { state: 'ended', label: 'Time unavailable' };
  }
  if (nowMs < startMs) {
    return { state: 'upcoming', label: `Starts in ${formatRemaining(Math.ceil((startMs - nowMs) / 1_000))}` };
  }
  if (nowMs < endMs) {
    return { state: 'running', label: `Started · ends in ${formatRemaining(Math.ceil((endMs - nowMs) / 1_000))}` };
  }
  return { state: 'ended', label: 'Ended' };
}
