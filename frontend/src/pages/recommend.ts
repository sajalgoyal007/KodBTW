import type { DashboardOverview } from '../types/dashboard';
type Logged = { title: string; url: string; tags: string; solved: string };
export type Question = {
  title: string;
  url: string;
  tags: string;
  level: string;
  rating?: number;
  site: string;
};
const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .split(/[?#]/)[0]
    .replace(/\/(description\/?)?$/, '');
export function recommend(
  overview: DashboardOverview | undefined,
  rows: Logged[],
  site: string,
  cfRating: number | null,
  pool: Question[],
  day = Math.floor(Date.now() / 86400000),
) {
  const n = overview?.totalProblemsSolved ?? 0;
  const medium = overview?.mediumSolved ?? 0;
  const difficulty = medium >= 50 || n >= 300 ? 'Hard' : n >= 25 || medium >= 5 ? 'Medium' : 'Easy';
  const cfTarget = cfRating != null ? Math.max(800, cfRating + 100) : null;
  const seen = new Set(rows.flatMap((row) => [normalize(row.title), normalize(row.url)]));
  const logged = rows.filter((row) => row.solved);
  const practice = (q: Question) =>
    logged.filter((row) =>
      row.tags
        .toLowerCase()
        .split(/[,;]+/)
        .some((t) => t.trim() === q.tags.toLowerCase()),
    ).length;
  function cost(q: Question) {
    const step = ['Easy', 'Medium', 'Hard'];
    const distance =
      q.rating && cfTarget
        ? Math.abs(q.rating - cfTarget) / 400
        : Math.abs(step.indexOf(q.level) - step.indexOf(difficulty));
    // A large solve count alone isn't evidence of an advanced Codeforces rating.
    const entry = { Easy: 900, Medium: 1400, Hard: 1800 }[difficulty];
    const unrated = !cfTarget && q.rating ? Math.abs(q.rating - entry) / 800 : 0;
    return distance + unrated + Math.min(3, practice(q)) * 0.35;
  }
  // Vary equally suitable suggestions each day while keeping the same ordering during a session.
  function tie(url: string) {
    let seed = day;
    for (const c of url) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    return seed >>> 0;
  }
  return pool
    .filter(
      (q) =>
        (site === 'All' || q.site === site) && !seen.has(normalize(q.url)) && !seen.has(normalize(q.title)),
    )
    .map((q) => ({ q, rank: cost(q), order: tie(q.url) }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(({ q }) => q)
    .map((q) => ({
      ...q,
      reason: [
        q.rating && cfTarget
          ? 'Your Codeforces rating is ' + cfRating + '. Target around ' + cfTarget + '.'
          : n
            ? 'With ' +
              n.toLocaleString('en-IN') +
              ' reported solves' +
              (medium ? ' and ' + medium + ' medium problems' : '') +
              ', your target is ' +
              difficulty.toLowerCase() +
              '.'
            : 'Start with a foundation problem and build up as you log solves.',
        logged.length && !practice(q) ? q.tags + ' has no solved entries in your practice log.' : '',
      ]
        .filter(Boolean)
        .join(' '),
    }));
}
