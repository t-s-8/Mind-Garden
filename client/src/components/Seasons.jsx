import React, { useMemo, useState } from 'react';
import {
  blendHex,
  formatShortDate,
  getDayKey,
  getMoodMeta,
} from '../lib/mood';
import { useTodayKey } from '../lib/useTodayKey';

const WEEKS = 13;
const DAYS_PER_WEEK = 7;

const WEEKDAYS = [
  { short: '', full: 'Sunday' },
  { short: 'M', full: 'Monday' },
  { short: '', full: 'Tuesday' },
  { short: 'W', full: 'Wednesday' },
  { short: '', full: 'Thursday' },
  { short: 'F', full: 'Friday' },
  { short: '', full: 'Saturday' },
];

const MONTH_FORMAT = new Intl.DateTimeFormat('en-GB', { month: 'short' });

function buildSummary(day) {
  if (!day || day.isFuture) return '';
  if (day.entries.length === 0) {
    return `${day.dateLabel} · No entries`;
  }
  const entryWord = day.entries.length === 1 ? 'entry' : 'entries';
  return `${day.dateLabel} · ${day.entries.length} ${entryWord} · mood ${day.avgMood}`;
}

export default function Seasons({ entries = [], onSelectDay }) {
  const [activeDay, setActiveDay] = useState(null);
  const todayKey = useTodayKey();

  const { rows, monthHeaders } = useMemo(() => {
    const dayMap = new Map();
    if (Array.isArray(entries)) {
      entries.forEach((entry) => {
        const key = getDayKey(entry.createdAt);
        if (!key) return;
        const list = dayMap.get(key) || [];
        list.push(entry);
        dayMap.set(key, list);
      });
    }

    const today = new Date(`${todayKey}T00:00:00`);
    today.setHours(0, 0, 0, 0);
    const todayTime = today.getTime();

    const endOfGrid = new Date(today);
    endOfGrid.setDate(today.getDate() + (6 - today.getDay()));

    const startOfGrid = new Date(endOfGrid);
    startOfGrid.setDate(endOfGrid.getDate() - (WEEKS * DAYS_PER_WEEK - 1));

    const columns = [];
    for (let w = 0; w < WEEKS; w += 1) {
      const colDays = [];
      for (let d = 0; d < DAYS_PER_WEEK; d += 1) {
        const cellDate = new Date(startOfGrid);
        cellDate.setDate(startOfGrid.getDate() + w * DAYS_PER_WEEK + d);
        cellDate.setHours(0, 0, 0, 0);

        const key = getDayKey(cellDate);
        const dayEntries = dayMap.get(key) || [];
        const isFuture = cellDate.getTime() > todayTime;

        let avgMood = null;
        let fill = 'var(--color-paper-2)';
        let moodLabel = null;

        if (!isFuture && dayEntries.length > 0) {
          const sum = dayEntries.reduce((acc, item) => acc + (Number(item.moodScore) || 0), 0);
          avgMood = Math.round(sum / dayEntries.length);
          const meta = getMoodMeta(avgMood);
          moodLabel = meta.label;
          fill = dayEntries.length === 1 ? blendHex(meta.swatch, meta.bg, 0.22) : meta.swatch;
        }

        colDays.push({
          key,
          date: cellDate,
          dateLabel: formatShortDate(cellDate),
          entries: dayEntries,
          avgMood,
          moodLabel,
          fill,
          isFuture,
        });
      }
      columns.push(colDays);
    }

    // Derive month labels above the first week each month appears in
    const labels = columns.map((col, idx) => {
      const refDate = col[0].date;
      const monthIndex = refDate.getMonth();
      const prevMonthIndex = idx > 0 ? columns[idx - 1][0].date.getMonth() : -1;
      if (idx === 0) {
        const nextStartsNewMonth =
          columns[1] && columns[1][0].date.getMonth() !== monthIndex;
        return nextStartsNewMonth ? '' : MONTH_FORMAT.format(refDate);
      }
      if (monthIndex !== prevMonthIndex) {
        return MONTH_FORMAT.format(refDate);
      }
      return '';
    });

    // Transpose columns (13) into 7 rows (Sun..Sat)
    const gridRows = WEEKDAYS.map((weekday, rowIdx) => ({
      weekday,
      cells: columns.map((col) => col[rowIdx]),
    }));

    return { rows: gridRows, monthHeaders: labels };
  }, [entries, todayKey]);

  const inspectionLine = activeDay
    ? buildSummary(activeDay)
    : 'Hover or focus a day to inspect';

  return (
    <section
      className="mg-card-surface rounded-[20px] p-5"
      aria-label="Seasons heatmap"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h2 className="type-label text-[var(--color-ink-3)]">Seasons</h2>
        <span className="text-[12px] text-[var(--color-ink-3)]">13 weeks</span>
      </div>

      <div className="overflow-x-auto pb-1">
        <table
          className="border-separate w-max"
          style={{ borderSpacing: '3px' }}
          onMouseLeave={() => setActiveDay(null)}
        >
          <caption className="sr-only">
            13-week daily mood heatmap. Hover, focus, or select a day to inspect entries.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-4 p-0">
                <span className="sr-only">Day</span>
              </th>
              {monthHeaders.map((label, idx) => (
                <th
                  key={idx}
                  scope="col"
                  className="relative p-0 w-[12px] h-[15px] text-left font-normal text-[11px] leading-none text-[var(--color-ink-3)]"
                >
                  {label && (
                    <span className="absolute bottom-[3px] left-0 whitespace-nowrap pointer-events-none">
                      {label}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ weekday, cells }, rowIdx) => (
              <tr key={rowIdx}>
                <th
                  scope="row"
                  className="p-0 pr-1.5 text-right font-normal text-[11px] leading-[12px] text-[var(--color-ink-3)] select-none"
                >
                  <span aria-hidden="true">{weekday.short}</span>
                  <span className="sr-only">{weekday.full}</span>
                </th>
                {cells.map((day) => {
                  if (day.isFuture) {
                    return (
                      <td key={day.key} className="p-0 w-[12px] h-[12px]">
                        <span
                          aria-hidden="true"
                          className="block w-[12px] h-[12px] rounded-[3px] bg-[var(--color-paper-2)] opacity-35"
                        />
                      </td>
                    );
                  }

                  const hasEntries = day.entries.length > 0;
                  const summary = buildSummary(day);

                  return (
                    <td key={day.key} className="p-0 w-[12px] h-[12px]">
                      <button
                        type="button"
                        title={summary}
                        aria-label={summary}
                        aria-disabled={!hasEntries}
                        onMouseEnter={() => setActiveDay(day)}
                        onFocus={() => setActiveDay(day)}
                        onBlur={() => setActiveDay((prev) => (prev?.key === day.key ? null : prev))}
                        onClick={() => {
                          if (hasEntries) {
                            onSelectDay?.(day.entries);
                          }
                        }}
                        className={`block w-[12px] h-[12px] rounded-[3px] transition-opacity ${
                          hasEntries ? 'cursor-pointer hover:opacity-80' : 'cursor-default'
                        }`}
                        style={{ backgroundColor: day.fill }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p
        className="mt-3 min-h-[18px] text-[12px] leading-[1.4] text-[var(--color-ink-2)] tabular-nums"
        aria-live="polite"
      >
        {inspectionLine}
      </p>
    </section>
  );
}
