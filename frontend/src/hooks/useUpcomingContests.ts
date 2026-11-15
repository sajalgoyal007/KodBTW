import { useCallback, useEffect, useRef, useState } from 'react';
import { getUpcomingContests } from '../services/api/contestCalendarApi';
import { ContestUpcomingResponse } from '../types/contestCalendarMonth';

export function useUpcomingContests(limit = 100) {
  const [response, setResponse] = useState<ContestUpcomingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(false);
  const requestInFlight = useRef(false);

  const refetch = useCallback(async () => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (mounted.current) {
      setLoading(true);
      setError(null);
    }
    try {
      const result = await getUpcomingContests(limit);
      if (mounted.current) setResponse(result);
    } catch {
      if (mounted.current) {
        setError('The contest schedule could not be loaded. Please retry.');
      }
    } finally {
      requestInFlight.current = false;
      if (mounted.current) setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    mounted.current = true;
    void refetch();
    return () => { mounted.current = false; };
  }, [refetch]);

  return { response, loading, error, refetch };
}
