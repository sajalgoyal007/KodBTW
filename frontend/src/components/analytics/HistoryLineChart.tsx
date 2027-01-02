import { useState, useRef, useEffect } from 'react';
import { splitObservedSegments, getDatePositionRatio, type DatedValue } from '../../utils/historyChart';
export type HistoryChartSeries = { name: string; color: string; points: DatedValue[] };
const label = (s: string, short = false) =>
  new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: short ? undefined : 'numeric',
    timeZone: 'UTC',
  });
export function HistoryLineChart({
  series,
  breakdown = [],
}: {
  series: HistoryChartSeries[];
  breakdown?: HistoryChartSeries[];
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [width, resize] = useState(600);
  const [active, select] = useState<string>();
  useEffect(() => {
    const observer = new ResizeObserver((entries) => resize(entries[0].contentRect.width));
    if (holder.current) observer.observe(holder.current);
    return () => observer.disconnect();
  }, []);
  const values = series.flatMap((s) => s.points.filter((p) => p.value != null));
  const dates = [...new Set(values.map((p) => p.date))].sort();
  const current = active && dates.includes(active) ? active : dates[dates.length - 1];
  const at = (s: HistoryChartSeries) => s.points.find((p) => p.date === current)?.value;
  const min = Math.min(...values.map((p) => p.value!)),
    max = Math.max(...values.map((p) => p.value!));
  const step = Math.max(1, Math.ceil((max - min) / 4));
  const low = Math.max(Math.min(0, min), min - Math.floor((4 * step - (max - min)) / 2));
  const domain = { startDate: dates[0], endDate: dates[dates.length - 1] };
  const left = 16 + Math.max(4, (low + 4 * step).toLocaleString().length) * 7;
  const x = (date: string) => left + (width - left - 10) * (getDatePositionRatio(date, domain) ?? 0);
  const y = (n: number) => 180 - (160 * (n - low)) / (4 * step);
  const rows = (breakdown.some((s) => at(s) != null) ? breakdown : series).filter((s) => at(s) != null);
  const scale = Math.max(1, ...rows.map((s) => Math.abs(at(s)!)));
  const inspect: React.PointerEventHandler<SVGSVGElement> = (e) => {
    const pos = e.clientX - e.currentTarget.getBoundingClientRect().left;
    select(dates.reduce((a, b) => (Math.abs(pos - x(a)) < Math.abs(pos - x(b)) ? a : b)));
  };
  const legend = (
    <div className="st-legend" aria-live="polite">
      <time>{current && label(current)}</time>
      {series.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} />
          {s.name} <b>{at(s)?.toLocaleString() ?? '—'}</b>
        </span>
      ))}
    </div>
  );
  return (
    <div ref={holder} className="st-chart">
      {!dates.length ? (
        <p>No recorded values in this range. Try a longer range or sync a coding profile.</p>
      ) : dates.length === 1 ? (
        <>
          {legend}
          {rows.map((s) => (
            <div className="st-bar" key={s.name}>
              <span>{s.name}</span>
              <div>
                <i style={{ background: s.color, width: (Math.abs(at(s)!) / scale) * 100 + '%' }} />
              </div>
              <b>{at(s)?.toLocaleString()}</b>
            </div>
          ))}
          <small>
            One recorded day. A trend appears after another day of data. Only consecutive days are joined.
          </small>
        </>
      ) : (
        <>
          {legend}
          <svg
            width="100%"
            height="220"
            role="slider"
            aria-label="Recorded day"
            tabIndex={0}
            aria-valuemin={1}
            aria-valuemax={dates.length}
            aria-valuenow={dates.indexOf(current) + 1}
            aria-valuetext={label(current)}
            onKeyDown={(e) => {
              const id = dates.indexOf(current);
              const idx = (
                {
                  Home: 0,
                  End: dates.length - 1,
                  ArrowRight: id + 1,
                  ArrowLeft: id - 1,
                  ArrowUp: id + 1,
                  ArrowDown: id - 1,
                } as Record<string, number>
              )[e.key];
              if (idx != null) {
                e.preventDefault();
                select(dates[Math.min(dates.length - 1, Math.max(0, idx))]);
              }
            }}
            onPointerMove={inspect}
            onPointerDown={inspect}
          >
            {[0, 1, 2, 3, 4].map((i) => {
              const n = low + i * step;
              return (
                <g key={n}>
                  <line x1={left} x2={width - 10} y1={y(n)} y2={y(n)} stroke="var(--color-border-subtle)" />
                  <text x={left - 10} y={y(n) + 4} textAnchor="end">
                    {n.toLocaleString()}
                  </text>
                </g>
              );
            })}
            {dates.map(
              (date, i) =>
                (i === 0 ||
                  i === dates.length - 1 ||
                  (width > 450 &&
                    i === Math.floor(dates.length / 2) &&
                    x(date) > left + 90 &&
                    x(date) < width - 100)) && (
                  <text
                    key={date}
                    x={x(date)}
                    y={210}
                    textAnchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'}
                  >
                    {label(date, true)}
                  </text>
                ),
            )}
            <line
              x1={x(current)}
              x2={x(current)}
              y1="12"
              y2="186"
              stroke="currentColor"
              strokeDasharray="3 5"
            />
            {series.map((s) => (
              <g key={s.name} fill={s.color}>
                {splitObservedSegments(s.points).map((seg) => (
                  <g key={seg[0].date}>
                    <polyline
                      fill="none"
                      stroke={s.color}
                      strokeWidth={3}
                      strokeLinejoin="round"
                      points={seg.map((p) => x(p.date) + ',' + y(p.value!)).join(' ')}
                    />
                    {seg.map(
                      (p) =>
                        (seg.length < 36 || p.date === current) && (
                          <circle
                            key={p.date}
                            cx={x(p.date)}
                            cy={y(p.value!)}
                            r={p.date === current ? 6 : 4}
                            stroke="var(--color-bg-card)"
                            strokeWidth="1.5"
                          />
                        ),
                    )}
                  </g>
                ))}
              </g>
            ))}
          </svg>
          <small>
            Drag or use arrow keys to inspect days. Gaps indicate missing observations. Platform coverage may
            vary.
          </small>
        </>
      )}
    </div>
  );
}
