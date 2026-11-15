import { apiClient } from './apiClient';
import { ContestMonthCalendarResponse, ContestUpcomingResponse } from '../../types/contestCalendarMonth';
import { parseContestMonthCalendarResponse, parseContestUpcomingResponse } from '../../utils/contestCalendarMonth';

export async function getUpcomingContests(
  limit = 100,
  platforms?: readonly string[],
): Promise<ContestUpcomingResponse> {
  const response = await apiClient<unknown>('/api/contests/upcoming', {
    params: {
      limit,
      platforms: platforms && platforms.length > 0 ? platforms.join(',') : undefined,
    },
    // Public endpoint: no bearer token needed, and a 401 must not clear the session.
    auth: false,
  });
  return parseContestUpcomingResponse(response);
}

export async function getContestCalendarMonth(params: {
  year: number;
  month: number;
  platforms?: readonly string[];
}): Promise<ContestMonthCalendarResponse> {
  const response = await apiClient<unknown>('/api/contests/calendar', {
    params: {
      year: params.year,
      month: params.month,
      platforms: params.platforms && params.platforms.length > 0 ? params.platforms.join(',') : undefined,
    },
    // Public endpoint: no bearer token needed, and a 401 must not clear the session.
    auth: false,
  });
  return parseContestMonthCalendarResponse(response);
}
