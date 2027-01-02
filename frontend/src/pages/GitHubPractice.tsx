import { useState } from 'react';
import { Github, ExternalLink, BookmarkPlus } from 'lucide-react';
import { publicRepo, solutionFiles } from './solutionFiles';

type File = ReturnType<typeof solutionFiles>[number];

export function GitHubPractice({ added, onAdd }: {
  added: Set<string>;
  onAdd: (file: File) => void;
}) {
  const [url, setUrl] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [filter, setFilter] = useState('');
  const [count, setCount] = useState(8);
  const visible = files.filter(file => file.path.toLowerCase().includes(filter.trim().toLowerCase()));

  async function load() {
    const repo = publicRepo(url);
    if (!repo || busy) {
      if (!repo) setStatus('Enter a public GitHub repository URL or owner/repository.');
      return;
    }
    setBusy(true);
    setFiles([]);
    setFilter('');
    setCount(8);
    setStatus('Checking public files…');
    try {
      const res = await fetch('https://api.github.com/repos/' + repo + '/git/trees/HEAD?recursive=1', {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        setStatus(res.status === 404 ? 'Repository unavailable. Check the name and public visibility.'
          : [403, 429].includes(res.status) ? 'GitHub restricted this request. Try again later.'
          : 'Could not read this repository. Try again later.');
        return;
      }
      const data = await res.json();
      if (!Array.isArray(data.tree)) throw Error();
      const found = solutionFiles(repo, data.tree);
      setFiles(found);
      setStatus(found.length.toLocaleString() + ' source files in ' + repo +
        (data.truncated ? ' · GitHub returned a partial list.' : ''));
    } catch {
      setStatus('GitHub did not return a file list. Try again later.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="kb-panel kb-github" aria-label="GitHub solution files">
      <h2><Github size={18} /> GitHub solutions</h2>
      <p>Browse a public repository for InterviewBit, Code360 or another platform. Save files to review here.
        Files don’t count as verified solves or affect your rank.</p>
      <form className="kb-actions" onSubmit={event => { event.preventDefault(); void load(); }}>
        <input aria-label="Public GitHub repository" required placeholder="owner/repository" disabled={busy}
          value={url} onChange={event => { setUrl(event.target.value); setFiles([]); setStatus(''); }} />
        <button className="btn btn-primary" disabled={busy}>Find files</button>
      </form>
      <div role="status">{status}</div>
      {files.length > 0 && <>
        <input type="search" aria-label="Filter source files" placeholder="Filter by folder, name or extension"
          value={filter} onChange={event => { setFilter(event.target.value); setCount(8); }} />
        {!visible.length && <p>No matching files.</p>}
        {visible.slice(0, count).map(file => (
          <div className="kb-row" key={file.path}>
            <a className="kb-link" href={file.url} target="_blank" rel="noreferrer">{file.path} <ExternalLink size={13} /></a>
            <button className="btn btn-secondary" disabled={added.has(file.url)} onClick={() => onAdd(file)}>
              <BookmarkPlus size={14} /> {added.has(file.url) ? 'Saved' : 'Save to practice'}
            </button>
          </div>
        ))}
        {visible.length > count && <button className="btn btn-secondary" onClick={() => setCount(count+12)}>Show more files</button>}
      </>}
    </section>
  );
}
