import { useEffect, useState } from 'react';
import { getDayKey } from './mood';

// Returns the current local YYYY-MM-DD key, refreshing at local midnight and on tab visibility changes.
export function useTodayKey() {
  const [todayKey, setTodayKey] = useState(() => getDayKey(new Date()));

  useEffect(() => {
    let timerId = null;

    const scheduleNextMidnight = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
      timerId = window.setTimeout(() => {
        setTodayKey(getDayKey(new Date()));
        scheduleNextMidnight();
      }, delay);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setTodayKey(getDayKey(new Date()));
        scheduleNextMidnight();
      }
    };

    scheduleNextMidnight();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return todayKey;
}

export default useTodayKey;
