import { Link } from 'react-router-dom';
import { ChartNoAxesCombined, CalendarRange, BookOpenCheck, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
export function AnalyticsSection() {
  const { isAuthenticated } = useAuth();
  return (
    <section id="analytics" className="kd-block">
      <div className="kd-overline">Your workspace</div>
      <h2>Make the next session count.</h2>
      <div className="kd-tools">
        {(
          [
            [
              ChartNoAxesCombined,
              'See your progress',
              'Compare platforms, ratings and difficulty across your recorded days.',
              '/analytics',
            ],
            [
              BookOpenCheck,
              'Choose a problem',
              'Find a practice problem at your level, save notes and set a review date.',
              '/dashboard?view=practice',
            ],
            [
              CalendarRange,
              'Plan your contests',
              'Filter events by platform and export reminders to your calendar.',
              '/contest-calendar',
            ],
          ] as const
        ).map(([Icon, title, description, path]) => (
          <Link
            key={path}
            to={isAuthenticated ? path : '/login'}
            state={{
              from: {
                pathname: path.split('?')[0],
                search: path.includes('?') ? '?' + path.split('?')[1] : '',
              },
            }}
          >
            <Icon size={26} />
            <h3>
              {title} <ArrowUpRight size={17} />
            </h3>
            <p>{description}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
