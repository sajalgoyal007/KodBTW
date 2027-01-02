import { Projects } from './Portfolio';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AppNavbar } from '../components/layout/AppNavbar';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';
import { ProfileEditModal } from '../components/profile/ProfileEditModal';
import { ShareProfileModal } from '../components/profile/ShareProfileModal';
import { GoogleAccountConnection } from '../components/profile/GoogleAccountConnection';
import { getPlatformCapability } from '../config/platformCapabilities';
import { isVerifiedStatsSource, getPlatformStatsSourceLabel } from '../utils/platformStatsSource';
import { getStats } from '../services/api/dashboardApi';
import { DashboardStatsResponse } from '../types/dashboard';
import {
  MapPin,
  GraduationCap,
  Calendar,
  Edit2,
  Share2,
  ArrowUpRight,
  Github,
  Linkedin,
  Globe,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import './studio.css';
const safe = (s?: string | null) => (s && /^https?:\/\//i.test(s) ? s : undefined);
export const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  const { profile, loading, saving, error, isInitialSetup, fetchProfile, saveProfile } = useProfile();

  const [dashboardStats, setDashboardStats] = useState<DashboardStatsResponse | null>(null);
  const [dashboardStatsLoading, setDashboardStatsLoading] = useState(true);
  const [dashboardStatsError, setDashboardStatsError] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const statsRequestId = useRef(0);

  const loadDashboardStats = useCallback(async () => {
    const requestId = ++statsRequestId.current;
    setDashboardStatsLoading(true);
    setDashboardStatsError(null);
    try {
      const data = await getStats();
      if (requestId === statsRequestId.current) setDashboardStats(data);
    } catch {
      if (requestId === statsRequestId.current) {
        setDashboardStatsError(
          'Coding statistics could not be updated. Previously loaded values, if any, remain visible.',
        );
      }
    } finally {
      if (requestId === statsRequestId.current) setDashboardStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboardStats();
    return () => {
      statsRequestId.current += 1;
    };
  }, [loadDashboardStats]);

  const [saved, notify] = useState(false);
  const [broken, hide] = useState('');
  const close = useCallback(() => setIsEditModalOpen(false), []);
  const o = dashboardStats?.overview;
  const platforms = dashboardStats?.platforms ?? [];
  const name = profile?.displayName?.trim() || user?.name || profile?.username || 'My profile';
  const image = safe(profile?.avatarUrl);
  const city = [profile?.location, profile?.state, profile?.country].filter(Boolean).join(', ');
  const metrics = [
    ['Problems solved', o?.totalProblemsSolved],
    ['Contests', o?.contestsParticipated],
    ['Current streak', o?.currentStreak],
    ['Best streak', o?.longestStreak],
  ].filter(([, n]) => n != null);
  return (
    <div className="profile-page studio">
      <AppNavbar />
      <main>
        {loading ? (
          <p role="status">Loading profile…</p>
        ) : error ? (
          <p role="alert">
            {error} <button onClick={fetchProfile}>Retry</button>
          </p>
        ) : (
          <>
            {/* Completed Profile Display */}
            <section className="st-person">
              <div className="st-id">
                <div className="st-avatar">
                  {image && image !== broken ? (
                    <img src={image} referrerPolicy="no-referrer" alt="" onError={() => hide(image)} />
                  ) : (
                    name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                  )}
                </div>
                <div>
                  <h1>{name}</h1>
                  {profile?.username && <span>@{profile.username}</span>}
                </div>
                <div className="st-actions">
                  {profile?.username && (
                    <>
                      <Link to={'/u/' + profile.username} className="st-link">
                        Public view <ArrowUpRight size={16} />
                      </Link>
                      <button onClick={() => setIsShareModalOpen(true)}>
                        <Share2 size={16} /> Share
                      </button>
                    </>
                  )}
                  <button
                    className="st-primary"
                    onClick={() => {
                      notify(false);
                      setIsEditModalOpen(true);
                    }}
                  >
                    <Edit2 size={15} />
                    {isInitialSetup ? 'Create profile' : 'Edit profile'}
                  </button>
                </div>
              </div>
              {saved && <small role="status">Profile saved</small>}
              {profile?.bio && <p className="st-bio">{profile.bio}</p>}
              <div className="st-meta">
                {profile?.college && (
                  <span>
                    <GraduationCap />
                    {profile.college}
                  </span>
                )}
                {profile?.university && profile.university !== profile.college && (
                  <span>{profile.university}</span>
                )}
                {profile?.graduationYear && (
                  <span>
                    <Calendar />
                    Class of {profile.graduationYear}
                  </span>
                )}
                {city && (
                  <span>
                    <MapPin />
                    {city}
                  </span>
                )}
                {(
                  [
                    [profile?.githubUrl, 'GitHub', Github],
                    [profile?.linkedinUrl, 'LinkedIn', Linkedin],
                    [profile?.portfolioUrl, 'Portfolio', Globe],
                  ] as const
                ).map(
                  ([url, label, Icon]) =>
                    safe(url) && (
                      <a key={label} href={safe(url)} target="_blank" rel="noreferrer">
                        <Icon />
                        {label}
                      </a>
                    ),
                )}
              </div>
            </section>
            <details className="st-details">
              <summary>
                <ShieldCheck size={18} />
                Sign-in &amp; account <ChevronDown size={16} />
              </summary>
              <p>{user?.email}</p>
              <GoogleAccountConnection />
            </details>
            {/* Coding Stats Highlight section */}
            {dashboardStatsLoading && <p role="status">Updating statistics…</p>}
            {dashboardStatsError && (
              <p role="alert">
                {dashboardStatsError} <button onClick={loadDashboardStats}>Retry</button>
              </p>
            )}
            {dashboardStats && (
              <section className="st-panel">
                <div className="st-row">
                  <h2>Coding overview</h2>
                  <Link to="/analytics">
                    Analytics <ArrowUpRight size={16} />
                  </Link>
                </div>
                {!!platforms.length && !!metrics.length && (
                  <dl className="st-numbers">
                    {metrics.map(([title, n]) => (
                      <div key={title}>
                        <dt>{title}</dt>
                        <dd>
                          {n?.toLocaleString()}
                          {String(title).includes('streak') && <small>{n === 1 ? 'day' : 'days'}</small>}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                <div className="st-row">
                  <h3>Connected profiles · {platforms.length}</h3>
                  <Link to="/coding-profiles">
                    {platforms.length ? 'Manage' : 'Connect a profile'} <ArrowUpRight size={16} />
                  </Link>
                </div>
                {!platforms.length && <p>Connect your first coding profile to see your statistics here.</p>}
                {platforms.map((p) => {
                  const cap = getPlatformCapability(p.platform);
                  const href = safe(p.profileUrl) || cap?.profileUrlFor?.(p.username);
                  const live = isVerifiedStatsSource(p.source);
                  const identity = (
                    <>
                      {cap?.displayName || p.platform}
                      {href && <ArrowUpRight size={14} />}
                    </>
                  );
                  return (
                    <div className="st-platform" key={p.platform}>
                      <div>
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer">
                            {identity}
                          </a>
                        ) : (
                          identity
                        )}
                        <small>@{p.username}</small>
                      </div>
                      {live && p.totalProblemsSolved != null && (
                        <div>
                          {p.totalProblemsSolved.toLocaleString()}
                          <small>Solved</small>
                        </div>
                      )}
                      {live && p.rating != null && (
                        <div>
                          {p.rating.toLocaleString()}
                          <small>Rating</small>
                        </div>
                      )}
                      {!live && <small>{getPlatformStatsSourceLabel(p.source)}</small>}
                    </div>
                  );
                })}
                {platforms.length > 0 && (
                  <small>Totals count solves across platforms. Linked handles are self-reported.</small>
                )}
              </section>
            )}
            {profile?.githubUrl && <Projects key={profile.githubUrl} url={profile.githubUrl} />}
          </>
        )}
      </main>
      <ProfileEditModal
        isOpen={isEditModalOpen}
        initialProfile={profile}
        isLoading={saving}
        onClose={close}
        onSubmit={async (data) => {
          await saveProfile(data);
          notify(true);
        }}
      />
      {profile?.username && (
        <ShareProfileModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          username={profile.username}
          displayName={profile.displayName}
        />
      )}
    </div>
  );
};
