import React, { useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars, ContactShadows, useGLTF } from '@react-three/drei';
import Tree from './Tree';
import GardenCalendar from './GardenCalendar';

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

function getAgeGroup(lifecycleStage) {
  if (lifecycleStage === 'newest') return 'young';
  if (lifecycleStage === 'oldest') return 'elderly';
  return 'mature';
}

function matchesMoodFilter(entry, filter) {
  if (filter === 'all') return true;
  const moodScore = Number(entry.moodScore);
  if (!Number.isFinite(moodScore)) return false;

  if (filter === 'excellent') return moodScore >= 8;
  if (filter === 'good') return moodScore >= 6 && moodScore <= 7;
  if (filter === 'neutral') return moodScore >= 4 && moodScore <= 5;
  return moodScore <= 3;
}

function getDayKey(entry) {
  const timestamp = new Date(entry.createdAt || entry.date || '').getTime();
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp).toLocaleDateString('en-CA');
}

const GRID_COLUMNS = 15;
const GRID_ROWS = 15;
const GRID_SPACING = 2.0;
const GRID_MIN_RADIUS = 0.5;
const GRID_MAX_RADIUS = 8.5;
const GRID_ORDER_SEED = 19871234;

const GRID_SLOTS = (() => {
  const slots = [];
  const halfWidth = ((GRID_COLUMNS - 1) * GRID_SPACING) / 2;
  const halfDepth = ((GRID_ROWS - 1) * GRID_SPACING) / 2;

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLUMNS; col += 1) {
      const x = col * GRID_SPACING - halfWidth;
      const z = row * GRID_SPACING - halfDepth;
      const distance = Math.sqrt(x * x + z * z);

      if (distance >= GRID_MIN_RADIUS && distance <= GRID_MAX_RADIUS) {
        slots.push({ x, z });
      }
    }
  }

  return slots;
})();

function stableHash(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function stableShuffle(items, seed) {
  const result = [...items];
  const random = seededRandom(seed);

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function getIdJitter(id, maxOffset = 0.4) {
  const hash = stableHash(id);
  const x = ((hash & 0xffff) / 0xffff) * 2 - 1;
  const z = (((hash >>> 16) & 0xffff) / 0xffff) * 2 - 1;
  return { x: x * maxOffset, z: z * maxOffset };
}

function GrassyBase({ scene, forwardRef }) {
  useEffect(() => {
    if (!scene) return;
    scene.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
    });
  }, [scene]);

  return <primitive ref={forwardRef} object={scene} position={[0, 0, 0]} scale={[1, 1, 1]} />;
}

function GardenScene({ entries, activeFilter, onSelect, islandScene }) {
  const islandRef = useRef(null);

  const treePositions = useMemo(() => {
    if (!islandScene || !entries?.length) {
      return new Map();
    }

    // Force update matrix world so that child mesh bounding boxes are updated for raycasting
    islandScene.updateMatrixWorld(true);

    const raycaster = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const orderedSlots = stableShuffle(GRID_SLOTS, GRID_ORDER_SEED);
    const map = new Map();

    let slotIndex = 0;
    entries.forEach((entry) => {
      if (!entry?._id) return;

      let assigned = false;
      while (slotIndex < orderedSlots.length && !assigned) {
        const slot = orderedSlots[slotIndex];
        slotIndex += 1;

        const jitter = getIdJitter(entry._id);
        const x = slot.x + jitter.x;
        const z = slot.z + jitter.z;

        raycaster.set(new THREE.Vector3(x, 100, z), down);
        const intersects = raycaster.intersectObject(islandScene, true);

        if (intersects.length) {
          const y = intersects[0].point.y;
          // Keep the tree if it lands safely above water/sea level
          if (y >= 0.0) {
            map.set(entry._id, { x, y, z });
            assigned = true;
          }
        }
      }

      // Safe fallback: distribute trees across unique slots to prevent central overlaps
      if (!assigned) {
        const slot = orderedSlots[entries.indexOf(entry) % orderedSlots.length] || { x: 0, z: 0 };
        const jitter = getIdJitter(entry._id);
        map.set(entry._id, { x: slot.x + jitter.x, y: 0.0, z: slot.z + jitter.z });
      }
    });

    return map;
  }, [entries, islandScene]);

  return (
    <Canvas camera={{ position: [20, 14, 24], fov: 50 }} shadows>
      <ambientLight intensity={0.6} color="#ffffff" />
      <directionalLight
        position={[12, 18, 12]}
        intensity={0.9}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={120}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />

      <Stars radius={120} depth={50} count={800} factor={4} fade speed={1} />

      <group position={[0, -0.5, 0]}>
        <GrassyBase scene={islandScene} forwardRef={islandRef} />

        {(entries || []).map((entry) => {
          const pos = treePositions.get(entry._id) || { x: 0, y: 0, z: 0 };
          return (
            <group key={entry._id} position={[pos.x, pos.y, pos.z]}>
              <Tree
                moodScore={entry.moodScore}
                growthScale={entry.growthScale}
                color={entry.color}
                lifecycle={entry.lifecycle}
                ageGroup={getAgeGroup(entry.lifecycle?.stage)}
                isVisible={matchesMoodFilter(entry, activeFilter)}
                entry={entry}
                onSelect={onSelect}
              />
            </group>
          );
        })}
      </group>

      <ContactShadows opacity={0.3} scale={25} blur={3} far={10} position={[0, -1.2, 0]} />

      <OrbitControls enableZoom enablePan autoRotate autoRotateSpeed={2} dampingFactor={0.05} enableDamping />
    </Canvas>
  );
}

export default function Garden({ entries }) {
  const [selectedEntries, setSelectedEntries] = useState([]);
  const [selectedEntryIndex, setSelectedEntryIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState('all');

  const { scene: islandScene } = useGLTF('/models/island.glb');

  const lifecycleEntries = useMemo(() => {
    const sortedEntries = [...(entries || [])].sort((firstEntry, secondEntry) => {
      const firstDate = new Date(firstEntry.createdAt || 0).getTime();
      const secondDate = new Date(secondEntry.createdAt || 0).getTime();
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

useGLTF.preload('/models/island.glb');