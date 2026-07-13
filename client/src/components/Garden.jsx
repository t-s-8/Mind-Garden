import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import GardenCalendar from './GardenCalendar';
import GardenScene from './GardenScene';

const MOOD_FILTERS = [
  { id: 'all', label: 'All Trees' },
  { id: 'excellent', label: 'Excellent Mood' },
  { id: 'good', label: 'Good Mood' },
  { id: 'neutral', label: 'Neutral / Confused' },
  { id: 'low', label: 'Low Mood' },
];

const LIFECYCLE_STYLES = {
  oldest: {
    foliageColor: '#b45309',
    branchCount: 5,
    canopyScale: 0.82,
    trunkScale: 1.24,
  },
  mature: {
    foliageColor: '#047857',
    branchCount: 4,
    canopyScale: 1.08,
    trunkScale: 1.08,
  },
  newest: {
    foliageColor: '#4ade80',
    branchCount: 2,
    canopyScale: 0.88,
    trunkScale: 0.82,
  },
};

function getLifecycleStage(index, total) {
  if (total <= 1) return 'newest';
  const timelinePosition = index / (total - 1);
  if (timelinePosition < 0.3) return 'oldest';
  if (timelinePosition >= 0.8) return 'newest';
  return 'mature';
}

function getDayKey(entry) {
  const timestamp = new Date(entry.createdAt || entry.date || '').getTime();
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp).toLocaleDateString('en-CA');
}


