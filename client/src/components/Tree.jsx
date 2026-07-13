import React, { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const TREE_MODELS = {
  young: '/models/tree_young.glb',
  mature: '/models/tree_mature.glb',
  elderly: '/models/tree_elderly.glb',
};

function applyColorToScene(scene, color) {
  const clonedScene = scene.clone(true);
  const hasColorOverride = /^#[0-9a-f]{6}$/i.test(color);

  // Set default shadow properties
  clonedScene.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });

  if (!hasColorOverride) {
    return clonedScene;
  }

  // 1. Detect if there are any leaf/foliage meshes in the hierarchy
  let leafMeshesExist = false;
  clonedScene.traverse((node) => {
    if (node.isMesh) {
      const name = (node.name || '').toLowerCase();
      if (name.includes('leaf') || name.includes('leaves') || name.includes('foliage')) {
        leafMeshesExist = true;
      }
    }
  });

  // 2. Process materials: trunks preserve textures, leaves get color/glow
  clonedScene.traverse((node) => {
    if (!node.isMesh) return;

    const name = (node.name || '').toLowerCase();
    const isLeaf = name.includes('leaf') || name.includes('leaves') || name.includes('foliage');

    const applyColor = (material) => {
      if (!material) return material;
      const clonedMaterial = material.clone();

      if (leafMeshesExist) {
        // Isolated leaf layer found: only color leaf meshes
        if (isLeaf) {
          if (clonedMaterial.color) {
            const originalColor = clonedMaterial.color.clone();
            const moodColor = new THREE.Color(color);
            originalColor.lerp(moodColor, 0.4); // Blend 40% mood color
            clonedMaterial.color.copy(originalColor);
          }
          if (clonedMaterial.emissive) {
            clonedMaterial.emissive.set(color);
            clonedMaterial.emissiveIntensity = 0.2;
          }
        }
      } else {
        // No leaf layer isolated: apply mood color as a soft ambient emission override
        if (clonedMaterial.emissive) {
          clonedMaterial.emissive.set(color);
          clonedMaterial.emissiveIntensity = 0.15;
        }
      }
      return clonedMaterial;
    };

    node.material = Array.isArray(node.material)
      ? node.material.map(applyColor)
      : applyColor(node.material);
  });

  return clonedScene;
}

export function Tree({
  ageGroup,
  color,
  growthScale = 3,
  isVisible = true,
  onSelect,
  entry,
}) {
  const treeRef = useRef(null);
  const resolvedAgeGroup = TREE_MODELS[ageGroup] ? ageGroup : 'mature';
  const { scene } = useGLTF(TREE_MODELS[resolvedAgeGroup]);

  // Compute base layout scales using useMemo based on ageGroup
  const baseLayoutScale = useMemo(() => {
    if (resolvedAgeGroup === 'young') return 1.8;
    if (resolvedAgeGroup === 'elderly') return 2.6;
    return 2.2; // fallback mature
  }, [resolvedAgeGroup]);

  // Calculate final scale ensuring it doesn't drop below threshold
  const finalScale = useMemo(() => {
    const growth = Number(growthScale);
    const growthMultiplier = Number.isFinite(growth)
      ? Math.max(0.6, Math.min(1.5, growth / 3))
      : 1.0;
    
    return Math.max(1.0, baseLayoutScale * growthMultiplier) * 0.01;
  }, [baseLayoutScale, growthScale]);

  // Align cloned scene base to Y=0 to avoid downward clipping
  const treeScene = useMemo(() => {
    const cloned = applyColorToScene(scene, color);
    
    cloned.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(cloned);
    const minY = box.min.y;
    
    cloned.children.forEach((child) => {
      child.position.y -= minY;
    });
    
    return cloned;
  }, [scene, color]);

  useFrame((_, delta) => {
    if (!treeRef.current) return;
    const targetScale = isVisible ? 1 : 0.001;
    const nextScale = treeRef.current.scale.x + (targetScale - treeRef.current.scale.x) * Math.min(delta * 8, 1);
    treeRef.current.scale.setScalar(nextScale);
  });

  return (
    <group
      ref={treeRef}
      onClick={(event) => {
        event.stopPropagation();
        if (isVisible && onSelect) onSelect(entry);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        if (isVisible) {
          document.body.style.cursor = 'pointer';
        }
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        document.body.style.cursor = 'default';
      }}
    >
      <primitive object={treeScene} scale={finalScale} />
    </group>
  );
}

useGLTF.preload('/models/tree_young.glb');
useGLTF.preload('/models/tree_mature.glb');
useGLTF.preload('/models/tree_elderly.glb');

export default memo(Tree);
