import * as THREE from 'three';
import { PLANT_R, polarToXZ } from './placement.js';

const raycaster = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);
const rayOrigin = new THREE.Vector3();
const tempBox = new THREE.Box3();
const aggregateBox = new THREE.Box3();

const FALLBACK_STEP = 0.05;
const MAX_FALLBACK_STEPS = 8;

let hasLoggedFallback = false;

function normalizeMeshes(meshes) {
  if (!meshes) return [];
  return (Array.isArray(meshes) ? meshes : [meshes]).filter(Boolean);
}

function isDevMode() {
  try {
    return Boolean(import.meta?.env?.DEV);
  } catch {
    return false;
  }
}

export function heightAt(meshes, x, z, options = {}) {
  const targets = normalizeMeshes(meshes);
  if (targets.length === 0) return null;

  aggregateBox.makeEmpty();
  for (const obj of targets) {
    if (typeof obj.updateWorldMatrix === 'function') {
      obj.updateWorldMatrix(true, false);
    }
    tempBox.setFromObject(obj);
    if (!tempBox.isEmpty()) {
      aggregateBox.union(tempBox);
    }
  }

  const maxY = aggregateBox.isEmpty() ? 0 : aggregateBox.max.y;
  const minY = aggregateBox.isEmpty() ? 0 : aggregateBox.min.y;
  const originY =
    typeof options.originY === 'number'
      ? options.originY
      : Math.max(2, maxY + 1);
  const far =
    typeof options.far === 'number'
      ? options.far
      : Math.max(4, originY - minY + 1);

  rayOrigin.set(x, originY, z);
  raycaster.set(rayOrigin, DOWN);
  raycaster.near = 0;
  raycaster.far = far;

  const hits = raycaster.intersectObjects(targets, true);
  const hit = hits[0];
  return hit ? hit.point.y : null;
}

export function resolveSurfacePoint(meshes, placement, plantR = PLANT_R) {
  const targets = normalizeMeshes(meshes);
  if (targets.length === 0) return null;

  const baseR = Math.max(0, Number(placement?.r) || 0);
  const theta = Number(placement?.theta) || 0;

  for (let step = 0; step <= MAX_FALLBACK_STEPS; step += 1) {
    const r = step === 0 ? baseR : Math.max(0, baseR - step * FALLBACK_STEP);
    const { x, z } = polarToXZ({ r, theta }, plantR);
    const y = heightAt(targets, x, z);

    if (y !== null) {
      if (step > 0 && !hasLoggedFallback && isDevMode()) {
        hasLoggedFallback = true;
        console.debug(
          `[mind-garden] Surface height fallback stepped inward from r=${baseR.toFixed(2)} to r=${r.toFixed(2)}.`,
        );
      }
      return { x, z, y, r, fellBack: step > 0 };
    }

    if (r === 0) break;
  }

  return null;
}

export function resolveSurfaceHeight(meshes, placement, plantR = PLANT_R) {
  const point = resolveSurfacePoint(meshes, placement, plantR);
  return point ? point.y : null;
}