export default function Garden({ entries }) {
  const [selectedEntries, setSelectedEntries] = useState([]);
  const [selectedEntryIndex, setSelectedEntryIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState('all');
  const [focusedTreeId, setFocusedTreeId] = useState(null);

  const { scene: islandScene } = useGLTF('/models/island.glb');

  const lifecycleEntries = useMemo(() => {
    const sortedEntries = [...(entries || [])].sort((firstEntry, secondEntry) => {
      const firstDate = new Date(firstEntry.createdAt || firstEntry.date || 0).getTime();
      const secondDate = new Date(secondEntry.createdAt || secondEntry.date || 0).getTime();
      return firstDate - secondDate;
    });

    return sortedEntries.map((entry, index) => {
      const lifecycleStage = getLifecycleStage(index, sortedEntries.length);
      return {
        ...entry,
        lifecycle: {
          stage: lifecycleStage,
          ...LIFECYCLE_STYLES[lifecycleStage],
        },
      };
    });
  }, [entries]);

  const analytics = useMemo(() => {
    const allEntries = entries || [];
    const dayKeys = new Set(allEntries.map(getDayKey).filter(Boolean));
    const moodTotals = allEntries.reduce(
      (totals, entry) => {
        const moodScore = Number(entry.moodScore);
        if (!Number.isFinite(moodScore)) return totals;
        if (moodScore >= 8) totals.vibrant += 1;
        else if (moodScore <= 3) totals.heavy += 1;
        else totals.balanced += 1;
        return totals;
      },
      { vibrant: 0, balanced: 0, heavy: 0 },
    );

    return { gardenDays: dayKeys.size, ...moodTotals };
  }, [entries]);

  const selectedEntry = selectedEntries[selectedEntryIndex] || null;
  const entryDate = selectedEntry?.createdAt || selectedEntry?.date;
  const formattedDate = entryDate ? new Date(entryDate).toLocaleDateString() : 'Unknown date';

  const openEntryContext = (entryContext) => {
    const entriesToReview = (Array.isArray(entryContext) ? entryContext : [entryContext])
      .filter(Boolean)
      .sort(
        (firstEntry, secondEntry) =>
          new Date(secondEntry.createdAt || secondEntry.date || 0).getTime() -
          new Date(firstEntry.createdAt || firstEntry.date || 0).getTime(),
      );

    if (!entriesToReview.length) return;
    setSelectedEntries(entriesToReview);
    setSelectedEntryIndex(0);
  };

  const closeEntryContext = () => {
    setSelectedEntries([]);
    setSelectedEntryIndex(0);
  };

  return (
    <div className="mt-8 w-full space-y-4">
      <section className="grid grid-cols-2 gap-3 rounded-2xl border border-emerald-500/15 bg-emerald-950/20 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.2)] backdrop-blur-md md:grid-cols-4">
        <div className="rounded-xl border border-emerald-500/10 bg-black/20 p-3">
          <p className="text-xs uppercase tracking-wider text-emerald-200/70">Garden Days</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-300">{analytics.gardenDays}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/10 bg-black/20 p-3">
          <p className="text-xs text-emerald-100">☀️ Vibrant Days</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-300">{analytics.vibrant}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/10 bg-black/20 p-3">
          <p className="text-xs text-green-100">⛅ Balanced Days</p>
          <p className="mt-1 text-2xl font-semibold text-green-300">{analytics.balanced}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/10 bg-black/20 p-3">
          <p className="text-xs text-teal-100">🌧️ Heavy Days</p>
          <p className="mt-1 text-2xl font-semibold text-teal-300">{analytics.heavy}</p>
        </div>
      </section>

      <GardenCalendar entries={entries} onSelectDay={openEntryContext} />

      <div className="relative h-[600px] w-full overflow-hidden rounded-2xl border border-white/5 bg-black/40">
        <nav className="absolute left-4 right-4 top-4 z-10 flex gap-2 overflow-x-auto rounded-2xl border border-emerald-500/20 bg-[#10251b]/80 p-2 shadow-lg backdrop-blur-md">
          {MOOD_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setActiveFilter(filter.id)}
              className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeFilter === filter.id
                  ? 'bg-gradient-to-r from-emerald-500 to-green-700 text-white shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                  : 'text-emerald-100/75 hover:bg-emerald-500/15 hover:text-emerald-100'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </nav>

        <GardenScene
          entries={lifecycleEntries}
          activeFilter={activeFilter}
          onSelect={openEntryContext}
          islandScene={islandScene}
          focusedTreeId={focusedTreeId}
          onFocusComplete={() => setFocusedTreeId(null)}
        />
      </div>

      {selectedEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-md bg-black/30">
          <div className="relative w-full max-w-3xl rounded-3xl border border-emerald-500/30 bg-black/60 p-8 shadow-2xl">
            <button
              onClick={closeEntryContext}
              className="absolute right-5 top-5 rounded-full border border-emerald-500/40 bg-black/70 px-4 py-2 text-sm text-emerald-200 transition hover:bg-emerald-500/10"
            >
              Close
            </button>

            <div className="space-y-4 text-white">
              <div className="space-y-1">
                <p className="text-sm uppercase tracking-[0.3em] text-green-300">Journal Entry</p>
                <h2 className="text-2xl font-semibold">Garden Memory</h2>
                <p className="text-sm text-emerald-200">{formattedDate}</p>
              </div>

              {selectedEntries.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {selectedEntries.map((entry, index) => (
                    <button
                      key={entry._id || `${entry.createdAt}-${index}`}
                      type="button"
                      onClick={() => setSelectedEntryIndex(index)}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        selectedEntryIndex === index
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-emerald-500/20 text-emerald-100/60 hover:bg-emerald-500/10'
                      }`}
                    >
                      Memory {index + 1}
                    </button>
                  ))}
                </div>
              )}

              <p className="whitespace-pre-wrap rounded-3xl border border-emerald-500/10 bg-white/5 p-6 text-lg leading-relaxed">
                {selectedEntry.text}
              </p>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl border border-emerald-500/10 bg-white/5 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-green-300">Mood Score</p>
                  <p className="mt-2 text-4xl font-bold">{selectedEntry.moodScore ?? '—'}</p>
                </div>

                <div className="rounded-3xl border border-emerald-500/10 bg-white/5 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-green-300">Persona</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {selectedEntry.persona || selectedEntry.aiPersona || 'Unknown'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (selectedEntry?._id) {
                    setFocusedTreeId(selectedEntry._id);
                    closeEntryContext();
                  }
                }}
                className="w-full py-3.5 mt-6 rounded-full font-bold transition-all duration-300 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-green-700 hover:from-emerald-400 hover:to-green-600 text-white hover:shadow-[0_0_25px_rgba(16,185,129,0.45)] hover:scale-[1.01] cursor-pointer"
              >
                <span>Take me to the tree 🌳</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

useGLTF.preload('/models/island.glb');