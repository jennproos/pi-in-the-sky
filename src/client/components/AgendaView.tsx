import { format, isBefore, isSameDay, startOfDay } from 'date-fns';
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { CalendarEvent } from '../../shared/types';
import { dayKey, eventEnd, eventsForDay, timeLabel } from '../lib/dates';

interface Props {
  days: Date[];
  now: Date;
  events: CalendarEvent[];
  onOpenDay: (day: Date) => void;
}

/**
 * The week as a list of days, for small screens where seven columns don't fit.
 * Scrolls by finger; opens with today at the top.
 */
export function AgendaView({ days, now, events, onOpenDay }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const today = startOfDay(now);
  const todayKey = dayKey(today);

  useLayoutEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('.agenda-day.is-today');
    if (list) list.scrollTop = row ? row.offsetTop : 0;
    // Only when the week or the day changes, not on every refresh.
  }, [days, todayKey]);

  return (
    <div className="agenda" ref={listRef}>
      {days.map((day) => {
        const items = eventsForDay(events, day);
        const isToday = isSameDay(day, now);
        return (
          <button
            key={dayKey(day)}
            type="button"
            className={`agenda-day${isToday ? ' is-today' : ''}${isBefore(day, today) ? ' is-past' : ''}`}
            onClick={() => onOpenDay(day)}
            aria-label={`Open ${format(day, 'EEEE, MMMM d')}`}
          >
            <span className="agenda-date">
              <span className="agenda-name">{format(day, 'EEE')}</span>
              <span className="agenda-num">{format(day, 'd')}</span>
            </span>
            <span className="agenda-items">
              {items.map((e) => (
                <span
                  key={e.id}
                  className={`agenda-item${e.allDay ? ' is-allday' : ''}${eventEnd(e) <= now ? ' is-done' : ''}`}
                  style={{ '--feed': e.color } as CSSProperties}
                >
                  {!e.allDay && <span className="agenda-time">{timeLabel(e, day, true)}</span>}
                  <span className="agenda-title">{e.title}</span>
                </span>
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
