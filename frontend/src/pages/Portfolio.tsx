import { useState } from 'react';
import { Download, Github, Star, ExternalLink } from 'lucide-react';
import type { PublicProfileData } from '../types/publicProfile';

type Repo = {
  name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  fork: boolean;
};
function githubHandle(link: string | null) {
  if (!link) return null;
  try {
    const url = new URL(link);
    return ['github.com', 'www.github.com'].includes(url.hostname)
      ? url.pathname.match(/^\/([a-z0-9-]{1,39})\/?$/i)?.[1]
      : null;
  } catch {
    return null;
  }
}

export function Projects({ url }: { url: string | null }) {
  const login = githubHandle(url);
  const [items, setItems] = useState<Repo[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');
  if (!login) return null;
  async function load() {
    setStatus('loading');
    try {
      const res = await fetch('https://api.github.com/users/' + login + '/repos?sort=pushed&per_page=30', {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error();
      const repos: Repo[] = await res.json();
      setItems(repos.filter((r) => !r.fork).slice(0, 6));
      setStatus('loaded');
    } catch {
      setStatus('error');
    }
  }
  return (
    <section className="kb-panel kb-projects">
      <div className="kb-row">
        <h2>
          <Github size={18} /> GitHub projects
        </h2>
        <div className="kb-actions">
          <a className="kb-link" target="_blank" rel="noreferrer" href={'https://github.com/' + login}>
            @{login} ↗
          </a>
          {status !== 'loaded' && (
            <button className="btn btn-secondary" disabled={status === 'loading'} onClick={load}>
              {status === 'loading' ? 'Loading…' : status === 'error' ? 'Try again' : 'Show public repos'}
            </button>
          )}
        </div>
      </div>
      {status === 'error' && (
        <p role="alert">Could not load repositories. Visit the GitHub profile or try again later.</p>
      )}
      {status === 'loaded' &&
        (items.length ? (
          <div className="kb-repos">
            {items.map((r) => (
              <a
                key={r.name}
                href={'https://github.com/' + login + '/' + encodeURIComponent(r.name)}
                target="_blank"
                rel="noreferrer"
              >
                <strong>
                  {r.name} <ExternalLink size={13} />
                </strong>
                <p>{r.description || 'No description'}</p>
                <small>
                  {r.language} <Star size={12} /> {r.stargazers_count}
                </small>
              </a>
            ))}
          </div>
        ) : (
          <p>No original repositories among the latest public results.</p>
        ))}
    </section>
  );
}

export function SaveCard({ data }: { data: PublicProfileData }) {
  function save() {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b1b1b';
    ctx.fillRect(0, 0, 1200, 630);
    ctx.strokeStyle = '#1a3330';
    for (let i = 0; i < 1200; i += 45) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 630);
      ctx.stroke();
    }
    const line = (text: string, x: number, y: number, size: number, color: string, max = 1040) => {
      ctx.fillStyle = color;
      ctx.font = '600 ' + size + 'px "Geist Variable", sans-serif';
      ctx.fillText(text, x, y, max);
    };
    line('〈/〉 KodBTW', 60, 83, 36, '#88e1be');
    line(data.displayName || data.username, 70, 210, 68, '#f4faf6');
    line('@' + data.username, 70, 269, 30, '#9fc5b6');
    const labels = ['Problems solved', 'Contests', 'Best rating'];
    [data.overview.totalProblemsSolved, data.overview.contestsParticipated, data.overview.bestRating].forEach(
      (v, i) => {
        const x = 70 + i * 362;
        ctx.fillStyle = '#193430';
        ctx.beginPath();
        ctx.roundRect(x, 320, 336, 155, 22);
        ctx.fill();
        line(labels[i], x + 28, 374, 25, '#bfdbd1');
        line(v?.toLocaleString() ?? '—', x + 28, 440, 50, '#ffffff', 276);
      },
    );
    line(window.location.origin + '/u/' + data.username, 70, 564, 27, '#88e1be');
    const link = document.createElement('a');
    link.href = canvas.toDataURL();
    link.download = 'KodBTW-' + data.username + '.png';
    link.click();
  }
  return (
    <button className="btn btn-secondary" onClick={save}>
      <Download size={16} /> Download dev card
    </button>
  );
}
