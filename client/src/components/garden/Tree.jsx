import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { TREE_SINK, getTreeTargetHeight } from './placement.js';

const TREE_MODEL_URLS = {
  young: '/models/tree_young.glb',
  mature: '/models/tree_mature.glb',
  elderly: '/models/tree_elderly.glb',
};

const FOLIAGE_NAME_RE = /leaf|leaves|foliage|canopy|crown|blossom|sakura/i;
const WOOD_NAME_RE = /trunk|bark|wood|stem/i;
const DUST_COLORS = ['#F7F3EA', '#EFE8DA', '#DFAE4E'];
const DUST_COUNT = 12;
const DUST_DURATION = 0.95;

const SPRING_STIFFNESS = 120;
const SPRING_DAMPING = 18;

function isFoliageMesh(mesh, material) {
  const matName = material?.name || '';
  const meshName = mesh?.name || '';
  if (WOOD_NAME_RE.test(matName) || WOOD_NAME_RE.test(meshName)) {
    return false;
  }
  return FOLIAGE_NAME_RE.test(matName) || FOLIAGE_NAME_RE.test(meshName);
}

function tintMaterial(material, tintColor, weight, clonedMaterials) {
  if (!material || typeof material.clone !== 'function') return material;
  const cloned = material.clone();
  clonedMaterials.push(cloned);

  if (cloned.color && typeof cloned.color.lerp === 'function') {
    cloned.color.lerp(tintColor, weight);
  }
  if (cloned.emissive && typeof cloned.emissive.copy === 'function') {
    cloned.emissive.lerp(tintColor, 0.12);
    cloned.emissiveIntensity = Math.min(0.05, Math.max(0, cloned.emissiveIntensity || 0.03));
  }
  return cloned;
}

// eslint-disable-next-line react-refresh/only-export-components
export function canonicalizeTreeScene(scene, ageGroup, growthScale, color, crowdScale = 1) {
  const wrapper = new THREE.Group();
  wrapper.name = `canonical-tree-${ageGroup || 'mature'}`;
  if (!scene) {
    wrapper.userData.clonedMaterials = [];
    return wrapper;
  }

  const root = scene.clone(true);
  const tintColor = new THREE.Color(color || '#6B8F5E');
  const clonedMaterials = [];

  let hasDedicatedFoliage = false;
  root.traverse((node) => {
    if (!node.isMesh) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    if (mats.some((m) => isFoliageMesh(node, m))) {
      hasDedicatedFoliage = true;
    }
  });

  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;

    const applyToMaterial = (mat) => {
      if (hasDedicatedFoliage) {
        if (!isFoliageMesh(node, mat)) return mat;
        return tintMaterial(mat, tintColor, 0.34, clonedMaterials);
      }
      return tintMaterial(mat, tintColor, 0.22, clonedMaterials);
    };

    if (Array.isArray(node.material)) {
      node.material = node.material.map(applyToMaterial);
    } else if (node.material) {
      node.material = applyToMaterial(node.material);
    }
  });

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(centre);

  root.position.set(-centre.x, -box.min.y, -centre.z);
  wrapper.add(root);

  const targetHeight = getTreeTargetHeight(ageGroup, growthScale, crowdScale);
  const scale = targetHeight / Math.max(size.y, 1e-4);
  wrapper.scale.setScalar(scale);
  wrapper.updateMatrixWorld(true);

  wrapper.userData.clonedMaterials = clonedMaterials;
  wrapper.userData.targetHeight = targetHeight;

  return wrapper;
}

function createDustSpecs(seed) {
  let state = (seed || 1337) >>> 0;
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return Array.from({ length: DUST_COUNT }, (_, i) => {
    const angle = (i / DUST_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const speed = 0.08 + rand() * 0.09;
    return {
      angle,
      speed,
      lift: 0.06 + rand() * 0.09,
      size: 0.008 + rand() * 0.007,
      color: DUST_COLORS[i % DUST_COLORS.length],
    };
  });
}

function DustPuff({ seed }) {
  const groupRef = useRef(null);
  const meshRefs = useRef([]);
  const elapsedRef = useRef(0);
  const doneRef = useRef(false);

  const specs = useMemo(() => createDustSpecs(seed), [seed]);
  const geometry = useMemo(() => new THREE.DodecahedronGeometry(1, 0), []);
  const materials = useMemo(
    () =>
      DUST_COLORS.map(
        (hex) =>
          new THREE.MeshBasicMaterial({
            color: hex,
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
          }),
      ),
    [],
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      materials.forEach((mat) => mat.dispose());
    };
  }, [geometry, materials]);

  useFrame((_, delta) => {
    if (doneRef.current || !groupRef.current) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = Math.min(1, elapsedRef.current / DUST_DURATION);
    const ease = 1 - (1 - t) * (1 - t);

    for (let i = 0; i < specs.length; i += 1) {
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      const spec = specs[i];
      const radius = spec.speed * ease;
      mesh.position.set(
        Math.cos(spec.angle) * radius,
        0.012 + spec.lift * ease,
        Math.sin(spec.angle) * radius,
      );
      const scale = spec.size * (1 - t * 0.7);
      mesh.scale.setScalar(Math.max(0.0001, scale));
    }

    const opacity = (1 - t) * 0.78;
    materials.forEach((mat) => {
      mat.opacity = opacity;
    });

    if (t >= 1) {
      doneRef.current = true;
      groupRef.current.visible = false;
    }
  });

  return (
    <group ref={groupRef} name="plant-dust-puff">
      {specs.map((spec, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          geometry={geometry}
          material={materials[idx % materials.length]}
          scale={spec.size}
        />
      ))}
    </group>
  );
}

