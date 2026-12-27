import React, { useEffect, useId, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { X, Mail, Lock, User, Loader2 } from 'lucide-react';
import { loginWithGoogle, loginWithEmail, registerWithEmail } from '../lib/api';

function getFocusableElements(container) {
  if (!container) return [];
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    'iframe',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');
  return Array.from(container.querySelectorAll(selector)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  });
}

const LoginModal = ({ isOpen, onClose, onLoginSuccess }) => {
  const [mode, setMode] = useState('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const dialogRef = useRef(null);
  const firstInputRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const closeModalRef = useRef(null);

  const titleId = useId();
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setError('');
  };

  const toggleMode = () => {
    setMode((prev) => (prev === 'signin' ? 'register' : 'signin'));
    resetForm();
  };

  const closeModal = () => {
    if (loading) return;
    resetForm();
    onClose?.();
  };

  useEffect(() => {
    closeModalRef.current = closeModal;
  });

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      const target = firstInputRef.current || closeButtonRef.current || dialogRef.current;
      target?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModalRef.current?.();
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
  }, [isOpen]);

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    try {
      const credential = credentialResponse.credential;
      if (!credential) {
        setError('No credential returned from Google');
        return;
      }

      const data = await loginWithGoogle(credential);
      const { token, user } = data;

      onLoginSuccess(token, user);
      resetForm();
      onClose?.();
    } catch (err) {
      console.error('Google login failed:', err);
      setError('Google login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google login was not successful. Please try again.');
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (mode === 'register' && password.length < 8) {
      setError('Password must be at least 8 characters');
      setLoading(false);
      return;
    }

    try {
      const data =
        mode === 'signin'
          ? await loginWithEmail({ email, password })
          : await registerWithEmail({ name, email, password });

      const { token, user } = data;
      onLoginSuccess(token, user);
      resetForm();
      onClose?.();
    } catch (authError) {
      setError(authError.response?.data?.error || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 mg-backdrop-in"
        style={{ backgroundColor: 'rgba(25, 23, 19, 0.28)' }}
        onClick={closeModal}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-[440px] max-h-[92vh] overflow-y-auto rounded-[24px] bg-[var(--color-card)] border border-[var(--color-line)] shadow-[var(--shadow-lift)] p-6 sm:p-8 mg-sheet-in"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={closeModal}
          disabled={loading}
          aria-label="Close login dialog"
          className="absolute top-3 right-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
        >
          <span className="h-8 w-8 rounded-[10px] inline-flex items-center justify-center text-[var(--color-ink-2)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-2)] transition-colors">
            <X size={18} strokeWidth={1.5} aria-hidden="true" />
          </span>
        </button>

        <div className="text-center mb-6 pt-1">
          <h2 id={titleId} className="type-h2 text-[var(--color-ink)]">
            {mode === 'signin' ? 'Welcome back' : 'Create account'}
          </h2>
          <p className="type-small text-[var(--color-ink-2)] mt-2">
            {mode === 'signin'
              ? 'Sign in to access your mind garden.'
              : 'Start growing your mind garden today.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 px-3.5 py-2.5 rounded-[12px] border border-[var(--color-persimmon)] text-[var(--color-persimmon)] text-[13px] leading-[1.45] text-center"
            style={{ backgroundColor: 'color-mix(in srgb, var(--color-persimmon) 7%, var(--color-card))' }}
          >
            {error}
          </div>
        )}

        <div className="flex justify-center mb-6">
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={handleGoogleError}
            theme="outline"
            size="large"
            text={mode === 'signin' ? 'signin_with' : 'signup_with'}
          />
        </div>

        <div className="flex items-center gap-4 mb-6">
          <div className="flex-1 h-px bg-[var(--color-line)]" />
          <span className="type-label text-[var(--color-ink-3)]">or</span>
          <div className="flex-1 h-px bg-[var(--color-line)]" />
        </div>

        <form onSubmit={handleEmailAuth}>
          {mode === 'register' && (
            <div className="mb-4">
              <label htmlFor={nameId} className="block type-label text-[var(--color-ink-3)] mb-1.5">
                Name
              </label>
              <div className="relative">
                <User
                  size={16}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-3)] pointer-events-none"
                />
                <input
                  id={nameId}
                  ref={firstInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  required
                  autoComplete="name"
                  className="w-full min-h-[44px] bg-[var(--color-paper)] border border-[var(--color-line)] rounded-[12px] py-2.5 pl-10 pr-4 text-[15px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-3)] focus:outline-none focus:border-[var(--color-moss)] transition-colors"
                />
              </div>
            </div>
          )}

          <div className="mb-4">
            <label htmlFor={emailId} className="block type-label text-[var(--color-ink-3)] mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-3)] pointer-events-none"
              />
              <input
                id={emailId}
                ref={mode === 'signin' ? firstInputRef : undefined}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                className="w-full min-h-[44px] bg-[var(--color-paper)] border border-[var(--color-line)] rounded-[12px] py-2.5 pl-10 pr-4 text-[15px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-3)] focus:outline-none focus:border-[var(--color-moss)] transition-colors"
              />
            </div>
          </div>

          <div className="mb-6">
            <label htmlFor={passwordId} className="block type-label text-[var(--color-ink-3)] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-3)] pointer-events-none"
              />
              <input
                id={passwordId}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                required
                minLength={mode === 'register' ? 8 : undefined}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                className="w-full min-h-[44px] bg-[var(--color-paper)] border border-[var(--color-line)] rounded-[12px] py-2.5 pl-10 pr-4 text-[15px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-3)] focus:outline-none focus:border-[var(--color-moss)] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] px-5 rounded-[14px] bg-[var(--color-moss)] hover:bg-[var(--color-moss-hover)] text-[var(--color-card)] text-[15px] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 size={16} strokeWidth={1.5} className="animate-spin" aria-hidden="true" />
                <span>Please wait...</span>
              </>
            ) : (
              <span>{mode === 'signin' ? 'Sign in' : 'Create account'}</span>
            )}
          </button>
        </form>

        <p className="text-center mt-6 type-small text-[var(--color-ink-2)]">
          {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={toggleMode}
            disabled={loading}
            className="text-[var(--color-moss)] font-medium hover:text-[var(--color-moss-hover)] underline underline-offset-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {mode === 'signin' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
};

export default LoginModal;
