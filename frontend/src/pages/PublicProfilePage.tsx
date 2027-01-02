import { Projects, SaveCard } from './Portfolio';
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { usePublicProfile } from '../hooks/usePublicProfile';
import { useAuth } from '../hooks/useAuth';
import { ShareProfileModal } from '../components/profile/ShareProfileModal';
import { isVerifiedStatsSource } from '../utils/platformStatsSource';
import { PublicProfileEmptyState } from '../components/profile/PublicProfileEmptyState';
import { publishPublicProfileSeo } from '../components/seo/publicProfileSeo';
import { Code2, Share2, ArrowUpRight } from 'lucide-react';
import { Mark, Overview, number, platformName } from './Workspace';
function safeUrl(link: string | null) {
  return link && /^https?:\/\//i.test(link) ? link : undefined;
}
export const PublicProfilePage: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const { data, loading, error, notFound, refetch } = usePublicProfile(username);
  const { isAuthenticated } = useAuth();
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (data) {
      publishPublicProfileSeo({
        username: data.username,
        displayName: data.displayName,
        indexable: data.indexable,
      });
    }
  }, [data]);
  const [broken, setBroken] = useState('');
  const header = (
    <header className="kb-row" style={{ paddingRight: 48 }}>
      <Link to="/" className="brand">
        <span className="brand-mark">
          <Code2 size={18} />
        </span>
        KodBTW
      </Link>
      <Link className="kb-link" to={isAuthenticated ? '/dashboard' : '/login'}>
        {isAuthenticated ? 'Dashboard' : 'Sign in'} ↗
      </Link>
    </header>
  );
  if (loading || error || notFound || !data)
    return (
      <main className="ws-public">
        {header}
        <p role="status">
          {loading
            ? 'Loading profile…'
            : notFound
              ? 'This profile is private or unavailable.'
              : 'Could not load this profile.'}
        </p>
        {!loading && !notFound && (
          <button className="btn btn-secondary" onClick={() => void refetch()}>
            Try again
          </button>
        )}
      </main>
    );
  const { overview, socialLinks } = data;
  const platforms = data.platforms.filter(
    (p) =>
      p.sourceStatus === 'SOURCE_PENDING' ||
      p.sourceStatus === 'LINK_ONLY' ||
      isVerifiedStatsSource(p.source),
  );
  const name = data.displayName || data.username;
  const photo = safeUrl(data.avatarUrl);
  return (
    <main className="ws-public">
      {header}
      <section className="ws-id">
        {photo && photo !== broken ? (
          <img src={photo} onError={() => setBroken(photo)} referrerPolicy="no-referrer" alt="" />
        ) : (
          <span className="ws-monogram" aria-hidden="true">
            {name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase()}
          </span>
        )}
        <div>
          <h1>{name}</h1>
          <p>
            {[
              '@' + data.username,
              data.location,
              data.college,
              data.graduationYear && 'Class of ' + data.graduationYear,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {data.bio && <p>{data.bio}</p>}
          <div className="kb-actions">
            {[
              ['GitHub', socialLinks.githubUrl],
              ['LinkedIn', socialLinks.linkedinUrl],
              ['Website', socialLinks.portfolioUrl],
            ].map(
              ([label, href]) =>
                safeUrl(href) && (
                  <a
                    href={safeUrl(href)}
                    rel="noreferrer nofollow"
                    target="_blank"
                    key={label}
                    className="kb-link"
                  >
                    {label}
                    <ArrowUpRight size={14} />
                  </a>
                ),
            )}
            <button className="btn btn-primary" onClick={() => setIsShareModalOpen(true)}>
              <Share2 size={15} /> Share profile
            </button>
            <SaveCard data={data} />
          </div>
        </div>
      </section>
      {platforms.length ? (
        <>
          <Overview overview={overview} best={overview.bestRating} />
          <section className="kb-panel">
            <div className="kb-row">
              <h2>Coding profiles</h2>
              <small>Self-reported handles</small>
            </div>
            {platforms.map((p) => {
              const link = safeUrl(p.profileUrl);
              const live = p.sourceStatus === 'REAL_AVAILABLE' && isVerifiedStatsSource(p.source);
              const extra = [
                ['Easy', p.easySolved],
                ['Medium', p.mediumSolved],
                ['Hard', p.hardSolved],
                ['Best rating', p.maxRating],
                ['Streak', p.currentStreak],
                ['Best streak', p.longestStreak],
              ] as const;
              return (
                <div key={p.platform} className="ws-source">
                  <Mark platform={p.platform} />
                  <div className="ws-handle">
                    <strong>{platformName(p.platform)}</strong>
                    {link ? (
                      <a href={link} target="_blank" rel="noreferrer nofollow">
                        @{p.username} ↗
                      </a>
                    ) : (
                      <small>@{p.username}</small>
                    )}
                  </div>
                  {live ? (
                    <div className="ws-cells">
                      {(
                        [
                          ['Solved', p.totalSolved],
                          ['Contests', p.contests],
                          ['Rating', p.rating],
                          ['Rank', p.rank],
                        ] as const
                      ).map(
                        ([label, n]) =>
                          n != null && (
                            <span key={label}>
                              <small>{label}</small>
                              {number(n)}
                            </span>
                          ),
                      )}
                    </div>
                  ) : (
                    <small>{p.sourceStatus === 'LINK_ONLY' ? 'Link only' : 'Awaiting stats'}</small>
                  )}
                  {live && extra.some(([, n]) => n != null) && (
                    <details>
                      <summary>More stats</summary>
                      <div className="ws-cells">
                        {extra.map(
                          ([label, n]) =>
                            n != null && (
                              <span key={label}>
                                <small>{label}</small>
                                {number(n)}
                              </span>
                            ),
                        )}
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </section>
        </>
      ) : (
        <PublicProfileEmptyState />
      )}
      <Projects key={socialLinks.githubUrl} url={socialLinks.githubUrl} />
      <ShareProfileModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        username={data.username}
        displayName={data.displayName}
      />
    </main>
  );
};
export default PublicProfilePage;
