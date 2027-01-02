import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getPlatformCapability } from '../config/platformCapabilities';
import type { DashboardOverview } from '../types/dashboard';
export const number = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString());
export const platformName = (key: string) => getPlatformCapability(key)?.displayName ?? key;
export function Mark({ platform }: { platform: string }) {
  const p = getPlatformCapability(platform);
  return (
    <span
      className="ws-mark"
      aria-hidden="true"
      style={{
        background:
          'color-mix(in srgb,' + (p?.accentColor || 'var(--color-primary)') + ' 17%,var(--color-bg-card))',
      }}
    >
      {({ CODEFORCES: 'CF', GEEKSFORGEEKS: 'GFG', CODE360: '360' } as Record<string, string>)[platform] ||
        p?.displayName.replace(/[^A-Z]/g, '').slice(0, 3) ||
        platform.slice(0, 2)}
    </span>
  );
}
type Summary = Pick<
  DashboardOverview,
  | 'totalProblemsSolved'
  | 'easySolved'
  | 'mediumSolved'
  | 'hardSolved'
  | 'currentStreak'
  | 'longestStreak'
  | 'contestsParticipated'
>;
export function Overview({
  overview: o,
  best,
  personal = false,
}: {
  overview: Summary;
  best: number | null;
  personal?: boolean;
}) {
  const { totalProblemsSolved: total, easySolved: easy, mediumSolved: medium, hardSolved: hard } = o;
  const known = (easy ?? 0) + (medium ?? 0) + (hard ?? 0);
  const extra = total != null && total > known ? total - known : null;
  const slices = [
    ['Easy', easy, '#159777'],
    ['Medium', medium, '#e4a03a'],
    ['Hard', hard, '#d56179'],
    ['Unclassified', extra, '#8b9eaf'],
  ] as const;
  let start = 0;
  const complete = total != null && total > 0 && known <= total;
  const stops = slices
    .map(([, n, c]) => {
      const prev = start;
      start += total ? (100 * (n ?? 0)) / total : 0;
      return c + ' ' + prev + '% ' + start + '%';
    })
    .join(',');
  const metrics = [
    ['Contests', o.contestsParticipated],
    ['Top current rating', best],
    ['Current streak', o.currentStreak],
    ['Best streak', o.longestStreak],
  ] as const;
  return (
    <section className="ws-overview" aria-label="Coding overview">
      <div className="ws-mix">
        <div
          className="ws-ring"
          style={{ background: complete ? 'conic-gradient(' + stops + ')' : undefined }}
        >
          <div>
            <strong>{number(total)}</strong>
            <small>Solved</small>
          </div>
        </div>
        <div className="ws-key">
          {slices.map(
            ([label, n, color]) =>
              n != null && (
                <div key={label}>
                  <i style={{ background: color }} />
                  {label}
                  <b>{number(n)}</b>
                </div>
              ),
          )}
          {!known && !total && <small>Difficulty data appears after a supported sync.</small>}
        </div>
      </div>
      <div className="ws-readings">
        <div className="kb-row">
          <h2>At a glance</h2>
          {personal && (
            <Link className="kb-link" to="/analytics">
              Analytics <ArrowUpRight size={15} />
            </Link>
          )}
        </div>
        <dl>
          {metrics.map(
            ([title, v]) =>
              v != null && (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>
                    {number(v)}
                    {title.includes('streak') && <small>{v === 1 ? ' day' : ' days'}</small>}
                  </dd>
                </div>
              ),
          )}
        </dl>
        <small>Totals include solves reported by each platform.</small>
      </div>
    </section>
  );
}
