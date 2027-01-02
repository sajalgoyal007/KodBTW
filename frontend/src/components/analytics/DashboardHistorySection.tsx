import React, { useState } from 'react';
import { getPlatformCapability } from '../../config/platformCapabilities';
import { useDashboardHistory } from '../../hooks/useDashboardHistory';
import { HistoryRange } from '../../types/history';
import { HistoryChartSeries, HistoryLineChart } from './HistoryLineChart';

import { getHistoryResponseDateError } from '../../utils/historyChart';

const RANGES: { value: HistoryRange; label: string }[] = [
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
  { value: '1y', label: '1Y' },
];
const COLORS = ['#1b9b80', '#538be2', '#cb8a24', '#ab7ed6', '#dc6577'];
const DIFFICULTIES = [
  { key: 'easySolved' as const, name: 'Easy', color: 'var(--color-success)' },
  { key: 'mediumSolved' as const, name: 'Medium', color: 'var(--color-warning)' },
  { key: 'hardSolved' as const, name: 'Hard', color: 'var(--color-error)' },
];

export const DashboardHistorySection: React.FC<{ revision: number }> = ({ revision }) => {
  const [tab, setTab] = useState(0);
  const [range, setRange] = useState<HistoryRange>('30d');
  const { data, loading, error, refetch } = useDashboardHistory(range);
  const previous = React.useRef(revision);
  React.useEffect(() => {
    if (previous.current !== revision) {
      previous.current = revision;
      refetch();
    }
  }, [revision, refetch]);
  const responseDateError = data ? getHistoryResponseDateError(data, range) : null;
  const currentRangeData = data && responseDateError === null ? data : null;
  const totalSeries: HistoryChartSeries[] = currentRangeData
    ? [
        {
          name: 'Total solved',
          color: 'var(--color-primary)',
          points: currentRangeData.overallSolved.map((point) => ({
            date: point.date,
            value: point.totalSolved,
          })),
        },
      ]
    : [];
  const platformSeries: HistoryChartSeries[] = (currentRangeData?.platforms ?? []).map((platform, index) => ({
    name: getPlatformCapability(platform.platform)?.displayName ?? platform.platform,
    color: COLORS[index % COLORS.length],
    points: platform.points.map((point) => ({ date: point.date, value: point.totalSolved })),
  }));
  const difficultySeries: HistoryChartSeries[] = currentRangeData
    ? DIFFICULTIES.map((difficulty) => ({
        name: difficulty.name,
        color: difficulty.color,
        points: currentRangeData.overallSolved.map((point) => ({
          date: point.date,
          value: point[difficulty.key],
        })),
      }))
    : [];
  const ratingSeries: HistoryChartSeries[] = (currentRangeData?.platforms ?? []).map((platform, index) => ({
    name: getPlatformCapability(platform.platform)?.displayName ?? platform.platform,
    color: COLORS[index % COLORS.length],
    points: platform.points.map((point) => ({ date: point.date, value: point.rating })),
  }));
  const message = error ?? (!loading ? responseDateError : null);
  return (
    <section className="st-panel" aria-busy={loading}>
      <div className="st-row">
        <h2>Progress history</h2>
        <div className="st-range" role="group" aria-label="History time range">
          {RANGES.map((r) => (
            <button
              key={r.value}
              disabled={loading}
              aria-pressed={range === r.value}
              onClick={() => setRange(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="st-tabs" role="group" aria-label="Metric">
        {['Solved', 'Platforms', 'Difficulty', 'Rating'].map((s, i) => (
          <button key={s} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {s}
          </button>
        ))}
      </div>
      {loading && <p role="status">Loading history…</p>}
      {message && (
        <p role="alert">
          {message} {currentRangeData && 'Showing saved observations.'}{' '}
          <button onClick={refetch}>Retry</button>
        </p>
      )}
      {currentRangeData && (
        <HistoryLineChart
          key={range + tab}
          series={[totalSeries, platformSeries, difficultySeries, ratingSeries][tab]}
          breakdown={tab === 0 ? platformSeries : undefined}
        />
      )}
    </section>
  );
};