function hashString(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function Tree({
  entry,
  position,
  crowdScale = 1,
  isVisible = true,
  isPlanted = false,
  interactive = true,
  prefersReducedMotion = false,
  onSelect,
  onSceneReady,
}) {
  const modelUrl = TREE_MODEL_URLS[entry?.ageGroup] || TREE_MODEL_URLS.mature;
  const { scene } = useGLTF(modelUrl);

  const scaleGroupRef = useRef(null);
  const hoveredRef = useRef(false);

  const springRef = useRef({
    value: isPlanted && !prefersReducedMotion ? 0.01 : isVisible ? 1 : 0,
    velocity: 0,
    settled: !(isPlanted && !prefersReducedMotion),
  });

  const treeObject = useMemo(
    () =>
      canonicalizeTreeScene(
        scene,
        entry?.ageGroup,
        entry?.growthScale,
        entry?.color,
        crowdScale,
      ),
    [scene, entry?.ageGroup, entry?.growthScale, entry?.color, crowdScale],
  );

  useEffect(() => {
    if (onSceneReady && entry?.id && scene) {
      onSceneReady(entry.id, scene);
    }
  }, [onSceneReady, entry?.id, scene]);

  useEffect(() => {
    return () => {
      const mats = treeObject?.userData?.clonedMaterials;
      if (Array.isArray(mats)) {
        mats.forEach((mat) => {
          if (mat && typeof mat.dispose === 'function') mat.dispose();
        });
      }
    };
  }, [treeObject]);

  useEffect(() => {
    if (isPlanted && !prefersReducedMotion) {
      springRef.current = { value: 0.01, velocity: 0, settled: false };
    }
  }, [isPlanted, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (hoveredRef.current && typeof document !== 'undefined') {
        document.body.style.cursor = '';
        hoveredRef.current = false;
      }
    };
  }, []);

  useEffect(() => {
    if (!isVisible && hoveredRef.current && typeof document !== 'undefined') {
      document.body.style.cursor = '';
      hoveredRef.current = false;
    }
  }, [isVisible]);

  useFrame((_, delta) => {
    const group = scaleGroupRef.current;
    if (!group) return;

    const target = isVisible ? 1 : 0;
    const state = springRef.current;

    if (prefersReducedMotion) {
      state.value = target;
      state.velocity = 0;
      state.settled = true;
      group.scale.setScalar(target);
      group.visible = target > 0.01;
      return;
    }

    const dt = Math.min(delta, 0.05);
    if (!state.settled || Math.abs(state.value - target) > 0.001 || Math.abs(state.velocity) > 0.001) {
      const displacement = state.value - target;
      const accel = -SPRING_STIFFNESS * displacement - SPRING_DAMPING * state.velocity;
      state.velocity += accel * dt;
      state.value += state.velocity * dt;

      if (Math.abs(state.value - target) < 0.002 && Math.abs(state.velocity) < 0.005) {
        state.value = target;
        state.velocity = 0;
        state.settled = true;
      } else {
        state.settled = false;
      }
    }

    const clamped = Math.max(0, state.value);
    group.scale.setScalar(clamped);
    group.visible = clamped > 0.01;
  });

  const handleClick = (event) => {
    if (!isVisible || !interactive || typeof onSelect !== 'function') return;
    event.stopPropagation();
    onSelect(entry);
  };

  const handlePointerOver = (event) => {
    if (!isVisible || !interactive) return;
    event.stopPropagation();
    hoveredRef.current = true;
    if (typeof document !== 'undefined') {
      document.body.style.cursor = 'pointer';
    }
  };

  const handlePointerOut = () => {
    if (hoveredRef.current) {
      hoveredRef.current = false;
      if (typeof document !== 'undefined') {
        document.body.style.cursor = '';
      }
    }
  };

  if (!position) return null;
  const [x, y, z] = position;

  return (
    <group name={`tree-slot-${entry.id}`} position={[x, y - TREE_SINK, z]}>
      <group
        ref={scaleGroupRef}
        scale={isPlanted && !prefersReducedMotion ? 0.01 : isVisible ? 1 : 0}
        visible={isVisible || (isPlanted && !prefersReducedMotion)}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <primitive object={treeObject} />
      </group>
      {isPlanted && !prefersReducedMotion && <DustPuff seed={hashString(entry.id)} />}
    </group>
  );
}

if (typeof window !== 'undefined') {
  Object.values(TREE_MODEL_URLS).forEach((url) => useGLTF.preload(url));
}

export default Tree;
