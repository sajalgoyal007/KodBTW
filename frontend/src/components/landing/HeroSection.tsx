import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { HeroDashboardVisual } from './HeroDashboardVisual';
import { getAccountConnectablePlatforms } from '../../config/platformCapabilities';
export function HeroSection() {
  const { isAuthenticated } = useAuth();
  return (
    <section className="kd-hero">
      <div className="kd-intro">
        <div className="kd-overline">
          <i />
          {getAccountConnectablePlatforms().length} coding platforms
        </div>
        <h1>
          Your coding
          <br />
          progress, <em>together.</em>
        </h1>
        <p>Track solves across platforms, find your next contest and share a profile that grows with you.</p>
        <div className="kd-inline">
          <Link className="kod-btn-primary" to={isAuthenticated ? '/dashboard' : '/register'}>
            {isAuthenticated ? 'Go to dashboard' : 'Create your profile'} <ArrowRight size={18} />
          </Link>
          <a className="kod-btn-ghost" href="#product">
            Explore platforms <ChevronDown size={16} />
          </a>
        </div>
      </div>
      <HeroDashboardVisual />
    </section>
  );
}
