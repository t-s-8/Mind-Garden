import React, { useEffect } from 'react';

function formatDate(dateLike) {
  if (!dateLike) return 'Unknown date';
  const d = new Date(dateLike);
  return d.toLocaleString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function GrowthCard({ entry, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!entry) return null;

  const created = entry.createdAt || entry.date || entry._createdAt || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

      <div
        className="relative w-11/12 max-w-lg p-6 rounded-xl border-2 border-emerald-500/60 bg-black/60 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between">
          <h3 className="text-xl font-semibold text-emerald-400">Growth Details</h3>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white ml-4"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="text-sm text-white/80">{formatDate(created)}</div>

          <div className="text-base leading-relaxed bg-white/3 p-3 rounded-md">
            {entry.text || entry.journalText || entry.body || 'No journal text available.'}
          </div>

          <div className="flex items-center justify-between text-sm text-white/80">
            <div> Mood: <span className="text-green-300 font-medium">{entry.moodScore ?? '—'}/10</span> </div>
            <div> Persona: <span className="text-green-300 font-medium">{entry.aiPersona || entry.persona || 'Unknown'}</span> </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-gradient-to-r from-emerald-500 to-green-700 hover:scale-105 transition-transform"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
