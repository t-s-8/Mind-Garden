import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Leaf, LogOut } from 'lucide-react';

export default function Header({
  user = null,
  streak = 0,
  onSignIn,
  onSignOut,
  backTo = null,
  backLabel = 'Journal',
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef(null);
  const avatarButtonRef = useRef(null);

  const safeStreak = Number.isFinite(Number(streak)) ? Math.max(0, Math.floor(Number(streak))) : 0;
  const userInitial = user
    ? (user.name || user.email || '?').trim().charAt(0).toUpperCase() || '?'
    : '';

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        avatarButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleSignOutClick = () => {
    setMenuOpen(false);
    onSignOut?.();
  };

  return (
    <header className="sticky top-0 z-30 h-16 mg-header">
      <div className="mg-container h-full flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {backTo && (
            <>
              <Link
                to={backTo}
                aria-label={`Back to ${backLabel}`}
                className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] min-[380px]:min-w-0 justify-center pr-0 min-[380px]:pr-1 text-[14px] font-medium text-[var(--color-ink-2)] hover:text-[var(--color-ink)] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden min-[380px]:inline">{backLabel}</span>
              </Link>
              <span
                aria-hidden="true"
                className="h-5 w-px bg-[var(--color-line)] shrink-0"
              />
            </>
          )}

          <Link
            to="/"
            className="inline-flex items-center gap-2 min-h-[44px] text-[var(--color-ink)] hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
          >
            <Leaf
              size={20}
              strokeWidth={1.5}
              className="text-[var(--color-moss)] shrink-0"
              aria-hidden="true"
            />
            <span className="font-[var(--font-display)] text-[18px] min-[400px]:text-[20px] leading-none tracking-[-0.02em] text-[var(--color-ink)]">
              Mind Garden
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div
            className={`${
              backTo ? 'hidden sm:inline-flex' : 'inline-flex'
            } h-7 px-2.5 sm:px-3 rounded-full bg-[var(--color-moss-soft)] text-[var(--color-moss)] type-label items-center gap-1.5 whitespace-nowrap`}
            aria-label={safeStreak > 0 ? `${safeStreak} day streak` : 'Start a streak'}
          >
            {safeStreak > 0 && (
              <span
                aria-hidden="true"
                className="h-[5px] w-[5px] rounded-full bg-[var(--color-persimmon)] shrink-0"
              />
            )}
            <span>{safeStreak > 0 ? `${safeStreak} day streak` : 'Start a streak'}</span>
          </div>

          {user ? (
            <div ref={menuContainerRef} className="relative">
              <button
                ref={avatarButtonRef}
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Account options"
                aria-expanded={menuOpen}
                aria-controls="account-popover"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full cursor-pointer"
              >
                <span className="h-8 w-8 rounded-full bg-[var(--color-paper-2)] border border-[var(--color-line-strong)] hover:border-[var(--color-moss)] text-[13px] font-semibold text-[var(--color-ink)] inline-flex items-center justify-center transition-colors">
                  {userInitial}
                </span>
              </button>

              {menuOpen && (
                <div
                  id="account-popover"
                  aria-label="Account details"
                  className="absolute right-0 top-[calc(100%+4px)] w-52 rounded-[16px] bg-[var(--color-card)] border border-[var(--color-line)] shadow-[var(--shadow-lift)] p-2 z-40 mg-sheet-in"
                >
                  <div className="px-3 py-2">
                    {user.name && (
                      <p className="text-[14px] font-medium text-[var(--color-ink)] truncate">
                        {user.name}
                      </p>
                    )}
                    {user.email && (
                      <p className="text-[12px] text-[var(--color-ink-3)] truncate">
                        {user.email}
                      </p>
                    )}
                  </div>
                  <div className="my-1 border-t border-[var(--color-line)]" />
                  <button
                    type="button"
                    onClick={handleSignOutClick}
                    className="w-full min-h-[40px] px-3 rounded-[10px] flex items-center gap-2 text-[14px] font-medium text-[var(--color-ink-2)] hover:bg-[var(--color-paper-2)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    <LogOut size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-2.5 sm:px-3 text-[14px] font-medium text-[var(--color-ink-2)] hover:text-[var(--color-ink)] transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
