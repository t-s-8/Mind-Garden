import React, { useEffect, useState, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, ContactShadows } from '@react-three/drei';
import Tree from './Tree';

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

function GrassyBase({ scene, forwardRef }) {
  useEffect(() => {
    if (!scene) return;
    scene.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
    });
  }, [scene]);

  // Scale down the island and position it below the spiral to act as a floating centerpiece foundation
  return <primitive ref={forwardRef} object={scene} position={[0, -4.5, 0]} scale={[0.55, 0.55, 0.55]} />;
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
    // Target the tree trunk center
    const destTarget = new THREE.Vector3(targetPos.x, targetPos.y + 1.2, targetPos.z);
    // Position the camera slightly offset from the target tree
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

  // Math-driven spacing layout algorithm: Fermat's Fibonacci Spiral
  // Position is fully deterministic based on the entry's chronological index
  const treePositions = useMemo(() => {
    const map = new Map();
    if (!entries?.length) return map;

    const goldenAngle = 137.5 * (Math.PI / 180); // ~2.399963 radians (Golden Angle)
    const spacing = 4.0; // Distance modifier between adjacent elements

    entries.forEach((entry, i) => {
      if (!entry?._id) return;

      // Fermat's spiral: r = c * sqrt(i)
      const r = spacing * Math.sqrt(i + 1);
      const theta = i * goldenAngle;

      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      const y = i * 0.5; // Steadily ascend Y coordinate per tree (Stepped Greenhouse design)

      map.set(entry._id, { x, y, z });
    });

    return map;
  }, [entries]);

  // Center target height at the exact vertical midpoint of our spiral tower
  const midHeight = useMemo(() => {
    if (!entries?.length) return 0;
    return ((entries.length - 1) * 0.5) / 2;
  }, [entries]);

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
        {/* Floating foundation centerpiece at bottom */}
        <GrassyBase scene={islandScene} forwardRef={islandRef} />

        {(entries || []).map((entry) => {
          const pos = treePositions.get(entry._id) || { x: 0, y: 0, z: 0 };
          const isVisible = matchesMoodFilter(entry, activeFilter);

          return (
            <group key={entry._id}>
              {/* Stepping Stone Platform under tree */}
              {isVisible && (
                <mesh position={[pos.x, pos.y - 0.1, pos.z]} receiveShadow castShadow>
                  <cylinderGeometry args={[1.6, 1.7, 0.25, 32]} />
                  <meshStandardMaterial
                    color="#111c14" // Deep slate black
                    roughness={0.7}
                    metalness={0.2}
                    emissive="#10b981"
                    emissiveIntensity={0.06} // Elegant emerald outline glow
                  />
                </mesh>
              )}

              {/* The Tree */}
              <group position={[pos.x, pos.y, pos.z]}>
                <Tree
                  moodScore={entry.moodScore}
                  growthScale={entry.growthScale}
                  color={entry.color}
                  lifecycle={entry.lifecycle}
                  ageGroup={getAgeGroup(entry.lifecycle?.stage)}
                  isVisible={isVisible}
                  entry={entry}
                  onSelect={onSelect}
                />
              </group>
            </group>
          );
        })}
      </group>

      <ContactShadows opacity={0.3} scale={25} blur={3} far={10} position={[0, -1.2, 0]} />

      <OrbitControls
        ref={controlsRef}
        enableZoom
        enablePan
        target={[0, midHeight, 0]} // Pivot centered dynamically on the midpoint height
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