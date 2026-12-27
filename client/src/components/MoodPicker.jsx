import { useRef } from 'react';
import { MOOD_BUCKETS, MOOD_ORDER } from '../lib/mood';

const MOOD_TOKEN_VARS = {
  radiant: { bg: 'var(--color-radiant-bg)', ink: 'var(--color-radiant-ink)' },
  steady: { bg: 'var(--color-steady-bg)', ink: 'var(--color-steady-ink)' },
  tender: { bg: 'var(--color-tender-bg)', ink: 'var(--color-tender-ink)' },
  heavy: { bg: 'var(--color-heavy-bg)', ink: 'var(--color-heavy-ink)' },
};

export default function MoodPicker({ value = null, onChange, disabled = false }) {
  const buttonRefs = useRef([]);

  const handleKeyDown = (event, index) => {
    if (disabled) return;

    let nextIndex = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % MOOD_ORDER.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + MOOD_ORDER.length) % MOOD_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = MOOD_ORDER.length - 1;
    }

    if (nextIndex === -1) return;

    event.preventDefault();
    const nextId = MOOD_ORDER[nextIndex];
    onChange?.(nextId);
    buttonRefs.current[nextIndex]?.focus();
  };

  const hasValidSelection = MOOD_ORDER.includes(value);

  return (
    <div
      role="radiogroup"
      aria-label="How today feels"
      className="flex flex-wrap items-center gap-1.5"
    >
      {MOOD_ORDER.map((id, index) => {
        const bucket = MOOD_BUCKETS[id];
        const tokens = MOOD_TOKEN_VARS[id];
        const selected = value === id;
        const isTabTarget = selected || (!hasValidSelection && index === 0);

        return (
          <button
            key={id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            tabIndex={isTabTarget ? 0 : -1}
            onClick={() => {
              if (!disabled) onChange?.(id);
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            style={
              selected
                ? {
                    backgroundColor: tokens.bg,
                    color: tokens.ink,
                    borderColor: 'var(--color-ink)',
                  }
                : {
                    backgroundColor: 'transparent',
                    color: 'var(--color-ink-2)',
                    borderColor: 'var(--color-line)',
                  }
            }
            className="type-label inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 transition-[background-color,border-color,color] duration-150 ease-[var(--ease-state)] hover:border-[var(--color-line-strong)] disabled:cursor-not-allowed disabled:opacity-60 md:min-h-[32px]"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: tokens.ink }}
            />
            <span>{bucket.label}</span>
          </button>
        );
      })}
    </div>
  );
}
