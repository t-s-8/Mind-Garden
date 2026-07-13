import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Landing from './pages/Landing';
import GardenPage from './pages/GardenPage';

// Dynamic production/local backend url wrapper
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050';

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [user, setUser] = useState(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) return null;

    try {
      return JSON.parse(storedUser);
    } catch {
      localStorage.removeItem('user');
      return null;
    }
  });
  const [history, setHistory] = useState([]);

  // Keep axios default Authorization header in sync so user stays logged in across refreshes
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  const fetchHistory = useCallback(async () => {
    if (!token) return;
    try {
      // FIX: Using dynamic template literals pointing to production API
      const res = await axios.get(`${API_URL}/api/history`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setHistory(res.data);
    } catch (error) {
      console.error('History fetch failed:', error);
    }
  }, [token]);

  // Fetch history when token changes
  useEffect(() => {
    if (token) {
      const requestId = window.setTimeout(() => {
        void fetchHistory();
      }, 0);
      return () => window.clearTimeout(requestId);
    }
  }, [fetchHistory, token]);

  // Called when login (Google or Email) succeeds from LoginModal
  const handleLoginSuccess = (newToken, userData) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
  };

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    delete axios.defaults.headers.common['Authorization'];
    setHistory([]);
  };

  // Update history after new entry is planted
  const handleHistoryUpdate = (updatedHistory) => {
    setHistory(updatedHistory);
  };

  return (
    <Router>
      <Routes>
        <Route
          path="/"
          element={
            <Landing
              token={token}
              user={user}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onHistoryUpdate={handleHistoryUpdate}
            />
          }
        />
        <Route
          path="/garden"
          element={
            <GardenPage
              history={history}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
