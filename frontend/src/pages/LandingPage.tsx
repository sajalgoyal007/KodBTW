import React, { useState, useEffect, useRef } from 'react';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { HeroSection } from '../components/landing/HeroSection';
import { TrustStrip } from '../components/landing/TrustStrip';
import { ProblemSection } from '../components/landing/ProblemSection';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';
import { AnalyticsSection } from '../components/landing/AnalyticsSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { DeveloperIdentitySection } from '../components/landing/DeveloperIdentitySection';
import { CommandCenterSection } from '../components/landing/CommandCenterSection';
import { MetricsSection } from '../components/landing/MetricsSection';
import { UseCasesSection } from '../components/landing/UseCasesSection';
import { CtaSection } from '../components/landing/CtaSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import '../styles/landing.css';

function InteractiveHero({ spotlight }: { spotlight: React.RefObject<HTMLDivElement> }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const motion = window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)');
    const light = spotlight.current;
    let frame = 0;

    function move(event: MouseEvent) {
      if (!motion.matches) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { clientX: x, clientY: y } = event;
        if (light) {
          light.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
          light.style.opacity = '1';
        }
        setOffset({ x: 2 * x / window.innerWidth - 1, y: 2 * y / window.innerHeight - 1 });
      });
    }

    function reset() {
      cancelAnimationFrame(frame);
      if (light) light.style.opacity = '0';
      setOffset({ x: 0, y: 0 });
    }

    window.addEventListener('mousemove', move, { passive: true });
    motion.addEventListener('change', reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('mousemove', move);
      motion.removeEventListener('change', reset);
    };
  }, [spotlight]);

  return <HeroSection pointerOffset={offset} />;
}

export const LandingPage: React.FC = () => {
  const spotlight = useRef<HTMLDivElement>(null);

  return (
    <div className="kod-landing">
      {/* Background Atmosphere & Technical Grid */}
      <div className="kod-atmosphere" aria-hidden="true">
        <div className="kod-grid-lines" />
        <div className="kod-glow-orb kod-glow-orb-primary" />
        <div className="kod-glow-orb kod-glow-orb-secondary" />
        <div className="kod-glow-orb kod-glow-orb-tertiary" />
        <div ref={spotlight} className="kod-cursor-spotlight" />
      </div>

      {/* Main Content Flow */}
      <div className="kod-content">
        <a className="kod-skip" href="#main-content">Skip to content</a>
        <LandingNavbar />
        <main id="main-content" tabIndex={-1}>
          <InteractiveHero spotlight={spotlight} />
          <TrustStrip />
          <ProblemSection />
          <ProductShowcaseSection />
          <AnalyticsSection />
          <HowItWorksSection />
          <DeveloperIdentitySection />
          <CommandCenterSection />
          <MetricsSection />
          <UseCasesSection />
          <CtaSection />
        </main>
        <LandingFooter />
      </div>
    </div>
  );
};
