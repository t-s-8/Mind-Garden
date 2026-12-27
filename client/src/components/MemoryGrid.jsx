import React, { useEffect, useState } from 'react';
import MemoryCard from './MemoryCard';

const SKELETON_RATIOS = ['3 / 4', '1 / 1', '4 / 5', '3 / 4', '4 / 5', '1 / 1', '3 / 4', '4 / 5'];

export default function MemoryGrid({
  entries = [],
  loading = false,
  onSelect,
  thumbnails = null,
  emptyMessage = 'No memories yet.',
}) {
  const [entranceDone, setEntranceDone] = useState(false);
  const count = Array.isArray(entries) ? entries.length : 0;

  useEffect(() => {
    if (loading || count === 0 || entranceDone) return undefined;
    const duration = Math.min(count, 12) * 40 + 400;
    const timer = window.setTimeout(() => {
      setEntranceDone(true);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [loading, count, entranceDone]);

  if (loading) {
    return (
      <div className="mg-masonry" aria-busy="true" aria-label="Loading memories">
        {SKELETON_RATIOS.map((ratio, idx) => (
          <div key={idx} className="mg-masonry-item">
            <div className="rounded-[20px] bg-[var(--color-card)] border border-[var(--color-line)] shadow-[var(--shadow-card)] overflow-hidden">
              <div className="w-full mg-skeleton" style={{ aspectRatio: ratio }} />
              <div className="p-4">
                <div className="h-2.5 w-16 rounded-full mg-skeleton" />
                <div className="h-4 w-11/12 rounded-full mg-skeleton mt-3" />
                <div className="h-4 w-2/3 rounded-full mg-skeleton mt-2" />
                <div className="h-3 w-24 rounded-full mg-skeleton mt-4" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (count === 0) {
    return (
      <div className="py-10">
        <p className="type-body text-[var(--color-ink-2)]">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="mg-masonry">
      {entries.map((entry, index) => (
        <div key={entry.id} className="mg-masonry-item">
          <MemoryCard
            entry={entry}
            index={index}
            animate={!entranceDone}
            thumbnailUrl={thumbnails?.[entry.id] ?? null}
            onSelect={onSelect}
          />
        </div>
      ))}
    </div>
  );
}
