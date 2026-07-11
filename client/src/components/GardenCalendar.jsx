import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sprout } from 'lucide-react';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getDayKey(dateLike) {
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getMoodColor(entries) {
  const averageMood = entries.reduce((total, entry) => total + (Number(entry.moodScore) || 0), 0) / entries.length;
  if (averageMood >= 8) return '#34d399';
  if (averageMood >= 6) return '#86efac';
  if (averageMood >= 4) return '#facc15';
  return '#2dd4bf';
}

export default function GardenCalendar({ entries = [], onSelectDay }) {
  const [displayedMonth, setDisplayedMonth] = useState(() => {
    const latestEntry = [...entries]
      .filter((entry) => getDayKey(entry.createdAt || entry.date))
      .sort((firstEntry, secondEntry) => new Date(secondEntry.createdAt || secondEntry.date) - new Date(firstEntry.createdAt || firstEntry.date))[0];
    const initialDate = latestEntry ? new Date(latestEntry.createdAt || latestEntry.date) : new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });

  const entriesByDay = useMemo(() => {
    return entries.reduce((days, entry) => {
      const dayKey = getDayKey(entry.createdAt || entry.date);
      if (!dayKey) return days;
      const currentEntries = days.get(dayKey) || [];
      currentEntries.push(entry);
      days.set(dayKey, currentEntries);
      return days;
    }, new Map());
  }, [entries]);

  const calendarCells = useMemo(() => {
    const firstWeekday = displayedMonth.getDay();
    const daysInMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 0).getDate();

    return Array.from({ length: firstWeekday + daysInMonth }, (_, index) => {
      if (index < firstWeekday) return null;
      const day = index - firstWeekday + 1;
      const date = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), day);
      const dayKey = getDayKey(date);
      return { day, dayKey, entries: entriesByDay.get(dayKey) || [] };
    });
  }, [displayedMonth, entriesByDay]);

  const changeMonth = (offset) => {
    setDisplayedMonth((currentMonth) => new Date(currentMonth.getFullYear(), currentMonth.getMonth() + offset, 1));
  };

  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(displayedMonth);

  return (
    <section className="rounded-2xl border border-emerald-500/20 bg-emerald-950/25 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.2)] backdrop-blur-md sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-200/70">Memory Seasons</p>
          <h2 className="mt-1 text-xl font-semibold text-emerald-100">{monthLabel}</h2>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            className="rounded-full border border-emerald-500/30 p-2 text-emerald-200 transition hover:bg-emerald-500/15 hover:text-white"
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => changeMonth(1)}
            className="rounded-full border border-emerald-500/30 p-2 text-emerald-200 transition hover:bg-emerald-500/15 hover:text-white"
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center sm:gap-2">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} className="pb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-100/50 sm:text-xs">
            {weekday}
          </span>
        ))}

        {calendarCells.map((cell, index) => {
          if (!cell) return <div key={`empty-${index}`} aria-hidden="true" />;

          const hasEntries = cell.entries.length > 0;
          const moodColor = hasEntries ? getMoodColor(cell.entries) : null;
          const tileContent = (
            <>
              <span>{cell.day}</span>
              {hasEntries && (
                <span className="flex items-center gap-0.5">
                  <Sprout size={14} color={moodColor} strokeWidth={2.5} />
                  {cell.entries.length > 1 && <span className="text-[9px] text-emerald-100/75">{cell.entries.length}</span>}
                </span>
              )}
            </>
          );

          return hasEntries ? (
            <button
              key={cell.dayKey}
              type="button"
              onClick={() => onSelectDay(cell.entries)}
              className="flex min-h-12 flex-col items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/10 text-xs font-semibold text-emerald-50 transition hover:scale-105 hover:bg-emerald-500/20 hover:shadow-[0_0_14px_rgba(16,185,129,0.35)] sm:min-h-14 sm:text-sm"
              aria-label={`${cell.entries.length} journal ${cell.entries.length === 1 ? 'entry' : 'entries'} on ${cell.dayKey}`}
            >
              {tileContent}
            </button>
          ) : (
            <div key={cell.dayKey} className="flex min-h-12 items-center justify-center rounded-xl border border-white/5 bg-black/10 text-xs text-emerald-100/45 sm:min-h-14 sm:text-sm">
              {cell.day}
            </div>
          );
        })}
      </div>
    </section>
  );
}
