import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

// 0.35 rad/s mapped to three-stdlib OrbitControls autoRotateSpeed (2π / 60 rad/s per unit).
const AUTO_ROTATE_SPEED = 0.35 / ((Math.PI * 2) / 60);
const TRANSITION_MS = 700;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function computeFitCamera(fovDeg = 45, radius = 1.0) {
  const safeFov = Number.isFinite(fovDeg) && fovDeg > 0 ? fovDeg : 45;
  const safeRadius = Number.isFinite(radius) && radius > 0 ? radius : 1.0;
  const dist = (safeRadius / Math.tan((safeFov * Math.PI) / 360)) * 1.25;
  return {
    dist,
    position: [dist * 0.62, dist * 0.55, dist * 0.72],
    target: [0, 0.1, 0],
    minDistance: dist * 0.45,
    maxDistance: dist * 1.8,
    maxPolarAngle: Math.PI * 0.49,
  };
}

export function CameraRig({
  radius = 1.0,
  focusEntryId = null,
  focusPosition = null,
  onFocusComplete,
  resetSignal = 0,
  onResetComplete,
  autoSpin = true,
  isPointerOverCanvas = false,
  interactive = true,
  prefersReducedMotion = false,
}) {
  const { camera, size, gl, get } = useThree();
  const [userInteracting, setUserInteracting] = useState(false);

  const transitionRef = useRef(null);
  const lastFocusIdRef = useRef(null);
  const lastResetRef = useRef(resetSignal);
  const hasFittedRef = useRef(false);
  const focusEntryIdRef = useRef(focusEntryId);

  useEffect(() => {
    focusEntryIdRef.current = focusEntryId;
  }, [focusEntryId]);

  const fit = useMemo(() => {
    const fov = camera && 'fov' in camera ? camera.fov : 45;
    return computeFitCamera(fov, radius);
  }, [camera, radius]);

  const applyImmediate = useCallback(
    (posArr, targetArr) => {
      camera.position.set(posArr[0], posArr[1], posArr[2]);
      const controls = get().controls;
      if (controls && controls.target) {
        controls.target.set(targetArr[0], targetArr[1], targetArr[2]);
        controls.update();
      } else {
        camera.lookAt(targetArr[0], targetArr[1], targetArr[2]);
      }
    },
    [camera, get],
  );

  const startTransition = useCallback(
    (toPos, toTarget, onDone) => {
      if (prefersReducedMotion) {
        transitionRef.current = null;
        applyImmediate(toPos, toTarget);
        if (typeof onDone === 'function') onDone();
        return;
      }

      const controls = get().controls;
      const currentTarget =
        controls && controls.target
          ? controls.target.clone()
          : new THREE.Vector3(0, 0.1, 0);

      transitionRef.current = {
        elapsed: 0,
        duration: TRANSITION_MS / 1000,
        fromPos: camera.position.clone(),
        toPos: new THREE.Vector3(toPos[0], toPos[1], toPos[2]),
        fromTarget: currentTarget,
        toTarget: new THREE.Vector3(toTarget[0], toTarget[1], toTarget[2]),
        onDone,
      };
    },
    [applyImmediate, camera, get, prefersReducedMotion],
  );

  const fitToViewport = useCallback(() => {
    applyImmediate(fit.position, fit.target);
  }, [applyImmediate, fit]);

  // Fit on mount and on resize when not actively focused on a tree.
  useEffect(() => {
    if (!hasFittedRef.current) {
      hasFittedRef.current = true;
      fitToViewport();
      return;
    }
    if (!focusEntryIdRef.current && !transitionRef.current) {
      fitToViewport();
    }
  }, [size.width, size.height, fitToViewport]);

  // Smooth transition to a focused tree when focusEntryId changes.
  useEffect(() => {
    if (!focusEntryId) {
      lastFocusIdRef.current = null;
      return;
    }
    if (!focusPosition || focusEntryId === lastFocusIdRef.current) return;
    lastFocusIdRef.current = focusEntryId;

    const treePos = new THREE.Vector3(
      focusPosition[0],
      focusPosition[1],
      focusPosition[2],
    );
    const targetVec = treePos.clone().add(new THREE.Vector3(0, 0.22, 0));
    const dir = camera.position.clone().sub(treePos);
    if (dir.lengthSq() < 1e-6) {
      dir.set(0.62, 0.55, 0.72);
    }
    dir.normalize();

    const offset = size.width < 640 ? 0.85 : 0.55;
    const destPos = treePos.clone().addScaledVector(dir, offset);
    destPos.y = Math.max(destPos.y, treePos.y + 0.24);

    startTransition(
      [destPos.x, destPos.y, destPos.z],
      [targetVec.x, targetVec.y, targetVec.z],
      onFocusComplete,
    );
  }, [focusEntryId, focusPosition, camera, size.width, startTransition, onFocusComplete]);

  // Smooth reset when resetSignal increments.
  useEffect(() => {
    if (resetSignal === lastResetRef.current) return;
    lastResetRef.current = resetSignal;
    lastFocusIdRef.current = null;
    startTransition(fit.position, fit.target, onResetComplete);
  }, [resetSignal, fit, startTransition, onResetComplete]);

  // Track pointerdown on the canvas element to pause idle orbit immediately.
  useEffect(() => {
    const dom = gl?.domElement;
    if (!dom || !interactive) return undefined;

    const handleDown = () => {
      transitionRef.current = null;
      setUserInteracting(true);
    };
    const handleUp = () => {
      setUserInteracting(false);
    };

    dom.addEventListener('pointerdown', handleDown);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      dom.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [gl, interactive]);

  useFrame((_, delta) => {
    const active = transitionRef.current;
    if (!active) return;

    active.elapsed += Math.min(delta, 0.05);
    const t = Math.min(1, active.elapsed / active.duration);
    const k = easeInOutCubic(t);

    camera.position.lerpVectors(active.fromPos, active.toPos, k);
    const controls = get().controls;
    if (controls && controls.target) {
      controls.target.lerpVectors(active.fromTarget, active.toTarget, k);
      controls.update();
    } else {
      camera.lookAt(active.toTarget);
    }

    if (t >= 1) {
      const done = active.onDone;
      transitionRef.current = null;
      if (typeof done === 'function') done();
    }
  });

  if (!interactive) return null;

  const shouldAutoRotate =
    Boolean(autoSpin) &&
    !userInteracting &&
    !isPointerOverCanvas &&
    !focusEntryId &&
    !prefersReducedMotion;

  return React.createElement(OrbitControls, {
    makeDefault: true,
    enableDamping: true,
    dampingFactor: 0.08,
    enablePan: false,
    minDistance: fit.minDistance,
    maxDistance: fit.maxDistance,
    maxPolarAngle: fit.maxPolarAngle,
    autoRotate: shouldAutoRotate,
    autoRotateSpeed: AUTO_ROTATE_SPEED,
  });
}

export default CameraRig;
