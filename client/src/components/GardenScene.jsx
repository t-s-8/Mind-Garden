import React, { useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, ContactShadows } from '@react-three/drei';
import Tree from './Tree';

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

// Camera transition controller using R3F useFrame
function CameraController({ focusedTreeId, treePositions, onFocusComplete, controlsRef }) {
  const { camera } = useThree();
  const focusStartTime = useRef(null);
  const startCameraPos = useRef(new THREE.Vector3());
  const startTargetPos = useRef(new THREE.Vector3());
  const targetTreePos = useRef(null);

  useEffect(() => {
    if (focusedTreeId && treePositions.has(focusedTreeId)) {
      targetTreePos.current = treePositions.get(focusedTreeId);
      focusStartTime.current = null; // Mark start time to be set on next frame

      // Save start positions
      startCameraPos.current.copy(camera.position);
      if (controlsRef.current) {
        startTargetPos.current.copy(controlsRef.current.target);
        // Disable auto-rotation during animation
        controlsRef.current.autoRotate = false;
      }
    }
  }, [focusedTreeId, treePositions, camera, controlsRef]);

  useFrame((state, delta) => {
    if (!focusedTreeId || !targetTreePos.current) return;

    if (focusStartTime.current === null) {
      focusStartTime.current = state.clock.getElapsedTime();
    }

    const elapsed = state.clock.getElapsedTime() - focusStartTime.current;
    const duration = 1.8; // 1.8 seconds transition time
    const t = Math.min(elapsed / duration, 1.0);

    // Easing: easeInOutCubic
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const targetPos = targetTreePos.current;
    // We target slightly up the tree trunk for a better viewing angle
    const destTarget = new THREE.Vector3(targetPos.x, targetPos.y + 1.2, targetPos.z);
    // Camera focuses slightly offset to show the tree canopy
    const destCamera = new THREE.Vector3(targetPos.x + 5, targetPos.y + 4, targetPos.z + 5);

    // Interpolate controls target
    if (controlsRef.current) {
      controlsRef.current.target.lerpVectors(startTargetPos.current, destTarget, ease);
    }

    // Interpolate camera position
    camera.position.lerpVectors(startCameraPos.current, destCamera, ease);

    if (controlsRef.current) {
      controlsRef.current.update();
    }

    // Check if transition is complete
    if (t >= 1.0) {
      targetTreePos.current = null;
      if (onFocusComplete) onFocusComplete();
    }
  });

  return null;
}

export function GardenScene({ entries, activeFilter, onSelect, islandScene, focusedTreeId, onFocusComplete }) {
  const islandRef = useRef(null);
  const controlsRef = useRef(null);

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
    const placedPositions = [];
    const minDistance = 1.2; // Minimum distance between tree trunks to prevent overlaps
    const seaLevel = 0.05;   // Prevent trees from spawning below sea level (near shorelines)

    let slotIndex = 0;
    entries.forEach((entry) => {
      if (!entry?._id) return;

      let assigned = false;
      let attempts = 0;

      // 1. Try finding a structured grid slot that satisfies placement constraints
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
          if (y >= seaLevel) {
            // Collision detection with already placed trees
            const isColliding = placedPositions.some((p) => {
              const dx = p.x - x;
              const dz = p.z - z;
              return Math.sqrt(dx * dx + dz * dz) < minDistance;
            });

            if (!isColliding) {
              const pos = { x, y, z };
              map.set(entry._id, pos);
              placedPositions.push(pos);
              assigned = true;
            }
          }
        }
      }

      // 2. If slots are exhausted or too crowded, dynamically seek randomized positions above sea level
      const random = seededRandom(stableHash(entry._id));
      while (!assigned && attempts < 100) {
        attempts += 1;
        const angle = random() * Math.PI * 2;
        const radius = GRID_MIN_RADIUS + random() * (GRID_MAX_RADIUS * 1.5 - GRID_MIN_RADIUS);
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;

        raycaster.set(new THREE.Vector3(x, 100, z), down);
        const intersects = raycaster.intersectObject(islandScene, true);

        if (intersects.length) {
          const y = intersects[0].point.y;
          if (y >= seaLevel) {
            const isColliding = placedPositions.some((p) => {
              const dx = p.x - x;
              const dz = p.z - z;
              return Math.sqrt(dx * dx + dz * dz) < minDistance;
            });

            if (!isColliding) {
              const pos = { x, y, z };
              map.set(entry._id, pos);
              placedPositions.push(pos);
              assigned = true;
            }
          }
        }
      }

      // 3. Absolute Fallback: Place it at a deterministic random position on the land surface
      if (!assigned) {
        const fallbackX = (random() * 2 - 1) * GRID_MAX_RADIUS;
        const fallbackZ = (random() * 2 - 1) * GRID_MAX_RADIUS;
        raycaster.set(new THREE.Vector3(fallbackX, 100, fallbackZ), down);
        const intersects = raycaster.intersectObject(islandScene, true);
        const y = intersects.length ? intersects[0].point.y : 0.0;
        const pos = { x: fallbackX, y: Math.max(y, 0.0), z: fallbackZ };
        map.set(entry._id, pos);
        placedPositions.push(pos);
      }
    });

    return map;
  }, [entries, islandScene]);

  // Keep auto-rotation enabled initially but turn it off if focused
  const shouldAutoRotate = !focusedTreeId;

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

      <OrbitControls
        ref={controlsRef}
        enableZoom
        enablePan
        autoRotate={shouldAutoRotate}
        autoRotateSpeed={2}
        dampingFactor={0.05}
        enableDamping
      />

      <CameraController
        focusedTreeId={focusedTreeId}
        treePositions={treePositions}
        onFocusComplete={onFocusComplete}
        controlsRef={controlsRef}
      />
    </Canvas>
  );
}

export default GardenScene;