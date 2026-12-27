import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { formatLongDate, getMoodMeta } from '../lib/mood';

function getFocusableElements(container) {
  if (!container) return [];
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');
  return Array.from(container.querySelectorAll(selector)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
}

function formatEntryTime(dateLike) {
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function EntrySheet({
  entry = null,
  entries = null,
  isOpen,
  onClose,
  onGoToTree,
}) {
  const entryList = Array.isArray(entries) && entries.length > 0
    ? entries
    : entry
      ? [entry]
      : [];

  const open = isOpen ?? entryList.length > 0;
  const [selectedId, setSelectedId] = useState(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const dialogRef = useRef(null);
  const scrollRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const touchStartYRef = useRef(null);
  const dragOffsetRef = useRef(0);

  const titleId = useId();

  const handleClose = () => {
    setSelectedId(null);
    setDragOffset(0);
    setDragging(false);
    onClose?.();
  };

  useEffect(() => {
    onCloseRef.current = handleClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus();
      }
    };
  }, [open]);

  if (!open || entryList.length === 0) return null;

  const activeEntry =
    entryList.find((item) => item.id === selectedId) || entryList[0];
  const mood = getMoodMeta(activeEntry.moodScore);
  const dateLabel = formatLongDate(activeEntry.createdAt);

  const isMobileViewport = () =>
    typeof window !== 'undefined' && window.innerWidth < 640;

  const handleTouchStart = (event, fromHandle = false) => {
    if (!isMobileViewport()) return;
    if (!fromHandle && scrollRef.current && scrollRef.current.scrollTop > 0) {
      touchStartYRef.current = null;
      return;
    }
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
    dragOffsetRef.current = 0;
  };

  const handleTouchMove = (event) => {
    if (touchStartYRef.current === null) return;
    const currentY = event.touches[0]?.clientY ?? touchStartYRef.current;
    const delta = currentY - touchStartYRef.current;
    if (delta > 0) {
      dragOffsetRef.current = delta;
      if (!dragging) setDragging(true);
      setDragOffset(delta);
    } else if (dragOffsetRef.current > 0) {
      dragOffsetRef.current = 0;
      setDragOffset(0);
    }
  };

  const handleTouchEnd = () => {
    if (touchStartYRef.current === null) return;
    const sheetHeight = dialogRef.current?.offsetHeight || 400;
    const finalOffset = dragOffsetRef.current;
    touchStartYRef.current = null;
    dragOffsetRef.current = 0;
    setDragging(false);

    if (finalOffset > sheetHeight * 0.25) {
      handleClose();
    } else {
      setDragOffset(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
      <div
        className="absolute inset-0 mg-backdrop-in"
        style={{ backgroundColor: 'rgba(25, 23, 19, 0.28)' }}
        onClick={handleClose}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-[720px] max-h-[88vh] flex flex-col bg-[var(--color-card)] border border-[var(--color-line)] rounded-t-[24px] sm:rounded-[24px] shadow-[var(--shadow-lift)] overflow-hidden mg-sheet-in"
        style={{
          transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
          transition: dragging ? 'none' : 'transform 200ms var(--ease-out)',
        }}
      >
        {/* Mobile drag handle */}
        <div
          className="sm:hidden pt-3 pb-1 flex justify-center touch-none shrink-0"
          onTouchStart={(e) => handleTouchStart(e, true)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          aria-hidden="true"
        >
          <span className="h-1 w-9 rounded-full bg-[var(--color-ink-3)]/40" />
        </div>

        {/* Close button at 12px inset with 44px hit target */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={handleClose}
          aria-label="Close entry"
          className="absolute top-3 right-3 z-10 min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer"
        >
          <span className="h-8 w-8 rounded-[10px] inline-flex items-center justify-center text-[var(--color-ink-2)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-2)] transition-colors">
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </span>
        </button>

        {/* Scrollable body */}
        <div
          ref={scrollRef}
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="overflow-y-auto px-5 pt-3 pb-7 sm:p-8"
        >
          <div id={titleId} className="type-label text-[var(--color-ink-3)] pr-10">
            {dateLabel}
          </div>

          {entryList.length > 1 && (
            <div
              className="mt-4 flex flex-wrap gap-2"
              role="group"
              aria-label="Entries from this day"
            >
              {entryList.map((item, idx) => {
                const isSelected = item.id === activeEntry.id;
                const itemMood = getMoodMeta(item.moodScore);
                const timeLabel = formatEntryTime(item.createdAt);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    aria-pressed={isSelected}
                    className={`min-h-[34px] px-3 rounded-full border text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--color-moss)] text-[var(--color-card)] border-[var(--color-moss)]'
                        : 'bg-[var(--color-paper)] text-[var(--color-ink-2)] border-[var(--color-line)] hover:border-[var(--color-line-strong)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-[6px] w-[6px] rounded-full shrink-0"
                      style={{
                        backgroundColor: isSelected ? 'var(--color-card)' : itemMood.ink,
                      }}
                    />
                    <span>{timeLabel || `Entry ${idx + 1}`}</span>
                    <span className={isSelected ? 'opacity-85' : 'text-[var(--color-ink-3)]'}>
                      {item.moodScore}/10
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-5 type-entry text-[var(--color-ink)] whitespace-pre-wrap">
            {activeEntry.text}
          </p>

          <dl className="mt-6 pt-5 border-t border-[var(--color-line)] grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
            <div>
              <dt className="type-label text-[var(--color-ink-3)]">Mood</dt>
              <dd className="mt-1.5 flex items-center gap-2 text-[15px] font-medium text-[var(--color-ink)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: mood.ink }}
                />
                <span>{activeEntry.moodScore}/10</span>
                <span className="text-[var(--color-ink-2)] font-normal">{mood.label}</span>
              </dd>
            </div>

            <div>
              <dt className="type-label text-[var(--color-ink-3)]">Persona</dt>
              <dd className="mt-1.5 text-[15px] font-medium text-[var(--color-ink)]">
                {activeEntry.persona}
              </dd>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <dt className="type-label text-[var(--color-ink-3)]">Growth</dt>
              <dd className="mt-1.5 text-[15px] font-medium text-[var(--color-ink)] tabular-nums">
                {activeEntry.growthScale}/5
              </dd>
            </div>
          </dl>

          <div className="mt-7">
            <button
              type="button"
              onClick={() => onGoToTree?.(activeEntry)}
              className="w-full min-h-[48px] px-5 rounded-[14px] bg-[var(--color-moss)] hover:bg-[var(--color-moss-hover)] text-[var(--color-card)] text-[15px] font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Take me to the tree</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
