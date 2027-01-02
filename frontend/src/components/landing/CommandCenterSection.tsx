import { ChevronRight } from 'lucide-react';
import type { ContestMonthEvent } from '../../types/contestCalendarMonth';
export function CommandCenterSection({
  events,
  active,
  select,
}: {
  events: ContestMonthEvent[];
  active: string;
  select: (id: string) => void;
}) {
  return (
    <div className="kd-events" role="group" aria-label="Select a contest to preview">
      {events.map((e) => (
        <button key={e.id} aria-pressed={e.id === active} onClick={() => select(e.id)}>
          <time dateTime={e.startTimeUtc}>
            {new Date(e.startTimeUtc).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })}
          </time>
          <span>{e.title}</span>
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  );
}
