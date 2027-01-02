import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/pages/recommend.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { recommend: rank } = await import(
  'data:text/javascript;base64,' + Buffer.from(compiled.outputText).toString('base64')
);

const pool = JSON.parse(await readFile(new URL('../public/practice-catalog.json', import.meta.url), 'utf8'));
const recommend = (...args) => rank(...args, pool, 20000);
test('catalog contains unique links, daily picks are stable, and empty feeds stay empty', () => {
  assert.equal(new Set(pool.map((item) => item.url)).size, pool.length);
  assert.deepEqual(rank({}, [], 'All', null, []), []);
  assert.equal(recommend({}, [], 'All', null)[0].url, recommend({}, [], 'All', null)[0].url);
  assert.notEqual(recommend({}, [], 'All', null)[0].url, rank({}, [], 'All', null, pool, 20001)[0].url);
});
test('scales suggestions with published solves and rating', () => {
  assert.equal(recommend(null, [], 'All', null)[0].level, 'Easy');
  assert.equal(recommend({ totalProblemsSolved: 70 }, [], 'LeetCode', null)[0].level, 'Medium');
  assert.equal(recommend({ totalProblemsSolved: 977 }, [], 'LeetCode', null)[0].level, 'Hard');
  assert.equal(recommend(null, [], 'Codeforces', 1300)[0].rating, 1400);
  assert.equal(recommend({ totalProblemsSolved: 977 }, [], 'Codeforces', null)[0].rating, 1800);
  assert.equal(recommend({}, [], 'Codeforces', null)[0].rating, 900);
});
test('ignores saved and completed questions and prioritises less practiced topics', () => {
  const rows = [
    { title: 'Other', url: '', tags: 'Hashing', solved: '2025-01-01' },
    { title: ' valid PARENTHESES ', url: '', tags: '', solved: '' },
    {
      title: 'Example',
      url: 'https://leetcode.com/problems/binary-search/description/?x=1',
      tags: '',
      solved: '',
    },
  ];
  const picks = recommend({}, rows, 'LeetCode', null);
  assert.notEqual(picks[0].tags, 'Hashing');
  assert(!picks.some((p) => ['Binary Search', 'Valid Parentheses'].includes(p.title)));
  assert(picks.every((p) => p.url.startsWith('https://leetcode.com/problems/')));
});
