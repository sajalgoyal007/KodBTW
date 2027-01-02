import { getPlatformCapability } from '../config/platformCapabilities';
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
  async function save() {
    await document.fonts.ready;
    const canvas = document.createElement('canvas');
    canvas.width = 2400;
    canvas.height = 1260;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(2, 2);
    const { overview: o, username } = data;
    const name = data.displayName?.trim() || username;
    const mint = '#84edc5',
      white = '#f4fbfa',
      soft = '#9abbb3',
      stroke = '#24423d';
    const color = ['#81ecc5', '#81b9f5', '#ffc276', '#c3a6ff', '#f2a5b5'];
    const num = (v: number | null) => v?.toLocaleString('en-IN') ?? '—';
    const label = (k: string) => getPlatformCapability(k)?.displayName.replace(' (CodeStudio)', '') || k;
    function text(
      value: string,
      x: number,
      y: number,
      size: number,
      tint = white,
      width = 1040,
      weight = 550,
    ) {
      if (!ctx) return;
      ctx.fillStyle = tint;
      ctx.font = weight + ' ' + size + 'px "Geist Variable", sans-serif';
      let chars = Array.from(value);
      if (ctx.measureText(value).width > width) {
        while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop();
        value = chars.join('') + '…';
      }
      ctx.fillText(value, x, y);
    }
    function rect(x: number, y: number, w: number, h: number, r: number, c: string) {
      if (!ctx) return;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = c;
      ctx.fill();
    }
    const gradient = ctx.createRadialGradient(1060, -160, 20, 1060, -160, 930);
    gradient.addColorStop(0, '#205a4a');
    gradient.addColorStop(1, '#091918');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 630);
    for (let x = 780; x < 1200; x += 18)
      for (let y = 12; y < 210; y += 18) if (x + y > 965) rect(x, y, 2, 2, 1, '#9df8d431');
    rect(54, 41, 53, 45, 13, mint);
    text('</>', 60, 72, 23, '#103c32', 49, 750);
    text('KodBTW', 120, 74, 31, white, 200, 700);
    text('DEVELOPER PROFILE', 949, 71, 18, mint, 205, 650);
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => Array.from(w)[0])
      .join('')
      .toUpperCase();
    rect(55, 121, 104, 104, 33, '#245348');
    rect(57, 123, 100, 100, 31, '#163931');
    ctx.textAlign = 'center';
    text(initials, 107, 187, 38, mint, 87, 680);
    ctx.textAlign = 'left';
    text(name, 186, 168, 51, white, 945, 680);
    text(
      ['@' + username, data.college, data.graduationYear, data.location].filter(Boolean).join('   ·   '),
      188,
      211,
      23,
      soft,
      941,
    );
    rect(55, 267, 1090, 152, 23, stroke);
    rect(56, 268, 1088, 150, 22, '#102725');
    const stats = [
      ['Questions solved', num(o.totalProblemsSolved)],
      ['Contests', num(o.contestsParticipated)],
      [o.bestRatingPlatform ? label(o.bestRatingPlatform) + ' rating' : 'Best rating', num(o.bestRating)],
      o.currentStreak != null
        ? ['Current streak', num(o.currentStreak) + (o.currentStreak === 1 ? ' day' : ' days')]
        : o.longestStreak != null
          ? ['Longest streak', num(o.longestStreak) + (o.longestStreak === 1 ? ' day' : ' days')]
          : ['Linked profiles', num(data.platforms.length)],
    ];
    stats.forEach(([k, v], i) => {
      const x = [85, 392, 626, 917][i];
      if (i) rect(x - 30, 296, 1, 92, 0, stroke);
      text(k, x, 319, 20, soft, i === 3 ? 209 : 244);
      text(v, x, 381, 46, i ? white : mint, i === 3 ? 209 : 245, 680);
    });
    const sources = data.platforms
      .filter((a) => a.sourceStatus === 'REAL_AVAILABLE' && a.totalSolved != null)
      .sort((a, b) => Number(b.totalSolved) - Number(a.totalSolved));
    const groups = sources.slice(0, 4).map((s) => ({ name: label(s.platform), count: s.totalSolved! }));
    if (sources.length > 4)
      groups.push({ name: 'Others', count: sources.slice(4).reduce((n, v) => n + (v.totalSolved ?? 0), 0) });
    const total = groups.reduce((n, v) => n + v.count, 0);
    if (total > 0) {
      let x = 55;
      groups.forEach(({ count }, i) => {
        const width = (1090 * count) / total;
        if (width > 0) rect(x, 456, Math.max(1, width - 2), 10, 5, color[i]);
        x += width;
      });
      groups.forEach(({ count, name }, i) => {
        const w = Math.min(315, 1090 / groups.length),
          left = 55 + i * w;
        rect(left, 490, 10, 10, 5, color[i]);
        text(name + '  ' + num(count), left + 20, 503, groups.length > 4 ? 17 : 20, white, w - 24);
      });
    } else {
      text(data.bio || '@' + username + ' on KodBTW', 55, 487, 25, soft, 1080);
    }
    rect(55, 542, 1090, 1, 0, stroke);
    text(window.location.host + '/u/' + username, 55, 592, 23, mint, 600, 640);
    const levels = [
      ['Easy', o.easySolved],
      ['Medium', o.mediumSolved],
      ['Hard', o.hardSolved],
    ] as const;
    const details = levels
      .filter(([, v]) => v != null)
      .map(([k, v]) => k + ' ' + num(v))
      .join('    ·    ');
    ctx.textAlign = 'right';
    text(
      details ? 'Reported    ' + details : 'Updated ' + new Date().toLocaleDateString('en-GB'),
      1145,
      591,
      19,
      soft,
      475,
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'KodBTW-' + username + '.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
  }
  return (
    <button className="btn btn-secondary" onClick={save}>
      <Download size={16} /> Download dev card
    </button>
  );
}
