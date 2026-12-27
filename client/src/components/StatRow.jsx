import React from 'react';

export default function StatRow({ stats = {} }) {
  const gardenDays = Number.isFinite(Number(stats?.gardenDays)) ? Number(stats.gardenDays) : 0;
  const longestStreak = Number.isFinite(Number(stats?.longestStreak))
    ? Number(stats.longestStreak)
    : 0;
  const thisMonth = Number.isFinite(Number(stats?.thisMonth)) ? Number(stats.thisMonth) : 0;

  return (
    <section
      className="mg-card-surface rounded-[20px] p-5"
      aria-label="Garden statistics"
    >
      <dl className="flex flex-col">
        <div className="pb-4">
          <dt className="type-label text-[var(--color-ink-3)]">Garden days</dt>
          <dd className="type-stat text-[var(--color-ink)] mt-1.5">{gardenDays}</dd>
        </div>

        <div className="py-4 border-t border-[var(--color-line)]">
          <dt className="type-label text-[var(--color-ink-3)]">Longest streak</dt>
          <dd className="type-stat text-[var(--color-ink)] mt-1.5 flex items-baseline gap-2.5">
            <span>{longestStreak}</span>
            {longestStreak > 0 && (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--color-persimmon)] -translate-y-1.5 shrink-0"
              />
            )}
          </dd>
        </div>

        <div className="pt-4 border-t border-[var(--color-line)]">
          <dt className="type-label text-[var(--color-ink-3)]">This month</dt>
          <dd className="type-stat text-[var(--color-ink)] mt-1.5">{thisMonth}</dd>
        </div>
      </dl>
    </section>
  );
}
