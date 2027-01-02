import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getAccountConnectablePlatforms, type PlatformMetric } from '../../config/platformCapabilities';
const labels: Record<PlatformMetric, string> = {
  totalProblemsSolved: 'Problems solved',
  easySolved: 'Easy',
  mediumSolved: 'Medium',
  hardSolved: 'Hard',
  rating: 'Rating',
  maxRating: 'Peak rating',
  rank: 'Rank',
  contestsParticipated: 'Contests',
  currentStreak: 'Current streak',
  longestStreak: 'Best streak',
};
const platforms = getAccountConnectablePlatforms();
export function ProductShowcaseSection() {
  const [platform, choose] = useState(platforms[0]);
  const { isAuthenticated } = useAuth();
  return (
    <section id="product" className="kd-block">
      <div className="kd-overline">Platform explorer</div>
      <h2>See what you can track.</h2>
      <div className="kd-picker" role="group" aria-label="Choose a coding platform">
        {platforms.map((p) => (
          <button key={p.id} aria-pressed={platform.id === p.id} onClick={() => choose(p)}>
            {p.displayName}
          </button>
        ))}
      </div>
      <div className="kd-support" aria-live="polite">
        <div>
          <h3>{platform.displayName}</h3>
          <p>
            {platform.liveStatisticsAvailable
              ? 'Available metrics depend on your public profile.'
              : 'Share your profile link. Live stats are unavailable.'}
          </p>
        </div>
        <div>
          {platform.supportedMetrics.map((k) => (
            <span key={k}>
              <Check size={15} />
              {labels[k]}
            </span>
          ))}
        </div>
        <Link
          className="kod-btn-primary"
          to={isAuthenticated ? '/coding-profiles?connect=' + platform.accountPlatform : '/register'}
        >
          {isAuthenticated ? 'Connect profile' : 'Get started'} <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}
