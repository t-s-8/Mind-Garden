import { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';

export const ISLAND_MODEL_URL = '/models/island.glb';

export function canonicalizeIslandScene(scene) {
  if (!scene) {
    return {
      island: new THREE.Group(),
      meshes: [],
      radius: 1.0,
      height: 0,
    };
  }

  const root = scene.clone(true);
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(centre);

  root.position.set(-centre.x, -box.min.y, -centre.z);

  const rawRadius = Math.max(size.x, size.z) / 2;
  const safeRadius = rawRadius > 1e-6 ? rawRadius : 1.0;

  const normalizedIsland = new THREE.Group();
  normalizedIsland.name = 'canonical-island';
  normalizedIsland.add(root);
  normalizedIsland.scale.setScalar(1 / safeRadius);
  normalizedIsland.updateMatrixWorld(true);

  const meshes = [];
  normalizedIsland.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      meshes.push(node);
    }
  });

  return {
    island: normalizedIsland,
    meshes,
    radius: 1.0,
    height: size.y / safeRadius,
  };
}

export function useCanonicalIsland(url = ISLAND_MODEL_URL) {
  const { scene } = useGLTF(url);
  return useMemo(() => canonicalizeIslandScene(scene), [scene]);
}

if (typeof window !== 'undefined') {
  useGLTF.preload(ISLAND_MODEL_URL);
}
