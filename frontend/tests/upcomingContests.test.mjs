import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/utils/upcomingContests.ts', import.meta.url), 'utf8');
const { outputText, diagnostics } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  reportDiagnostics: true,
});
assert.deepEqual(diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error), []);

const {
  filterAndSortUpcomingContests,
  formatContestLocalTime,
  getUpcomingContestCountdown,
  getUpcomingViewState,
} = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

function contest(overrides = {}) {
  return {
    id: '1',
    platform: 'CODEFORCES',
    platformDisplayName: 'Codeforces',
    title: 'Codeforces Round 999',
    startTimeUtc: '2026-11-15T14:30:00Z',
    endTimeUtc: '2026-11-15T16:30:00Z',
    durationSeconds: 7200,
    contestUrl: 'https://codeforces.com/contest/1001',
    status: 'UPCOMING',
    ...overrides,
  };
}

const response = {
  generatedAt: '2026-11-15T12:00:00Z',
  timeZone: 'Asia/Kolkata',
  contests: [contest()],
};

test('keeps ongoing and future contests, drops ended ones, and sorts by start time', () => {
  const now = Date.parse('2026-11-15T13:00:00Z');
  const events = [
    contest({ id: 'later', platform: 'LEETCODE', startTimeUtc: '2026-11-16T12:00:00Z', endTimeUtc: '2026-11-16T14:00:00Z' }),
    contest({ id: 'running', startTimeUtc: '2026-11-15T12:30:00Z', endTimeUtc: '2026-11-15T14:30:00Z' }),
    contest({ id: 'ended', startTimeUtc: '2026-11-15T10:00:00Z', endTimeUtc: '2026-11-15T11:00:00Z' }),
    contest({ id: 'soon', platform: 'ATCODER', startTimeUtc: '2026-11-15T13:30:00Z', endTimeUtc: '2026-11-15T15:00:00Z' }),
  ];

  assert.deepEqual(
    filterAndSortUpcomingContests(events, 'ALL', 'ALL_UPCOMING', now).map((item) => item.id),
    ['running', 'soon', 'later'],
  );
  assert.deepEqual(
    filterAndSortUpcomingContests(events, 'ATCODER', 'ALL_UPCOMING', now).map((item) => item.id),
    ['soon'],
  );
});

test('time windows bound starts while still keeping a running contest', () => {
  const now = Date.parse('2026-11-15T13:00:00Z');
  const events = [
    contest({ id: 'running', startTimeUtc: '2026-11-15T12:30:00Z', endTimeUtc: '2026-11-15T14:30:00Z' }),
    contest({ id: 'day4', startTimeUtc: '2026-11-19T12:00:00Z', endTimeUtc: '2026-11-19T14:00:00Z' }),
    contest({ id: 'day20', startTimeUtc: '2026-12-05T12:00:00Z', endTimeUtc: '2026-12-05T14:00:00Z' }),
  ];

  assert.deepEqual(
    filterAndSortUpcomingContests(events, 'ALL', 'NEXT_7_DAYS', now).map((item) => item.id),
    ['running', 'day4'],
  );
  assert.deepEqual(
    filterAndSortUpcomingContests(events, 'ALL', 'NEXT_30_DAYS', now).map((item) => item.id),
    ['running', 'day4', 'day20'],
  );
});

test('de-duplicates platform events without mutating the response', () => {
  const events = [contest({ id: 'same' }), contest({ id: 'same', title: 'Duplicate' })];
  const filtered = filterAndSortUpcomingContests(events, 'ALL', 'ALL_UPCOMING', Date.parse('2026-11-15T13:00:00Z'));

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, 'Codeforces Round 999');
  assert.equal(response.contests[0].title, 'Codeforces Round 999');
});

test('countdown distinguishes upcoming, running, and ended contests', () => {
  const event = contest();
  assert.deepEqual(
    getUpcomingContestCountdown(event, Date.parse('2026-11-15T14:29:00Z')),
    { state: 'upcoming', label: 'Starts in 1m 0s' },
  );
  assert.deepEqual(
    getUpcomingContestCountdown(event, Date.parse('2026-11-15T15:30:00Z')),
    { state: 'running', label: 'Started · ends in 1h 0m' },
  );
  assert.deepEqual(
    getUpcomingContestCountdown(event, Date.parse('2026-11-15T17:00:00Z')),
    { state: 'ended', label: 'Ended' },
  );
});

test('formats event start in the viewer local timezone with an explicit label', () => {
  const formatted = formatContestLocalTime('2026-11-15T14:30:00Z', 'Asia/Kolkata', 'en-US');
  assert.match(formatted.dateTime, /Nov 15, 2026/);
  assert.match(formatted.dateTime, /8:00 PM/);
  assert.equal(formatted.timeZone, 'Asia/Kolkata');
  assert.equal(formatContestLocalTime('not-a-date').dateTime, 'Time unavailable');
});

test('derives loading, error, empty, and populated states', () => {
  const base = { response, loading: false, error: null, visibleContestCount: 1 };
  assert.equal(getUpcomingViewState({ ...base, response: null, loading: true }), 'loading');
  assert.equal(getUpcomingViewState({ ...base, response: null, loading: false, error: 'offline' }), 'error');
  assert.equal(getUpcomingViewState({ ...base, visibleContestCount: 0 }), 'empty');
  assert.equal(getUpcomingViewState(base), 'contests');
});
