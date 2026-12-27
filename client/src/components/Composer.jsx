import { useEffect, useId, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import MoodPicker from './MoodPicker';
import { formatRelativeTime } from '../lib/mood';
import { useVoiceInput } from '../lib/voice';

export default function Composer({
  text,
  setText,
  mood,
  setMood,
  onSubmit,
  loading = false,
  error = '',
  lastSavedAt = null,
  justSaved = false,
  savedSummary = '',
  onViewGarden,
}) {
  const textareaId = useId();
  const textareaRef = useRef(null);
  const [, setClockTick] = useState(0);

  const {
    supported,
    isListening,
    error: voiceError,
    clearError: clearVoiceError,
    toggle: toggleVoice,
    cancel: cancelVoice,
  } = useVoiceInput({
    value: text,
    onChange: (nextValue) => {
      setText?.(nextValue);
    },
  });

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 120), 320);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > 320 ? 'auto' : 'hidden';
  }, [text]);

  useEffect(() => {
    if (!lastSavedAt) return undefined;
    const timer = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [lastSavedAt]);

  const activeError = error || voiceError || '';
  const canSubmit = !loading && Boolean(String(text || '').trim());
  const lastSavedLabel = lastSavedAt ? formatRelativeTime(lastSavedAt) : '';

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    cancelVoice();
    onSubmit?.(event);
  };

  const handleKeyDown = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      if (canSubmit) {
        cancelVoice();
        onSubmit?.(event);
      }
    }
  };

  const handleChange = (event) => {
    cancelVoice();
    if (voiceError) clearVoiceError();
    setText?.(event.target.value);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-[640px]" noValidate>
      <div
        className="w-full rounded-[20px] border bg-[var(--color-card)] p-6 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-150 ease-[var(--ease-state)] focus-within:outline-2 focus-within:outline-solid focus-within:outline-offset-2"
        style={{
          borderColor: activeError ? 'var(--color-persimmon)' : 'var(--color-line)',
          outlineColor: 'color-mix(in srgb, var(--color-persimmon) 40%, transparent)',
        }}
      >
        <label
          htmlFor={textareaId}
          className="type-label mb-3 block text-[var(--color-ink-3)]"
        >
          Today&apos;s entry
        </label>

        <textarea
          ref={textareaRef}
          id={textareaId}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={loading}
          rows={4}
          placeholder="What did you do first this morning?"
          className="block min-h-[120px] w-full resize-none border-0 bg-transparent text-[16px] leading-[1.55] text-[var(--color-ink)] placeholder:text-[var(--color-ink-3)] focus:outline-none focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70 sm:text-[17px]"
        />

        <div className="my-5 border-t border-[var(--color-line)]" />

        <div className="flex flex-wrap items-center gap-3 min-[520px]:flex-nowrap">
          <div className="min-w-0 flex-1 min-[520px]:flex-initial">
            <MoodPicker value={mood} onChange={setMood} disabled={loading} />
          </div>

          <div className="hidden min-[520px]:block min-[520px]:flex-1" />

          <div className="max-[519px]:contents min-[520px]:flex min-[520px]:shrink-0 min-[520px]:items-center min-[520px]:gap-2">
            <button
              type="button"
              onClick={toggleVoice}
              disabled={!supported || loading}
              aria-label="Dictate entry"
              aria-pressed={isListening}
              title={
                !supported
                  ? 'Voice dictation is not supported in this browser'
                  : isListening
                    ? 'Stop dictation'
                    : 'Dictate entry'
              }
              style={
                isListening
                  ? {
                      backgroundColor: 'color-mix(in srgb, var(--color-persimmon) 12%, transparent)',
                      color: 'var(--color-persimmon)',
                    }
                  : undefined
              }
              className="relative inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-[var(--color-ink-2)] transition-[background-color,color] duration-150 ease-[var(--ease-state)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-45 sm:h-9 sm:w-9 sm:min-h-0 sm:min-w-0"
            >
              {supported ? (
                <Mic className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <MicOff className="h-[18px] w-[18px]" strokeWidth={1.5} aria-hidden="true" />
              )}
              {isListening && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--color-persimmon)]"
                />
              )}
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex min-h-[44px] w-full shrink-0 cursor-pointer items-center justify-center rounded-[14px] bg-[var(--color-moss)] px-4 font-medium text-[var(--color-card)] text-[15px] leading-none transition-colors duration-150 ease-[var(--ease-state)] hover:bg-[var(--color-moss-hover)] disabled:cursor-not-allowed disabled:opacity-50 min-[520px]:w-auto"
            >
              Plant
            </button>
          </div>
        </div>

        <div
          aria-live="polite"
          className="mt-3 min-h-[19px] text-right text-[13px] leading-[1.45] text-[var(--color-ink-3)]"
        >
          {loading ? (
            <span>Planting…</span>
          ) : justSaved ? (
            <span>
              {savedSummary || 'Saved to your garden.'}{' '}
              {onViewGarden && (
                <button
                  type="button"
                  onClick={onViewGarden}
                  style={{
                    textDecorationColor: 'color-mix(in srgb, var(--color-moss) 40%, transparent)',
                  }}
                  className="cursor-pointer font-medium text-[var(--color-moss)] underline underline-offset-2 transition-colors hover:text-[var(--color-moss-hover)]"
                >
                  View it
                </button>
              )}
            </span>
          ) : lastSavedLabel ? (
            <span>{lastSavedLabel}</span>
          ) : (
            <span>Mood is refined from your words on save.</span>
          )}
        </div>
      </div>

      {activeError && (
        <p
          role="alert"
          className="mt-2.5 text-[14px] leading-[1.4] text-[var(--color-persimmon)]"
        >
          {activeError}
        </p>
      )}
    </form>
  );
}
