import React, { useEffect, useState } from 'react';
import {
  CARD_NOISE_URI,
  formatShortDate,
  getCardAspectRatio,
  getCardGradient,
  getMoodMeta,
} from '../lib/mood';

function readCachedThumbnail(id) {
  if (!id || typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(`mg-thumb-v1:${id}`) || null;
  } catch {
    return null;
  }
}

export default function MemoryCard({
  entry,
  onSelect,
  thumbnailUrl = null,
  index = 0,
  animate = false,
}) {
  const entryId = entry?.id;
  const [liveThumb, setLiveThumb] = useState({ id: null, url: null });

  useEffect(() => {
    if (!entryId || typeof window === 'undefined') return undefined;

    const handleThumbReady = (event) => {
      if (event?.detail?.id === entryId) {
        const nextUrl = event.detail.url || readCachedThumbnail(entryId);
        if (nextUrl) {
          setLiveThumb({ id: entryId, url: nextUrl });
        }
      }
    };

    window.addEventListener('mg-thumbnail-ready', handleThumbReady);
    return () => {
      window.removeEventListener('mg-thumbnail-ready', handleThumbReady);
    };
  }, [entryId]);

  if (!entry) return null;

  const resolvedThumb =
    thumbnailUrl ||
    (liveThumb.id === entryId ? liveThumb.url : null) ||
    readCachedThumbnail(entryId);

  const mood = getMoodMeta(entry.moodScore);
  const aspectRatio = getCardAspectRatio(entry.id);
  const gradient = getCardGradient(entry);
  const dateLabel = formatShortDate(entry.createdAt);
  const cleanExcerpt = (entry.text || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const ariaLabel = `${dateLabel}, ${mood.label} mood${cleanExcerpt ? `, ${cleanExcerpt}` : ''}`;

  return (
    <button
      type="button"
      onClick={() => onSelect?.(entry)}
      aria-label={ariaLabel}
      className={`mg-memory-card w-full text-left overflow-hidden block cursor-pointer${
        animate ? ' mg-enter' : ''
      }`}
      style={
        animate
          ? { animationDelay: `${Math.min(index, 11) * 40}ms` }
          : undefined
      }
    >
      <div
        className="relative w-full overflow-hidden"
        style={{ aspectRatio, backgroundImage: gradient }}
      >
        {resolvedThumb ? (
          <img
            src={resolvedThumb}
            alt=""
            className="h-full w-full object-contain block"
            loading="lazy"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: CARD_NOISE_URI,
              backgroundRepeat: 'repeat',
              backgroundSize: '120px 120px',
            }}
          />
        )}
      </div>

      <div className="p-4">
        <div className="type-label text-[var(--color-ink-3)]">{dateLabel}</div>
        <p className="font-[var(--font-display)] text-[17px] leading-[1.35] text-[var(--color-ink)] line-clamp-2 mt-2">
          {entry.text}
        </p>
        <div className="mt-3 flex items-center gap-2 text-[13px] text-[var(--color-ink-2)]">
          <span
            aria-hidden="true"
            className="h-[6px] w-[6px] rounded-full shrink-0"
            style={{ backgroundColor: mood.ink }}
          />
          <span className="truncate">{entry.persona}</span>
        </div>
      </div>
    </button>
  );
}
