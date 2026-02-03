import React, { useState, useMemo, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import Tree from './Tree';
import GrowthCard from './GrowthCard';

// Deterministic hash function to generate stable positions from _id
function hashIdToPosition(id) {
  // Simple hash function to convert MongoDB _id to a consistent number
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    const char = id.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }

  // Use hash to generate pseudo-random but consistent values
  const seededRandom = (seed) => {
    const x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };

  // Generate angle and distance within the circular base (radius 7.5 to stay within 8)
  const angle = seededRandom(hash) * Math.PI * 2;
  const distance = seededRandom(hash + 1000) * 6.5; // Max distance 6.5 (leaves 1.5 unit margin)

  const x = Math.cos(angle) * distance;
  const z = Math.sin(angle) * distance;

  return { x, z };
}

// Grassy Base Component
function GrassyBase() {
  return (
    <group>
      {/* Main floating island - CylinderGeometry for low-poly grassy look */}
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

      {/* Shadow under the island */}
      <mesh position={[0, -1, 0]} receiveShadow>
        <cylinderGeometry args={[8.2, 8.2, 0.1, 32]} />
        <meshStandardMaterial color="#000000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

export default function Garden({ entries }) {
  const [selectedEntry, setSelectedEntry] = useState(null);

  // Stable positions map so positions don't get re-calculated on modal open/close
  const positions = useMemo(() => {
    const m = new Map();
    (entries || []).forEach((entry) => {
      m.set(entry._id, hashIdToPosition(entry._id));
    });
    return m;
  }, [entries]);

  // Stable onSelect callback so Tree memoization isn't invalidated each render
  const handleSelect = useCallback((e) => {
    setSelectedEntry(e);
  }, []);

  return (
    <div className="relative h-[600px] w-full rounded-2xl overflow-hidden bg-black/40 mt-8 border border-white/5">
      <Canvas
        camera={{ position: [12, 8, 15], fov: 50 }}
        shadows
      >
        {/* Lighting System */}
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

        {/* Starfield background */}
        <Stars radius={100} depth={50} count={1000} factor={4} fade speed={1} />

        {/* Grassy floating island base */}
        <GrassyBase />

        {/* Render trees on the island with deterministic positioning */}
        {entries.map((entry) => {
          const pos = positions.get(entry._id) || { x: 0, z: 0 };
          return (
            <group key={entry._id} position={[pos.x, 0, pos.z]}>
              <Tree
                moodScore={entry.moodScore}
                growthScale={entry.growthScale}
                color={entry.color}
                entry={entry}
                onSelect={handleSelect}
              />
            </group>
          );
        })}

        {/* Soft shadow plane for atmosphere */}
        <ContactShadows opacity={0.3} scale={25} blur={3} far={10} position={[0, -1.2, 0]} />

        {/* Orbit Controls for interaction */}
        <OrbitControls
          enableZoom={true}
          enablePan={true}
          autoRotate={true}
          autoRotateSpeed={2}
          dampingFactor={0.05}
          enableDamping={true}
        />
      </Canvas>

      {/* Growth Card Modal overlay */}
      {selectedEntry && (
        <GrowthCard entry={selectedEntry} onClose={() => setSelectedEntry(null)} />
      )}
    </div>
  );
}