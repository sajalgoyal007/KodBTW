import { LandingNavbar } from '../components/landing/LandingNavbar';
import { HeroSection } from '../components/landing/HeroSection';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';
import { AnalyticsSection } from '../components/landing/AnalyticsSection';
import { DeveloperIdentitySection } from '../components/landing/DeveloperIdentitySection';
import '../styles/landing.css';

export function LandingPage() {
  return (
    <div className="kod-landing">
      <a className="kod-skip" href="#main-content">
        Skip to content
      </a>
      <LandingNavbar />
      <main id="main-content" tabIndex={-1}>
        <HeroSection />
        <ProductShowcaseSection />
        <AnalyticsSection />
        <DeveloperIdentitySection />
      </main>
      <footer>
        <b>KodBTW © {new Date().getFullYear()}</b>
        <a href="#main-content">Back to top ↑</a>
        <a href="https://github.com/sajalgoyal007/KodBTW" target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
      </footer>
    </div>
  );
}
