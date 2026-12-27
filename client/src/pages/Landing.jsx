import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Leaf } from 'lucide-react';
import Composer from '../components/Composer';
import LoginModal from '../components/LoginModal';
import { createJournalEntry } from '../lib/api';
import { computeGardenStats, getMoodMeta } from '../lib/mood';
import { useTodayKey } from '../lib/useTodayKey';

const GardenCanvas = React.lazy(() => import('../components/garden/GardenCanvas'));

function PreviewFallback() {
  return (
    <div
      className="h-full w-full mg-world-bg flex items-end p-6"
      role="img"
      aria-label="Mind Garden preview"
    >
      <div className="h-3 w-28 rounded-full bg-[rgba(247,243,234,0.12)]" />
    </div>
  );
}

export default function Landing({
  token,
  user,
  entries = [],
  lastSavedAt,
  onLoginSuccess,
  onLogout,
  onEntryCreated,
}) {
  const [text, setText] = useState('');
  const [mood, setMood] = useState('steady');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [savedSummary, setSavedSummary] = useState('');
  const [showLoginModal, setShowLoginModal] = useState(false);
  const navigate = useNavigate();

  const activeTokenRef = useRef(token);
  const mountedRef = useRef(true);
  useEffect(() => {
    activeTokenRef.current = token;
  }, [token]);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const todayKey = useTodayKey();
  const stats = useMemo(
    () => (todayKey ? computeGardenStats(entries) : computeGardenStats(entries)),
    [entries, todayKey],
  );
  const userInitial = user
    ? (user.name || user.email || '?').trim().charAt(0).toUpperCase() || '?'
    : '';

  const handlePlant = async () => {
    setError('');
    setJustSaved(false);
    setSavedSummary('');

    if (!token) {
      setShowLoginModal(true);
      return;
    }

    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const requestToken = token;
    setLoading(true);
    try {
      const savedEntry = await createJournalEntry(trimmed, requestToken);
      if (!mountedRef.current || activeTokenRef.current !== requestToken) {
        return;
      }
      const accepted = onEntryCreated?.(savedEntry, requestToken);
      if (accepted === false) return;
      const meta = getMoodMeta(savedEntry?.moodScore);
      const score = savedEntry?.moodScore;
      setSavedSummary(
        Number.isFinite(Number(score))
          ? `Saved as ${meta.label} (${score}/10).`
          : 'Saved to your garden.',
      );
      setText('');
      setJustSaved(true);
    } catch (err) {
      console.error('Plant entry error:', err);
      if (!mountedRef.current || activeTokenRef.current !== requestToken) {
        return;
      }
      setError(
        err?.response?.data?.error ||
          'Could not save your entry right now. Your words are still here.'
      );
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const previewCaption =
    user && stats.totalEntries > 0
      ? `${stats.gardenDays} ${stats.gardenDays === 1 ? 'day' : 'days'} · ${stats.totalEntries} ${
          stats.totalEntries === 1 ? 'memory' : 'memories'
        }`
      : 'A quiet grove waiting for today';

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <main className="mg-container pt-6 pb-10 lg:pt-24 lg:pb-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:gap-y-4 lg:items-start">
          {/* Wordmark row: row 1 col 1-5 on desktop, first on mobile */}
          <div className="order-1 flex items-center justify-between gap-4 lg:col-start-1 lg:col-span-5 lg:row-start-1 lg:self-start">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2 text-[var(--color-ink)]"
            >
              <Leaf
                size={20}
                strokeWidth={1.5}
                className="text-[var(--color-moss)] shrink-0"
                aria-hidden="true"
              />
              <span className="font-[var(--font-display)] text-[20px] leading-none tracking-[-0.02em]">
                Mind Garden
              </span>
            </Link>

            <div className="flex items-center gap-2">
              {user ? (
                <>
                  <Link
                    to="/garden"
                    className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-[14px] font-medium text-[var(--color-ink-2)] hover:text-[var(--color-ink)] transition-colors"
                  >
                    <span>Garden</span>
                    <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={onLogout}
                    title={`Sign out (${user.name || user.email})`}
                    aria-label="Sign out"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full"
                  >
                    <span className="h-8 w-8 rounded-full border border-[var(--color-line-strong)] bg-[var(--color-paper-2)] text-[13px] font-semibold text-[var(--color-ink)] inline-flex items-center justify-center hover:border-[var(--color-moss)] transition-colors">
                      {userInitial}
                    </span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLoginModal(true)}
                  className="inline-flex min-h-[44px] items-center px-3 text-[14px] font-medium text-[var(--color-ink-2)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>

          {/* 3D garden preview panel: row 1-2 col 6-12 on desktop, directly under wordmark on mobile */}
          <div className="order-2 lg:order-3 lg:col-start-6 lg:col-span-7 lg:row-start-1 lg:row-span-2 lg:self-stretch">
            <div className="relative h-[56vh] min-h-[300px] max-h-[520px] w-full overflow-hidden rounded-[20px] mg-world-bg border border-[var(--color-line)] shadow-[var(--shadow-card)] lg:h-auto lg:max-h-[720px] lg:aspect-[4/5] lg:rounded-[28px]">
              <Suspense fallback={<PreviewFallback />}>
                <GardenCanvas
                  entries={entries}
                  mode="preview"
                  autoSpin={true}
                  showDemoWhenEmpty={true}
                />
              </Suspense>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[rgba(13,23,18,0.72)] to-transparent" />
              <p className="pointer-events-none absolute bottom-5 left-5 sm:bottom-6 sm:left-6 text-[14px] font-normal text-[rgba(247,243,234,0.82)]">
                {previewCaption}
              </p>
            </div>
          </div>

          {/* Headline, intro, composer, footer: row 2 col 1-5 on desktop */}
          <div className="order-3 flex flex-col justify-between gap-8 lg:order-2 lg:col-start-1 lg:col-span-5 lg:row-start-2 lg:h-full lg:pt-4">
            <div className="space-y-6">
              <div className="space-y-4">
                <h1 className="type-display text-[var(--color-ink)]">
                  A garden that remembers what you did today.
                </h1>
                <p className="type-body max-w-[46ch] text-[var(--color-ink-2)]">
                  Write one line a day. Each one grows into a tree you can walk back to.
                </p>
              </div>

              <div className="pt-2">
                <Composer
                  text={text}
                  setText={(next) => {
                    setText(next);
                    if (error) setError('');
                    if (justSaved) setJustSaved(false);
                  }}
                  mood={mood}
                  setMood={setMood}
                  onSubmit={handlePlant}
                  loading={loading}
                  error={error}
                  lastSavedAt={lastSavedAt}
                  justSaved={justSaved}
                  savedSummary={savedSummary}
                  onViewGarden={() => navigate('/garden')}
                />
              </div>

              {user && stats.totalEntries > 0 && (
                <div className="flex items-center gap-4 pt-1">
                  <Link
                    to="/garden"
                    className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-medium text-[var(--color-moss)] hover:text-[var(--color-moss-hover)] transition-colors"
                  >
                    <span>Open your garden</span>
                    <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>

            <footer className="pt-4 lg:pt-8">
              <p className="type-label text-[var(--color-ink-3)]">Built under buildevs</p>
            </footer>
          </div>
        </div>
      </main>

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
