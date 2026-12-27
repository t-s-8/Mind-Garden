import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { matchesMoodFilter } from '../../lib/mood.js';
import { DEMO_ENTRIES, PLANT_R, TREE_SINK, getCrowdScale } from './placement.js';
import { resolveSurfacePoint } from './height.js';
import { useCanonicalIsland } from './useCanonicalIsland.js';
import { Island } from './Island.jsx';
import { Tree } from './Tree.jsx';
import { CameraRig, computeFitCamera } from './CameraRig.js';
import { captureTreeThumbnail } from './thumbnails.js';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function PreviewOrbit({ radius = 1.0, active = true }) {
  const { camera, invalidate } = useThree();
  const angleRef = useRef(Math.atan2(0.72, 0.62));
  const lastTimeRef = useRef(null);

  const fit = useMemo(() => {
    const fov = camera && 'fov' in camera ? camera.fov : 45;
    return computeFitCamera(fov, radius);
  }, [camera, radius]);

  useEffect(() => {
    const horizDist = Math.hypot(fit.position[0], fit.position[2]);
    camera.position.set(
      Math.cos(angleRef.current) * horizDist,
      fit.position[1],
      Math.sin(angleRef.current) * horizDist,
    );
    camera.lookAt(fit.target[0], fit.target[1], fit.target[2]);
    invalidate();
  }, [camera, fit, invalidate]);

  useEffect(() => {
    if (!active) {
      lastTimeRef.current = null;
      return undefined;
    }

    let rafId = 0;
    const horizDist = Math.hypot(fit.position[0], fit.position[2]);
    const radPerSec = (Math.PI * 2) / 40;

    const tick = (now) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.1);
      lastTimeRef.current = now;

      angleRef.current += radPerSec * dt;
      camera.position.set(
        Math.cos(angleRef.current) * horizDist,
        fit.position[1],
        Math.sin(angleRef.current) * horizDist,
      );
      camera.lookAt(fit.target[0], fit.target[1], fit.target[2]);
      invalidate();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastTimeRef.current = null;
    };
  }, [active, camera, fit, invalidate]);

  return null;
}

function GardenScene({
  entries,
  activeFilter,
  onSelect,
  focusEntryId,
  onFocusComplete,
  mode,
  autoSpin,
  resetSignal,
  onResetComplete,
  plantedId,
  isPointerOverCanvas,
  prefersReducedMotion,
}) {
  const { island, meshes, radius } = useCanonicalIsland();
  const isPreview = mode === 'preview';
  const crowdScale = getCrowdScale(entries.length);

  const treePositions = useMemo(() => {
    const map = new Map();
    if (!meshes || meshes.length === 0) return map;
    for (const entry of entries) {
      const point = resolveSurfacePoint(meshes, entry.placement, PLANT_R);
      if (point) {
        map.set(entry.id, [point.x, point.y, point.z]);
      }
    }
    return map;
  }, [entries, meshes]);

  const focusedPosition = useMemo(() => {
    if (!focusEntryId) return null;
    const pos = treePositions.get(focusEntryId);
    if (!pos) return null;
    return [pos[0], pos[1] - TREE_SINK, pos[2]];
  }, [focusEntryId, treePositions]);

  const entryLookup = useMemo(() => {
    const map = new Map();
    for (const entry of entries) {
      map.set(entry.id, entry);
    }
    return map;
  }, [entries]);

  const handleTreeSceneReady = useCallback(
    (entryId, scene) => {
      if (isPreview) return;
      const entry = entryLookup.get(entryId);
      if (!entry || !matchesMoodFilter(entry, activeFilter)) return;
      captureTreeThumbnail(entry.id, scene, entry.ageGroup, entry.growthScale, entry.color);
    },
    [entryLookup, activeFilter, isPreview],
  );

  return (
    <>
      <fog attach="fog" args={['#14211B', 2.2, 6.0]} />

      <hemisphereLight args={['#B9D3C6', '#2A3A30', 0.55]} />
      <directionalLight
        color="#FFE0B0"
        intensity={1.6}
        position={[3, 5, 2]}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2}
        shadow-camera-bottom={-2}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-bias={-0.0005}
      />
      <directionalLight color="#9DBFC4" intensity={0.35} position={[-4, 2, -3]} />

      <group name="garden" position={[0, 0, 0]} rotation={[0, 0, 0]} scale={[1, 1, 1]}>
        <group name="island" position={[0, 0, 0]} rotation={[0, 0, 0]} scale={[1, 1, 1]}>
          <Island island={island} />
          {entries.map((entry) => {
            const pos = treePositions.get(entry.id);
            if (!pos) return null;
            const visible = matchesMoodFilter(entry, activeFilter);
            return (
              <Tree
                key={entry.id}
                entry={entry}
                position={pos}
                crowdScale={crowdScale}
                isVisible={visible}
                isPlanted={Boolean(plantedId && entry.id === plantedId)}
                interactive={!isPreview}
                prefersReducedMotion={prefersReducedMotion}
                onSelect={onSelect}
                onSceneReady={handleTreeSceneReady}
              />
            );
          })}
        </group>

        <ContactShadows
          opacity={0.35}
          scale={2.6}
          blur={2.4}
          far={1.2}
          position={[0, 0.001, 0]}
        />
      </group>

      {isPreview ? (
        <PreviewOrbit
          radius={radius}
          active={Boolean(autoSpin) && !isPointerOverCanvas && !prefersReducedMotion}
        />
      ) : (
        <CameraRig
          radius={radius}
          focusEntryId={focusEntryId}
          focusPosition={focusedPosition}
          onFocusComplete={onFocusComplete}
          resetSignal={resetSignal}
          onResetComplete={onResetComplete}
          autoSpin={autoSpin}
          isPointerOverCanvas={isPointerOverCanvas}
          interactive
          prefersReducedMotion={prefersReducedMotion}
        />
      )}
    </>
  );
}

