import type { DashboardOverview } from '../types/dashboard';
type Logged = { title: string; url: string; tags: string; solved: string };
type Pick = { title: string; url: string; tags: string; level: string; rating?: number; site: string };
const pool: Pick[] = [];
function add(level: string, items: [string, string, string, number?][]) {
  for (const [title, tags, id, rating] of items) {
    pool.push({
      title,
      tags,
      level,
      rating,
      site: rating ? 'Codeforces' : 'LeetCode',
      url: rating
        ? 'https://codeforces.com/problemset/problem/' + id
        : 'https://leetcode.com/problems/' + id + '/',
    });
  }
}
add('Easy', [
  ['Two Sum', 'Hashing', 'two-sum'],
  ['Valid Parentheses', 'Stack', 'valid-parentheses'],
  ['Binary Search', 'Binary search', 'binary-search'],
  ['Merge Two Sorted Lists', 'Linked lists', 'merge-two-sorted-lists'],
  ['Climbing Stairs', 'Dynamic programming', 'climbing-stairs'],
  ['Invert Binary Tree', 'Trees', 'invert-binary-tree'],
  ['Watermelon', 'Math', '4/A', 800],
  ['Way Too Long Words', 'Strings', '71/A', 800],
  ['Next Round', 'Arrays', '158/A', 800],
  ['Dragons', 'Greedy', '230/A', 1000],
  ['Interesting drink', 'Binary search', '706/B', 1100],
]);
add('Medium', [
  ['Number of Islands', 'Graphs', 'number-of-islands'],
  ['Coin Change', 'Dynamic programming', 'coin-change'],
  ['Daily Temperatures', 'Stack', 'daily-temperatures'],
  ['Group Anagrams', 'Hashing', 'group-anagrams'],
  ['Validate Binary Search Tree', 'Trees', 'validate-binary-search-tree'],
  ['Merge Intervals', 'Sorting', 'merge-intervals'],
  ['Course Schedule', 'Graphs', 'course-schedule'],
  ['Books', 'Two pointers', '279/B', 1400],
  ['Kefa and Park', 'Trees', '580/C', 1500],
  ['Boredom', 'Dynamic programming', '455/A', 1500],
]);
add('Hard', [
  ['Trapping Rain Water', 'Two pointers', 'trapping-rain-water'],
  ['Word Ladder', 'Graphs', 'word-ladder'],
  ['Merge k Sorted Lists', 'Heap', 'merge-k-sorted-lists'],
  ['Edit Distance', 'Dynamic programming', 'edit-distance'],
  ['Minimum Window Substring', 'Sliding window', 'minimum-window-substring'],
  ['Maximum White Subtree', 'Trees', '1324/F', 1800],
  ['Dijkstra?', 'Graphs', '20/C', 1900],
  ['GCD Counting', 'Math', '1101/D', 2000],
  ['Lomsat gelral', 'Trees', '600/E', 2300],
]);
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
) {
  const n = overview?.totalProblemsSolved ?? 0;
  const medium = overview?.mediumSolved ?? 0;
  const difficulty = medium >= 50 || n >= 300 ? 'Hard' : n >= 25 || medium >= 5 ? 'Medium' : 'Easy';
  const cfTarget = cfRating != null ? Math.max(800, cfRating + 100) : null;
  const seen = new Set(rows.flatMap((row) => [normalize(row.title), normalize(row.url)]));
  const logged = rows.filter((row) => row.solved);
  const practice = (q: Pick) =>
    logged.filter((row) =>
      row.tags
        .toLowerCase()
        .split(/[,;]+/)
        .some((t) => t.trim() === q.tags.toLowerCase()),
    ).length;
  function cost(q: Pick) {
    const step = ['Easy', 'Medium', 'Hard'];
    const distance =
      q.rating && cfTarget
        ? Math.abs(q.rating - cfTarget) / 400
        : Math.abs(step.indexOf(q.level) - step.indexOf(difficulty));
    return distance + Math.min(3, practice(q)) * 0.35;
  }
  return pool
    .filter(
      (q) =>
        (site === 'All' || q.site === site) && !seen.has(normalize(q.url)) && !seen.has(normalize(q.title)),
    )
    .sort((a, b) => cost(a) - cost(b))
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
