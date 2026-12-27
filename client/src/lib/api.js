import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050';

const api = axios.create({
  baseURL: API_URL,
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

function authConfig(token) {
  return token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
}

export async function fetchHistory(token) {
  const res = await api.get('/api/history', authConfig(token));
  return res.data;
}

export async function createJournalEntry(text, token) {
  const res = await api.post('/api/journal', { text }, authConfig(token));
  return res.data;
}

export async function loginWithGoogle(credential) {
  const res = await api.post('/api/auth/google', { credential });
  return res.data;
}

export async function loginWithEmail({ email, password }) {
  const res = await api.post('/api/auth/login', { email, password });
  return res.data;
}

export async function registerWithEmail({ name, email, password }) {
  const res = await api.post('/api/auth/register', { name, email, password });
  return res.data;
}

export default api;