function GardenFallback({ message }) {
  return (
    <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-[#EFE8DA]/80">
      <p>{message}</p>
    </div>
  );
}

export function GardenCanvas({
  entries = [],
  activeFilter = 'all',
  onSelect,
  focusEntryId = null,
  onFocusComplete,
  mode = 'interactive',
  autoSpin = true,
  resetSignal = 0,
  onResetComplete,
  showDemoWhenEmpty = false,
  plantedId = null,
}) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [isPointerOverCanvas, setIsPointerOverCanvas] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const isPreview = mode === 'preview';
  const usingDemo = showDemoWhenEmpty && (!entries || entries.length === 0);
  const renderedEntries = usingDemo ? DEMO_ENTRIES : entries;

  const ariaLabel = useMemo(() => {
    if (usingDemo) {
      return 'Preview garden, 3 trees on a quiet floating island';
    }
    const count = renderedEntries.length;
    if (count === 0) {
      return 'Your garden is empty. Write your first entry to plant a tree.';
    }
    if (count === 1) {
      return 'Your garden, 1 tree, newest at the centre';
    }
    return `Your garden, ${count} trees, newest at the centre`;
  }, [renderedEntries.length, usingDemo]);

  const handleCreated = useCallback(({ gl }) => {
    const dom = gl?.domElement;
    if (!dom) return;
    const onLost = (event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onLost, false);
    dom.addEventListener('webglcontextrestored', onRestored, false);
  }, []);

  const errorFallback = (
    <GardenFallback message="The 3D garden view is unavailable in this browser. Your entries are still safe in the gallery below." />
  );

  return (
    <div
      className="mg-world-bg relative h-full w-full overflow-hidden"
      role="img"
      aria-label={ariaLabel}
      onPointerEnter={() => setIsPointerOverCanvas(true)}
      onPointerLeave={() => setIsPointerOverCanvas(false)}
    >
      <CanvasErrorBoundary fallback={errorFallback}>
        <Canvas
          dpr={[1, 2]}
          shadows="soft"
          frameloop={isPreview ? 'demand' : 'always'}
          camera={{ fov: 45, near: 0.05, far: 40, position: [1.8, 1.6, 2.1] }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={handleCreated}
        >
          <Suspense fallback={null}>
            <GardenScene
              entries={renderedEntries}
              activeFilter={activeFilter}
              onSelect={onSelect}
              focusEntryId={focusEntryId}
              onFocusComplete={onFocusComplete}
              mode={mode}
              autoSpin={autoSpin}
              resetSignal={resetSignal}
              onResetComplete={onResetComplete}
              plantedId={plantedId}
              isPointerOverCanvas={isPointerOverCanvas}
              prefersReducedMotion={prefersReducedMotion}
            />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>

      {contextLost && (
        <div className="mg-world-bg absolute inset-0 z-20">
          <GardenFallback message="Graphics context paused. Restoring your 3D garden…" />
        </div>
      )}
    </div>
  );
}

export default GardenCanvas;
