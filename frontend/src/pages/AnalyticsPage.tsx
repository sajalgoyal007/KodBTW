import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, RefreshCw } from 'lucide-react';
import { AppNavbar } from '../components/layout/AppNavbar';
import { useAnalytics } from '../hooks/useAnalytics';
import { getPlatformCapability } from '../config/platformCapabilities';
import { getPlatformStatsSourceLabel } from '../utils/platformStatsSource';
import { DashboardHistorySection } from '../components/analytics/DashboardHistorySection';
import { DashboardInsightsSection } from '../components/analytics/DashboardInsightsSection';
import { ActivityContestIntelligenceSection } from '../components/analytics/ActivityContestIntelligenceSection';
import './studio.css';

const name = (id: string) => getPlatformCapability(id)?.displayName ?? id;
const num = (n: number | null | undefined) => n?.toLocaleString() ?? '—';
type Slice = { label: string; count: number | null; color: string };
function Distribution({ title, rows, total }: { title: string; rows: Slice[]; total: number | null }) {
  const sum = rows.reduce((v, r) => v + (r.count ?? 0), 0);
  return (
    <section className="st-panel">
      <div className="st-row">
        <h2>{title}</h2>
        <b>{num(total)}</b>
      </div>
      {sum > 0 && (
        <div className="st-stack">
          {rows.map((r) => (
            <i key={r.label} style={{ background: r.color, flex: r.count ?? 0 }} />
          ))}
        </div>
      )}
      {rows.map((r) => (
        <div className="st-slice" key={r.label}>
          <i style={{ background: r.color }} />
          {r.label}
          <b>{num(r.count)}</b>
          <small>
            {r.count != null && sum > 0 && sum === total ? ((100 * r.count) / sum).toFixed(1) + '%' : '—'}
          </small>
        </div>
      ))}
    </section>
  );
}
export function AnalyticsPage() {
  const { data, error, loading, refetch } = useAnalytics();
  const [revision, refresh] = useState(0);
  const [insights, expand] = useState(false);
  const [activity, show] = useState(false);
  const d = data?.difficulty;
  const list = data?.platformComparison ?? [];
  const total = d?.totalProblemsSolved ?? null;
  const levels: Slice[] = [
    { label: 'Easy', count: d?.easy.count ?? null, color: '#239c7b' },
    { label: 'Medium', count: d?.medium.count ?? null, color: '#e3a33e' },
    { label: 'Hard', count: d?.hard.count ?? null, color: '#d65f75' },
  ];
  const known = levels.reduce((n, r) => n + (r.count ?? 0), 0);
  if (total != null && total > known)
    levels.push({ label: 'Unclassified', count: total - known, color: '#8899ae' });
  return (
    <div className="analytics-page studio">
      <AppNavbar />
      <main>
        <div className="st-row">
          <h1>Analytics</h1>
          <button
            disabled={loading}
            onClick={() => {
              void refetch();
              refresh((v) => v + 1);
            }}
          >
            <RefreshCw size={16} className={loading ? 'st-spin' : ''} />
            {loading ? 'Updating…' : 'Refresh'}
          </button>
        </div>
        {error && (
          <p role="alert">
            {error} {data && 'Showing saved metrics.'}
          </p>
        )}
        <DashboardHistorySection revision={revision} />
        {data &&
          (!list.length ? (
            <p>
              Connect a <Link to="/coding-profiles">coding profile</Link> to compare platforms.
            </p>
          ) : (
            <>
              <div className="st-pair">
                <Distribution title="Difficulty" total={total} rows={levels} />
                <Distribution
                  title="Platform share"
                  total={total}
                  rows={list.map((r, i) => ({
                    label: name(r.platform),
                    count: r.totalSolved,
                    color: ['#1b9b80', '#538be2', '#cb8a24', '#ab7ed6', '#dc6577'][i % 5],
                  }))}
                />
              </div>
              <section className="st-panel">
                <div className="st-row">
                  <h2>Platform comparison</h2>
                  <small>Contest entries · {num(data.contests?.totalContests)}</small>
                </div>
                <div className="st-scroll" role="region" aria-label="Platform statistics" tabIndex={0}>
                  <table>
                    <thead>
                      <tr>
                        {[
                          'Platform',
                          'Solved',
                          'Rating',
                          'Rank',
                          'Contests',
                          'Streak',
                          'Best streak',
                          'Easy',
                          'Medium',
                          'Hard',
                          'Source',
                        ].map((t) => (
                          <th scope="col" key={t}>
                            {t}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((r) => {
                        const levels = d?.platformBreakdown.find((l) => l.platform === r.platform);
                        return (
                          <tr key={r.platform}>
                            <th scope="row">
                              {name(r.platform)}
                              <small>@{r.username}</small>
                            </th>
                            {[
                              r.totalSolved,
                              r.rating,
                              r.rank,
                              r.contestsParticipated,
                              r.currentStreak,
                              r.longestStreak,
                              levels?.easy,
                              levels?.medium,
                              levels?.hard,
                            ].map((n, i) => (
                              <td key={i}>{num(n)}</td>
                            ))}
                            <td>{getPlatformStatsSourceLabel(r.source)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <small>Streaks are in days. A dash means the platform did not report a value.</small>
              </section>
            </>
          ))}
        <details className="st-details" onToggle={(e) => expand(e.currentTarget.open)}>
          <summary>
            Advanced insights
            <ChevronDown size={16} />
          </summary>
          {insights && <DashboardInsightsSection key={revision} />}
        </details>
        <details className="st-details" onToggle={(e) => show(e.currentTarget.open)}>
          <summary>
            Activity &amp; contest history
            <ChevronDown size={16} />
          </summary>
          {activity && <ActivityContestIntelligenceSection key={revision} />}
        </details>
      </main>
    </div>
  );
}
