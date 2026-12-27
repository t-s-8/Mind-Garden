import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Landing from './pages/Landing';
import Garden from './pages/Garden';
import { fetchHistory as apiFetchHistory, setAuthToken } from './lib/api';
import { normalizeEntries } from './lib/mood';

function readStoredUser() {
  const storedUser = localStorage.getItem('user');
  if (!storedUser) return null;
  try {
    return JSON.parse(storedUser);
  } catch {
    localStorage.removeItem('user');
    return null;
  }
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [user, setUser] = useState(readStoredUser);
  const [rawHistory, setRawHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(() => Boolean(localStorage.getItem('token')));
  const [historyError, setHistoryError] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [lastPlantedId, setLastPlantedId] = useState(null);

  const sessionVersionRef = useRef(0);
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
    setAuthToken(token);
  }, [token]);

  const loadHistory = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken) {
      setHistoryLoading(false);
      return;
    }
    const requestSession = sessionVersionRef.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await apiFetchHistory(activeToken);
      if (
        requestSession !== sessionVersionRef.current ||
        activeToken !== tokenRef.current
      ) {
        return;
      }
      setRawHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('History fetch failed:', error);
      if (
        requestSession !== sessionVersionRef.current ||
        activeToken !== tokenRef.current
      ) {
        return;
      }
      setHistoryError(
        error?.response?.data?.error || 'Could not load your garden right now.'
      );
    } finally {
      if (
        requestSession === sessionVersionRef.current &&
        activeToken === tokenRef.current
      ) {
        setHistoryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const requestSession = sessionVersionRef.current;
    const requestToken = token;
    const timerId = window.setTimeout(() => {
      if (cancelled || requestSession !== sessionVersionRef.current) return;
      setHistoryLoading(true);
      setHistoryError('');
      apiFetchHistory(requestToken)
        .then((data) => {
          if (
            cancelled ||
            requestSession !== sessionVersionRef.current ||
            requestToken !== tokenRef.current
          ) {
            return;
          }
          setRawHistory(Array.isArray(data) ? data : []);
        })
        .catch((error) => {
          console.error('History fetch failed:', error);
          if (
            cancelled ||
            requestSession !== sessionVersionRef.current ||
            requestToken !== tokenRef.current
          ) {
            return;
          }
          setHistoryError(
            error?.response?.data?.error || 'Could not load your garden right now.'
          );
        })
        .finally(() => {
          if (
            !cancelled &&
            requestSession === sessionVersionRef.current &&
            requestToken === tokenRef.current
          ) {
            setHistoryLoading(false);
          }
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [token]);

  const entries = useMemo(() => normalizeEntries(rawHistory), [rawHistory]);

  const handleLoginSuccess = useCallback((newToken, userData) => {
    sessionVersionRef.current += 1;
    tokenRef.current = newToken;
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setAuthToken(newToken);
    setToken(newToken);
    setUser(userData);
    setRawHistory([]);
    setHistoryError('');
    setHistoryLoading(Boolean(newToken));
  }, []);

  const handleLogout = useCallback(() => {
    sessionVersionRef.current += 1;
    tokenRef.current = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setRawHistory([]);
    setHistoryLoading(false);
    setHistoryError('');
    setLastSavedAt(null);
    setLastPlantedId(null);
  }, []);

  const handleEntryCreated = useCallback((savedEntry, requestToken) => {
    if (requestToken && requestToken !== tokenRef.current) return false;
    if (!tokenRef.current) return false;
    setRawHistory((current) => [savedEntry, ...current]);
    setLastSavedAt(new Date().toISOString());
    setLastPlantedId(savedEntry?._id || savedEntry?.id || null);
    return true;
  }, []);

  return (
    <Router>
      <Routes>
        <Route
          path="/"
          element={
            <Landing
              token={token}
              user={user}
              entries={entries}
              lastSavedAt={lastSavedAt}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onEntryCreated={handleEntryCreated}
            />
          }
        />
        <Route
          path="/garden"
          element={
            <Garden
              token={token}
              user={user}
              entries={entries}
              loading={historyLoading}
              error={historyError}
              onRetry={loadHistory}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onEntryCreated={handleEntryCreated}
              lastPlantedId={lastPlantedId}
              onClearPlanted={() => setLastPlantedId(null)}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
