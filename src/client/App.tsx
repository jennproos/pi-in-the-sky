import { format, isSameDay, isSameMonth, isSameWeek } from 'date-fns';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { ClientSettings } from '../shared/types';
import { AgendaView } from './components/AgendaView';
import { DayView } from './components/DayView';
import { Header, ViewSwitch } from './components/Header';
import { MonthView } from './components/MonthView';
import { RefreshStatus } from './components/RefreshStatus';
import { ThemePicker } from './components/ThemePicker';
import { TodoPanel } from './components/TodoPanel';
import { WeekView } from './components/WeekView';
import { useCompact } from './hooks/useCompact';
import { useDisplay } from './hooks/useDisplay';
import { useEvents } from './hooks/useEvents';
import { useIdleReset } from './hooks/useIdleReset';
import { useNow } from './hooks/useNow';
import { useReloadOnDeploy } from './hooks/useReloadOnDeploy';
import { useSettings } from './hooks/useSettings';
import { useSwipe } from './hooks/useSwipe';
import { useTodos } from './hooks/useTodos';
import { useWeather } from './hooks/useWeather';
import { dayKey, eventsForDay, fetchRange, parseDateKey, periodLabel, step, weekDays, type View } from './lib/dates';

/** Return to this week after this long without a touch. */
const IDLE_RESET_MS = 3 * 60_000;

const initialParams = new URLSearchParams(window.location.search);

export function App() {
  const settings = useSettings();
  if (!settings) return <div className="loading">Connecting to the calendar server…</div>;
  return <Calendar settings={settings} />;
}

