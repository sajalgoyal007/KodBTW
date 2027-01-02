// Only repository names and relative paths are accepted. Never fetch a pasted URL directly.
export function publicRepo(value: string) {
  const parts = value.trim().replace(/^https:\/\/github\.com\//i, '').replace(/\/$/, '').replace(/\.git$/, '').split('/');
  const [owner, repo] = parts;
  if (parts.length !== 2 || !/^[a-z0-9][a-z0-9-]{0,38}$/i.test(owner) ||
      !/^[a-z0-9_.-]{1,100}$/i.test(repo) || /^\.+$/.test(repo)) return null;
  return owner + '/' + repo;
}

type Entry = { type: string; mode: string; path: string };
export function solutionFiles(repo: string, tree: Entry[]) {
  return tree
    .filter(({ type, mode, path }) => type === 'blob' && /^100(644|755)$/.test(mode) &&
      typeof path === 'string' && !/(^|\/)(?:\.{1,2}|\.github|node_modules|vendor|build|dist|target|__pycache__)(\/|$)/i.test(path) &&
      /\.(?:java|cpp|cc|cxx|cs|c|py|js|ts|kt|go|rs|rb|swift|scala|sql|php|dart)$/i.test(path))
    .map(({ path }) => ({
      path,
      title: (path.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 150),
      url: 'https://github.com/' + repo + '/blob/HEAD/' + path.split('/').map(encodeURIComponent).join('/'),
    }));
}
