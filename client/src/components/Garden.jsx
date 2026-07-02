import React, { useState, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import Tree from './Tree';
import GrowthCard from './GrowthCard';

// Deterministic hash function to generate stable positions from _id
function hashIdToPosition(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    const char = id.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }

  const seededRandom = (seed) => {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };

  const angle = seededRandom(hash) * Math.PI * 2;
  const distance = seededRandom(hash + 1000) * 6.5;

  const x = Math.cos(angle) * distance;
  const z = Math.sin(angle) * distance;

  return { x, z };
}

function GrassyBase() {
  return (
    <group>
      <mesh position={[0, -0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[8, 8, 1, 32]} />
        <meshStandardMaterial
          color="#7cfc00"
          roughness={0.7}
          metalness={0.1}
          emissive="#4a7c00"
          emissiveIntensity={0.2}
        />
      </mesh>

      <mesh position={[0, -1, 0]} receiveShadow>
        <cylinderGeometry args={[8.2, 8.2, 0.1, 32]} />
        <meshStandardMaterial color="#000000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

function GardenScene({ entries, onSelect }) {
  const positions = useMemo(() => {
    const map = new Map();
    (entries || []).forEach((entry) => {
      map.set(entry._id, hashIdToPosition(entry._id));
    });
    return map;
  }, [entries]);

  return (
    <Canvas camera={{ position: [12, 8, 15], fov: 50 }} shadows>
      <ambientLight intensity={0.6} color="#ffffff" />
      <directionalLight
        position={[10, 15, 10]}
        intensity={0.8}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={50}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />

      <Stars radius={100} depth={50} count={1000} factor={4} fade speed={1} />

      <GrassyBase />

      {entries.map((entry) => {
        const pos = positions.get(entry._id) || { x: 0, z: 0 };
        return (
          <group key={entry._id} position={[pos.x, 0, pos.z]}>
            <Tree
              moodScore={entry.moodScore}
              growthScale={entry.growthScale}
              color={entry.color}
              entry={entry}
              onSelect={onSelect}
            />
          </group>
        );
      })}

      <ContactShadows opacity={0.3} scale={25} blur={3} far={10} position={[0, -1.2, 0]} />

      <OrbitControls
        enableZoom
        enablePan
        autoRotate
        autoRotateSpeed={2}
        dampingFactor={0.05}
        enableDamping
      />
    </Canvas>
  );
}

export default function Garden({ entries }) {
  const [selectedEntry, setSelectedEntry] = useState(null);

  const formattedDate = selectedEntry
    ? new Date(selectedEntry.createdAt || selectedEntry.date || Date.now()).toLocaleDateString()
    : null;

  return (
    <div className="relative h-[600px] w-full rounded-2xl overflow-hidden bg-black/40 mt-8 border border-white/5">
      <GardenScene entries={entries} onSelect={setSelectedEntry} />

      {selectedEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-md bg-black/30">
          <div className="relative w-full max-w-3xl rounded-3xl border border-orange-500/30 bg-black/60 p-8 shadow-2xl">
            <button
              onClick={() => setSelectedEntry(null)}
              className="absolute right-5 top-5 rounded-full border border-orange-500/40 bg-black/70 px-4 py-2 text-sm text-orange-200 transition hover:bg-orange-500/10"
            >
              Close
            </button>

            <div className="space-y-4 text-white">
              <div className="space-y-1">
                <p className="text-sm uppercase tracking-[0.3em] text-orange-300">Journal Entry</p>
                <h2 className="text-2xl font-semibold">Garden Memory</h2>
                <p className="text-sm text-orange-200">{formattedDate}</p>
              </div>

              <p className="whitespace-pre-wrap rounded-3xl border border-orange-500/10 bg-white/5 p-6 text-lg leading-relaxed">
                {selectedEntry.text}
              </p>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl border border-orange-500/10 bg-white/5 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-orange-300">Mood Score</p>
                  <p className="mt-2 text-4xl font-bold">{selectedEntry.moodScore ?? '—'}</p>
                </div>

                <div className="rounded-3xl border border-orange-500/10 bg-white/5 p-5">
                  <p className="text-xs uppercase tracking-[0.2em] text-orange-300">Persona</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {selectedEntry.persona || selectedEntry.aiPersona || 'Unknown'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedEntry && <GrowthCard entry={selectedEntry} onClose={() => setSelectedEntry(null)} />}
    </div>
  );
}