function Calendar({ settings }: { settings: ClientSettings }) {
  const now = useNow();
  const compact = useCompact();
  const weather = useWeather();
  const todos = useTodos();
  const [pickingTheme, setPickingTheme] = useState(false);
  /** Small screens show the calendar or the to-do list, not both. */
  const [pane, setPane] = useState<'calendar' | 'todo'>('calendar');
  const showTodo = compact && pane === 'todo';
  const display = useDisplay(settings, now, pickingTheme);
  const closeThemePicker = useCallback(() => setPickingTheme(false), []);
  useReloadOnDeploy();
  /** Bumped by the idle reset to put the to-do panel back to its default state. */
  const [resetCount, setResetCount] = useState(0);
  // Optional ?view=day|month&date=2026-11-21 for development and screenshots.
  const [view, setView] = useState<View>(() => {
    const v = initialParams.get('view');
    return v === 'day' || v === 'month' ? v : 'week';
  });
  const [anchor, setAnchor] = useState(() => {
    const d = initialParams.get('date');
    return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? parseDateKey(d) : new Date();
  });
  /** Direction of the last navigation, for the slide-in animation. */
  const [motion, setMotion] = useState<'next' | 'prev' | 'none'>('none');
  const ws = settings.weekStartsOn;

  const isCurrentPeriod =
    view === 'week'
      ? isSameWeek(anchor, now, { weekStartsOn: ws })
      : view === 'month'
        ? isSameMonth(anchor, now)
        : isSameDay(anchor, now);

  const range = useMemo(() => fetchRange(view, anchor, ws), [view, anchor, ws]);
  const events = useEvents(range.start, range.end, settings.refreshMinutes * 60_000);
  const days = useMemo(() => weekDays(anchor, ws), [anchor, ws]);
  const rawEvents = events.data?.events;
  const allEvents = useMemo(
    () => (rawEvents ?? []).map((e) => ({ ...e, color: display.feedColors.get(e.feed) ?? e.color })),
    [rawEvents, display.feedColors],
  );

  const go = useCallback(
    (dir: 1 | -1) => {
      setMotion(dir === 1 ? 'next' : 'prev');
      setAnchor((a) => step(view, a, dir));
    },
    [view],
  );

  const goToday = useCallback(() => {
    setMotion('none');
    setAnchor(new Date());
  }, []);

  const openDay = useCallback((day: Date) => {
    setMotion('none');
    setPane('calendar');
    setAnchor(day);
    setView('day');
  }, []);

  const changeView = useCallback((v: View) => {
    setMotion('none');
    setPane('calendar');
    setView(v);
  }, []);

  useIdleReset(
    IDLE_RESET_MS,
    () => {
      setMotion('none');
      setView('week');
      setAnchor(new Date());
      setResetCount((n) => n + 1);
      setPickingTheme(false);
      setPane('calendar');
    },
    dayKey(now),
  );

  // Reload once a night: picks up new builds and keeps a long-running kiosk tab lean.
  useEffect(() => {
    if (now.getHours() === 3 && now.getMinutes() === 0) window.location.reload();
  }, [now]);

  const openTodos = todos.todos.filter((t) => !t.done).length;
  const swipe = useSwipe((dir) => go(dir === 'left' ? 1 : -1));
  const periodKey =
    view === 'week' ? `w${dayKey(days[0]!)}` : view === 'month' ? `m${format(anchor, 'yyyy-MM')}` : `d${dayKey(anchor)}`;

  return (
    <div className={`app${compact ? ' is-compact' : ''}`}>
      <Header
        now={now}
        weather={weather}
        view={view}
        period={periodLabel(view, anchor, ws, compact)}
        isCurrentPeriod={isCurrentPeriod}
        onViewChange={changeView}
        onPrev={() => go(-1)}
        onNext={() => go(1)}
        onToday={goToday}
        compact={compact}
        navHidden={showTodo}
      />
      <main className="main">
        <div className={`calendar-area${showTodo ? ' is-hidden' : ''}`} {...swipe}>
          <div key={periodKey} className={`period-body slide-${motion}`}>
            {view === 'week' && compact ? (
              <AgendaView days={days} now={now} events={allEvents} onOpenDay={openDay} />
            ) : view === 'week' ? (
              <WeekView days={days} now={now} events={allEvents} onOpenDay={openDay} />
            ) : view === 'month' ? (
              <MonthView anchor={anchor} now={now} events={allEvents} weekStartsOn={ws} onOpenDay={openDay} compact={compact} />
            ) : (
              <DayView
                day={anchor}
                now={now}
                events={eventsForDay(allEvents, anchor)}
                startHour={settings.dayStartHour}
                endHour={settings.dayEndHour}
              />
            )}
          </div>
        </div>
        <TodoPanel
          key={resetCount}
          people={display.people}
          state={todos}
          keyboard="onscreen"
          className={compact && !showTodo ? 'is-hidden' : ''}
        />
      </main>
      <footer className="footer">
        {compact && (
          <ViewSwitch
            view={view}
            onChange={changeView}
            todo={{ active: showTodo, open: openTodos, onSelect: () => setPane('todo') }}
          />
        )}
        <ul className="legend">
          {settings.feeds.map((f) => (
            <li
              key={f.name}
              className={events.failedFeeds.some((x) => x.name === f.name) ? 'is-failed' : undefined}
              style={{ '--feed': display.feedColors.get(f.name) } as CSSProperties}
            >
              <span className="swatch" />
              {f.name}
            </li>
          ))}
        </ul>
        <div className="footer-end">
          <RefreshStatus
            now={now}
            error={events.error}
            lastSuccess={events.lastSuccess}
            failedFeeds={events.failedFeeds}
            onRetry={events.refresh}
          />
          <button type="button" className="icon-button" onClick={() => setPickingTheme(true)} aria-label="Theme">
            <PaletteIcon />
          </button>
        </div>
      </footer>
      {pickingTheme && (
        <ThemePicker
          prefs={display.prefs}
          nightHours={settings.nightHours}
          feedOverrides={settings.feeds.map((f) => f.color)}
          isNight={display.isNight}
          error={display.error}
          onChange={display.change}
          onClose={closeThemePicker}
        />
      )}
    </div>
  );
}

function PaletteIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.8-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z" />
      <circle cx="7.5" cy="11" r="1.2" fill="currentColor" />
      <circle cx="10.5" cy="7" r="1.2" fill="currentColor" />
      <circle cx="15.5" cy="7.5" r="1.2" fill="currentColor" />
    </svg>
  );
}
