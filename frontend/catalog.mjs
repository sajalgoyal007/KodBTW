// Refresh public problem metadata at build time. There are no user handles or API keys in these requests.
import { readFile, writeFile } from 'node:fs/promises';
const get = async (url, options = {}) => {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(6500) });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
};
export function codeforces(data) {
  const groups = new Map(),
    out = [];
  for (const p of data.result.problems) {
    if (
      p.type !== 'PROGRAMMING' ||
      !Number.isInteger(p.contestId) ||
      p.contestId <= 0 ||
      !/^([A-Z][0-9]?)$/.test(p.index) ||
      !p.name ||
      !Number.isInteger(p.rating) ||
      !p.tags?.length ||
      p.tags.includes('*special')
    )
      continue;
    const n = groups.get(p.rating) || 0;
    if (n >= 22) continue;
    groups.set(p.rating, n + 1);
    out.push({
      title: p.name,
      tags: p.tags[0],
      site: 'Codeforces',
      level: p.rating < 1300 ? 'Easy' : p.rating < 1800 ? 'Medium' : 'Hard',
      rating: p.rating,
      url: 'https://codeforces.com/problemset/problem/' + p.contestId + '/' + p.index,
    });
  }
  return out;
}
export function leetcode(data) {
  return data.data.problemsetQuestionListV2.questions
    .filter(
      (q) =>
        q.paidOnly === false &&
        q.title &&
        /^[a-z0-9-]+$/.test(q.titleSlug) &&
        ['EASY', 'MEDIUM', 'HARD'].includes(q.difficulty) &&
        q.topicTags?.length,
    )
    .map((q) => ({
      title: q.title,
      tags: q.topicTags[0].name,
      level: q.difficulty[0] + q.difficulty.slice(1).toLowerCase(),
      site: 'LeetCode',
      url: 'https://leetcode.com/problems/' + q.titleSlug + '/',
    }));
}
async function refresh() {
  const baseline = JSON.parse(
    await readFile(new URL('./public/practice-catalog.json', import.meta.url), 'utf8'),
  );
  const loaders = {
    Codeforces: async () => codeforces(await get('https://codeforces.com/api/problemset.problems')),
    LeetCode: async () =>
      leetcode(
        await get('https://leetcode.com/graphql', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query:
              'query { problemsetQuestionListV2(categorySlug: "", limit: 100, skip: 0, filters: {filterCombineType: ALL}) { questions { title titleSlug difficulty paidOnly topicTags {name} } } }',
          }),
        }),
      ),
  };
  const groups = await Promise.all(
    Object.entries(loaders).map(async ([site, load]) => {
      const saved = baseline.filter((q) => q.site === site);
      try {
        const fresh = await load();
        if (!['Easy', 'Medium', 'Hard'].every((level) => fresh.some((q) => q.level === level)))
          throw Error('Incomplete catalog');
        return [...new Map([...saved, ...fresh].map((q) => [q.url, q])).values()];
      } catch {
        console.warn('Using last checked metadata for', site);
        return saved;
      }
    }),
  );
  await writeFile(new URL('./dist/practice-catalog.json', import.meta.url), JSON.stringify(groups.flat()));
}
if (process.argv.includes('--refresh')) await refresh();
