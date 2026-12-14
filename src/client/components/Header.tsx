import { format } from 'date-fns';
import type { Weather } from '../../shared/types';
import { formatClock, type View } from '../lib/dates';
import { WeatherIcon } from './WeatherIcon';

interface HeaderProps {
  now: Date;
  weather: Weather | null;
  view: View;
  period: string;
  isCurrentPeriod: boolean;
  onViewChange: (v: View) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  /** Small screen: shorter date, smaller weather, and the view switch moves to the footer. */
  compact: boolean;
  /** Hide the period navigation (the to-do list is showing instead). */
  navHidden?: boolean;
}

const VIEWS = [
  ['week', 'Week'],
  ['day', 'Day'],
  ['month', 'Month'],
] as const;

export function Header(p: HeaderProps) {
  const clock = formatClock(p.now);
  return (
    <header className="header">
      <div className="header-now">
        <div className="clock">
          {clock.time}
          <span className="clock-period">{clock.period}</span>
        </div>
        <div className="header-date">{format(p.now, p.compact ? 'EEE, MMM d' : 'EEEE, MMMM d')}</div>
      </div>

      <nav className={`header-nav${p.navHidden ? ' is-hidden' : ''}`} aria-label="Calendar navigation" aria-hidden={p.navHidden || undefined}>
        <button type="button" className="icon-button" onClick={p.onPrev} aria-label={`Previous ${p.view}`}>
          <Chevron dir="left" />
        </button>
        <div className="period">{p.period}</div>
        <button type="button" className="icon-button" onClick={p.onNext} aria-label={`Next ${p.view}`}>
          <Chevron dir="right" />
        </button>
        <button type="button" className="text-button" onClick={p.onToday} disabled={p.isCurrentPeriod}>
          Today
        </button>
        {!p.compact && <ViewSwitch view={p.view} onChange={p.onViewChange} />}
      </nav>

      <div className="header-weather">
        {p.weather ? (
          <>
            <WeatherIcon code={p.weather.weatherCode} isDay={p.weather.isDay} size={p.compact ? 40 : 72} />
            <div>
              <div className="temp">{p.weather.temperature}°</div>
              <div className="weather-detail">
                <span className="weather-desc">{p.weather.description}</span>
                {p.weather.high !== null && p.weather.low !== null && (
                  <span className="hilo">
                    {p.weather.high}° / {p.weather.low}°
                  </span>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </header>
  );
}

interface ViewSwitchProps {
  view: View;
  onChange: (v: View) => void;
  /** Small screens add a To do tab here, since the list no longer fits beside the calendar. */
  todo?: { active: boolean; open: number; onSelect: () => void };
}

export function ViewSwitch({ view, onChange, todo }: ViewSwitchProps) {
  return (
    <div className="segmented" role="group" aria-label="View">
      {VIEWS.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={view === v && !todo?.active} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
      {todo && (
        <button type="button" aria-pressed={todo.active} onClick={todo.onSelect}>
          To do
          {todo.open > 0 && <span className="tab-count">{todo.open}</span>}
        </button>
      )}
    </div>
  );
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}
