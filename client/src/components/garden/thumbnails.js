import * as THREE from 'three';
import { canonicalizeTreeScene } from './Tree.jsx';

const THUMB_WIDTH = 384;
const THUMB_HEIGHT = 512;
const STORAGE_PREFIX = 'mg-thumb-v1:';

const memoryCache = new Map();
const pendingPromises = new Map();
const queue = [];
let isProcessing = false;
let offscreen = null;

function readSessionCache(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionCache(key, value) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors silently.
  }
}

function getOffscreenRenderer() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (offscreen) return offscreen;

  try {
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(THUMB_WIDTH, THUMB_HEIGHT, false);
    renderer.setPixelRatio(1);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight('#B9D3C6', '#2A3A30', 0.75);
    const key = new THREE.DirectionalLight('#FFE0B0', 1.65);
    key.position.set(2.5, 4, 2.5);
    const fill = new THREE.DirectionalLight('#9DBFC4', 0.45);
    fill.position.set(-3, 2, -2);
    scene.add(hemi, key, fill);

    const camera = new THREE.PerspectiveCamera(34, THUMB_WIDTH / THUMB_HEIGHT, 0.01, 10);
    offscreen = { renderer, scene, camera };
    return offscreen;
  } catch {
    return null;
  }
}

function renderOne(job) {
  const ctx = getOffscreenRenderer();
  if (!ctx) return null;

  const { renderer, scene, camera } = ctx;
  const tree = canonicalizeTreeScene(
    job.scene,
    job.ageGroup,
    job.growthScale,
    job.color,
    1,
  );

  scene.add(tree);

  let dataUrl = null;
  try {
    tree.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tree);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.05);
    const dist = (maxDim / Math.tan((camera.fov * Math.PI) / 360)) * 0.92;
    camera.position.set(center.x + dist * 0.42, center.y + dist * 0.2, center.z + dist * 0.95);
    camera.lookAt(center.x, center.y, center.z);

    renderer.render(scene, camera);
    dataUrl = renderer.domElement.toDataURL('image/png');
  } catch {
    dataUrl = null;
  } finally {
    scene.remove(tree);
    const mats = tree.userData?.clonedMaterials;
    if (Array.isArray(mats)) {
      mats.forEach((m) => {
        if (m && typeof m.dispose === 'function') m.dispose();
      });
    }
  }

  return dataUrl;
}

function scheduleNext() {
  if (isProcessing || queue.length === 0) return;
  isProcessing = true;

  const run = () => {
    const job = queue.shift();
    if (!job) {
      isProcessing = false;
      return;
    }

    const cacheKey = `${STORAGE_PREFIX}${job.entryId}`;
    const cached = memoryCache.get(cacheKey) || readSessionCache(cacheKey);
    if (cached) {
      memoryCache.set(cacheKey, cached);
      pendingPromises.delete(job.entryId);
      job.resolve(cached);
    } else {
      const result = renderOne(job);
      if (result) {
        memoryCache.set(cacheKey, result);
        writeSessionCache(cacheKey, result);
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          window.dispatchEvent(
            new CustomEvent('mg-thumbnail-ready', {
              detail: { id: job.entryId, url: result },
            }),
          );
        }
      }
      pendingPromises.delete(job.entryId);
      job.resolve(result);
    }

    isProcessing = false;
    if (queue.length > 0) {
      scheduleNext();
    }
  };

  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 600 });
  } else {
    setTimeout(run, 40);
  }
}

export function getCachedThumbnail(entryId) {
  if (!entryId) return null;
  const key = `${STORAGE_PREFIX}${entryId}`;
  if (memoryCache.has(key)) return memoryCache.get(key);
  const stored = readSessionCache(key);
  if (stored) {
    memoryCache.set(key, stored);
    return stored;
  }
  return null;
}

export function captureTreeThumbnail(entryId, scene, ageGroup, growthScale, color) {
  if (!entryId || !scene) return Promise.resolve(null);

  const cached = getCachedThumbnail(entryId);
  if (cached) return Promise.resolve(cached);

  if (pendingPromises.has(entryId)) {
    return pendingPromises.get(entryId);
  }

  const promise = new Promise((resolve) => {
    queue.push({ entryId, scene, ageGroup, growthScale, color, resolve });
    scheduleNext();
  });

  pendingPromises.set(entryId, promise);
  return promise;
}
