import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Maximize2, Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import Header from '../components/Header';
import LoginModal from '../components/LoginModal';
import Seasons from '../components/Seasons';
import StatRow from '../components/StatRow';
import MemoryGrid from '../components/MemoryGrid';
import EntrySheet from '../components/EntrySheet';
import {
  MOOD_BUCKETS,
  MOOD_FILTERS,
  MOOD_ORDER,
  computeGardenStats,
  matchesMoodFilter,
} from '../lib/mood';
import { useTodayKey } from '../lib/useTodayKey';

const GardenCanvas = React.lazy(() => import('../components/garden/GardenCanvas'));

function HeroFallback() {
  return (
    <div
      className="h-full w-full mg-world-bg flex items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3">
        <div className="h-2 w-24 rounded-full bg-[rgba(247,243,234,0.14)] animate-pulse" />
        <span className="type-label text-[rgba(247,243,234,0.6)]">Preparing your garden</span>
      </div>
    </div>
  );
}

export default function Garden({
  token,
  user,
  entries = [],
  loading = false,
  error = '',
  onRetry,
  onLoginSuccess,
  onLogout,
  lastPlantedId = null,
  onClearPlanted,
}) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [autoSpin, setAutoSpin] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [focusEntryId, setFocusEntryId] = useState(null);
  const [selectedEntries, setSelectedEntries] = useState([]);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const heroRef = useRef(null);

  const todayKey = useTodayKey();
  const stats = useMemo(
    () => (todayKey ? computeGardenStats(entries) : computeGardenStats(entries)),
    [entries, todayKey],
  );

  const filteredEntries = useMemo(
    () => entries.filter((entry) => matchesMoodFilter(entry, activeFilter)),
    [entries, activeFilter],
  );

  const sortedEntries = useMemo(() => {
    const list = [...filteredEntries];
    if (sortBy === 'mood') {
      list.sort((a, b) => {
        if (b.moodScore !== a.moodScore) return b.moodScore - a.moodScore;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    } else {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list;
  }, [filteredEntries, sortBy]);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  useEffect(() => {
    if (!lastPlantedId) return undefined;
    const timer = window.setTimeout(() => {
      onClearPlanted?.();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [lastPlantedId, onClearPlanted]);

  const handleSelectEntry = (entry) => {
    if (!entry) return;
    setSelectedEntries([entry]);
  };

  const handleSelectDay = (dayEntries) => {
    if (!Array.isArray(dayEntries) || dayEntries.length === 0) return;
    const ordered = [...dayEntries].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    setSelectedEntries(ordered);
  };

  const handleGoToTree = (entry) => {
    if (!entry?.id) return;
    if (!matchesMoodFilter(entry, activeFilter)) {
      setActiveFilter('all');
    }
    setSelectedEntries([]);
    setAutoSpin(false);
    setFocusEntryId(entry.id);
    heroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const heroTitle =
    stats.totalEntries > 0
      ? `${stats.gardenDays} ${stats.gardenDays === 1 ? 'day' : 'days'} · ${stats.totalEntries} ${
          stats.totalEntries === 1 ? 'memory' : 'memories'
        }`
      : 'Quiet ground';

  const countLabel = `${sortedEntries.length} ${sortedEntries.length === 1 ? 'entry' : 'entries'}`;

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <Header
        user={user}
        streak={stats.currentStreak}
        onSignIn={() => setShowLoginModal(true)}
        onSignOut={onLogout}
        backTo="/"
        backLabel="Journal"
      />

      <main className="mg-container pt-5 pb-10 sm:pt-8">
        {/* Hero 3D panel */}
        <section
          ref={heroRef}
          aria-label="Interactive 3D garden"
          className={`relative w-full overflow-hidden mg-world-bg border border-[var(--color-line)] shadow-[var(--shadow-card)] transition-[height] duration-300 ease-[var(--ease-out)] rounded-[20px] sm:rounded-[28px] ${
            expanded
              ? 'h-[82vh] min-h-[480px]'
              : 'h-[56vh] min-h-[360px] sm:h-[clamp(420px,68vh,720px)]'
          }`}
        >
          <Suspense fallback={<HeroFallback />}>
            <GardenCanvas
              entries={entries}
              activeFilter={activeFilter}
              onSelect={handleSelectEntry}
              focusEntryId={focusEntryId}
              onFocusComplete={() => setFocusEntryId(null)}
              mode="interactive"
              autoSpin={autoSpin}
              resetSignal={resetSignal}
              plantedId={lastPlantedId}
              showDemoWhenEmpty={false}
            />
          </Suspense>

          {/* Soft readability scrims inside hero edges */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[rgba(13,23,18,0.58)] to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[rgba(13,23,18,0.58)] to-transparent" />

          {/* Top hero bar: title and filter capsule stacked below lg to avoid overlap */}
          <div className="pointer-events-none absolute inset-x-4 top-4 sm:inset-x-6 sm:top-6 z-10 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="type-label text-[rgba(247,243,234,0.65)]">Your garden</p>
              <h1 className="mt-1 font-[var(--font-display)] font-normal text-[22px] leading-[1.1] tracking-[-0.02em] text-[var(--color-paper)] sm:text-[28px]">
                {heroTitle}
              </h1>
            </div>

            <nav
              aria-label="Filter trees by mood"
              className="pointer-events-auto mg-filter-scroll mg-filter-fade inline-flex max-w-full self-start items-center gap-1 rounded-full border border-[var(--color-line)] bg-[rgba(255,253,248,0.94)] p-1 shadow-[var(--shadow-card)]"
            >
              {MOOD_FILTERS.map((filter) => {
                const isActive = activeFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-full px-3 text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-[var(--color-moss)] text-[var(--color-paper)]'
                        : 'text-[var(--color-ink-2)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-2)]'
                    }`}
                  >
                    {isActive && filter.id !== 'all' && (
                      <span
                        aria-hidden="true"
                        className="mr-1.5 h-[5px] w-[5px] rounded-full bg-[var(--color-persimmon)]"
                      />
                    )}
                    <span>{filter.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom-left mood legend (desktop inside hero) */}
          <ul
            aria-label="Mood legend"
            className="pointer-events-none absolute bottom-6 left-6 z-10 hidden sm:flex items-center gap-4"
          >
            {MOOD_ORDER.map((bucketId) => {
              const bucket = MOOD_BUCKETS[bucketId];
              return (
                <li
                  key={bucketId}
                  className="inline-flex items-center gap-1.5 type-label text-[rgba(247,243,234,0.68)]"
                >
                  <span
                    aria-hidden="true"
                    className="h-[6px] w-[6px] rounded-full"
                    style={{ backgroundColor: bucket.bg }}
                  />
                  <span>{bucket.label}</span>
                </li>
              );
            })}
          </ul>

          {/* Bottom-right camera controls */}
          <div
            role="group"
            aria-label="Garden view controls"
            className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-10 inline-flex items-center gap-0.5 rounded-full border border-[var(--color-line)] bg-[rgba(255,253,248,0.94)] p-1 shadow-[var(--shadow-card)]"
          >
            <button
              type="button"
              onClick={() => {
                setFocusEntryId(null);
                setResetSignal((n) => n + 1);
              }}
              aria-label="Reset view"
              title="Reset view"
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-full text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setAutoSpin((prev) => !prev)}
              aria-label={autoSpin ? 'Pause orbit' : 'Resume orbit'}
              aria-pressed={autoSpin}
              title={autoSpin ? 'Pause orbit' : 'Resume orbit'}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-full text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              {autoSpin ? (
                <Pause size={16} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Play size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Exit expanded view' : 'Expand garden view'}
              aria-pressed={expanded}
              title={expanded ? 'Exit expanded view' : 'Expand view'}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-full text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              {expanded ? (
                <Minimize2 size={16} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Maximize2 size={16} strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>
        </section>

        {/* Mobile mood legend below hero */}
        <ul
          aria-label="Mood legend"
          className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 sm:hidden"
        >
          {MOOD_ORDER.map((bucketId) => {
            const bucket = MOOD_BUCKETS[bucketId];
            return (
              <li
                key={bucketId}
                className="inline-flex items-center gap-1.5 type-label text-[var(--color-ink-2)]"
              >
                <span
                  aria-hidden="true"
                  className="h-[6px] w-[6px] rounded-full"
                  style={{ backgroundColor: bucket.ink }}
                />
                <span>{bucket.label}</span>
              </li>
            );
          })}
        </ul>

        {/* Inline error notice */}
        {error && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--color-persimmon)] bg-[var(--color-card)] px-4 py-3 text-[14px] text-[var(--color-persimmon)]"
          >
            <span>{error}</span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] sm:min-h-[32px] px-3 text-[13px] font-medium underline underline-offset-4 cursor-pointer"
              >
                Try again
              </button>
            )}
          </div>
        )}

        {/* Signed-out or empty garden introduction */}
        {!loading && entries.length === 0 && (
          <section className="mt-8 flex flex-col items-start justify-between gap-4 border-b border-[var(--color-line)] pb-8 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <h2 className="type-h2 text-[var(--color-ink)]">
                {token ? 'Your island is ready for its first seed.' : 'Sign in to grow your garden.'}
              </h2>
              <p className="type-body text-[var(--color-ink-2)]">
                {token
                  ? 'Write a short line about today and your first tree will take root on this island.'
                  : 'Your entries stay private to your account and shape the trees around the island.'}
              </p>
            </div>
            {token ? (
              <Link
                to="/"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[var(--color-moss)] px-5 text-[15px] font-medium text-[var(--color-card)] hover:bg-[var(--color-moss-hover)] transition-colors"
              >
                Plant a thought
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[var(--color-moss)] px-5 text-[15px] font-medium text-[var(--color-card)] hover:bg-[var(--color-moss-hover)] transition-colors cursor-pointer"
              >
                Sign in
              </button>
            )}
          </section>
        )}

        {/* Seasons band */}
        <section
          aria-label="Memory seasons and stats"
          className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-[2fr_1fr]"
        >
          <Seasons entries={entries} onSelectDay={handleSelectDay} />
          <StatRow stats={stats} />
        </section>

        {/* Memories section */}
        <section aria-label="Recent memories" className="mt-12 sm:mt-[72px]">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="type-h2 text-[var(--color-ink)]">Recent memories</h2>

            <div className="flex flex-wrap items-center gap-4">
              <span className="text-[14px] text-[var(--color-ink-3)] tabular-nums">
                {countLabel}
              </span>

              <div
                role="group"
                aria-label="Sort memories"
                className="inline-flex items-center gap-1 rounded-[12px] border border-[var(--color-line)] bg-[var(--color-paper-2)] p-1"
              >
                {[
                  { id: 'newest', label: 'Newest' },
                  { id: 'mood', label: 'Mood' },
                ].map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSortBy(opt.id)}
                      className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center rounded-[8px] px-3 text-[13px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--color-card)] text-[var(--color-ink)] border border-[var(--color-line)]'
                          : 'border border-transparent text-[var(--color-ink-2)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <MemoryGrid
            entries={sortedEntries}
            loading={loading}
            onSelect={handleSelectEntry}
            emptyMessage={
              activeFilter === 'all'
                ? 'No memories yet.'
                : `No ${MOOD_BUCKETS[activeFilter]?.label.toLowerCase() || ''} memories yet.`
            }
          />
        </section>

        {/* Footer */}
        <footer className="mt-16 sm:mt-24 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-line)] pt-6">
          <span className="type-label text-[var(--color-ink-3)]">Built under buildevs</span>
          <span className="text-[14px] text-[var(--color-ink-3)]">
            Your entries are private to your account.
          </span>
        </footer>
      </main>

      <EntrySheet
        entries={selectedEntries}
        isOpen={selectedEntries.length > 0}
        onClose={() => setSelectedEntries([])}
        onGoToTree={handleGoToTree}
      />

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onLoginSuccess={(newToken, userData) => {
          onLoginSuccess?.(newToken, userData);
        }}
      />
    </div>
  );
}
