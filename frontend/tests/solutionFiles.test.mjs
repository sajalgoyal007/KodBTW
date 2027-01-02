import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/pages/solutionFiles.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { publicRepo, solutionFiles } = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputText).toString('base64'));

test('accepts repository links or owner/repo, rejecting credentials and other hosts', () => {
  assert.equal(publicRepo('https://github.com/owner/solutions.git/'), 'owner/solutions');
  assert.equal(publicRepo('owner/interview-bit'), 'owner/interview-bit');
  for (const input of ['https://user:pwd@github.com/a/b', 'https://example.com/a/b', 'a/..', 'a/b?x=2', 'x/y/z']) {
    assert.equal(publicRepo(input), null);
  }
});

test('shows source files and escapes paths without including dependencies or symlinks', () => {
  const file = { mode: '100644', type: 'blob' };
  const entries = [
    { ...file, path: 'Array/Two Sum #2.cpp' },
    { ...file, path: 'node_modules/package/index.js' },
    { ...file, path: 'README.md' },
    { ...file, path: 'link.java', mode: '120000' },
    { ...file, path: 'src/../file.cpp' },
  ];
  const results = solutionFiles('owner/repo', entries);
  assert.equal(results.length, 1);
  assert.equal(results[0].url, 'https://github.com/owner/repo/blob/HEAD/Array/Two%20Sum%20%232.cpp');
});
