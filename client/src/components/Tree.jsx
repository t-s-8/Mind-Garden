import React, { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const TREE_MODELS = {
  young: '/models/tree_young.glb',
  mature: '/models/tree_mature.glb',
  elderly: '/models/tree_elderly.glb',
};

const BASE_SCALES = {
  young: 0.008,
  mature: 0.012,
  elderly: 0.016,
};

const LEAF_PATTERN = /leaf|leaves|foliage|canopy|crown|bl.?tter/i;
const TRUNK_PATTERN = /trunk|branch|bark|wood|root|zweig|baumstamm|stumpf/i;

function isLeafMesh(mesh) {
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const materialNames = materials.map((material) => material?.name || '').join(' ');
  const descriptor = `${mesh.name || ''} ${materialNames}`;

  if (LEAF_PATTERN.test(descriptor)) return true;
  if (TRUNK_PATTERN.test(descriptor)) return false;

  // Some exported GLTFs use generic mesh names. In that case, preserve clearly woody
  // materials and treat the remaining colourable mesh as foliage.
  return materials.some((material) => material?.color && !TRUNK_PATTERN.test(material?.name || ''));
}

function cloneWithLeafColor(scene, color) {
  const clonedScene = scene.clone(true);
  const hasColorOverride = /^#[0-9a-f]{6}$/i.test(color);

  clonedScene.traverse((node) => {
    if (!node.isMesh) return;

    node.castShadow = true;
    node.receiveShadow = true;

    if (!hasColorOverride || !isLeafMesh(node)) return;

    const applyLeafColor = (material) => {
      if (!material) return material;
      const clonedMaterial = material.clone();
      
      // Preserve texture/baked colors while applying mood hue mapping subtly
      if (clonedMaterial.color) {
        const originalColor = clonedMaterial.color.clone();
        const moodColor = new THREE.Color(color);
        originalColor.lerp(moodColor, 0.4); // Blend 40% mood color with 60% original asset color
        clonedMaterial.color.copy(originalColor);
      }
      
      // Add subtle emissive glow to represent the mood
      if (clonedMaterial.emissive) {
        clonedMaterial.emissive.set(color);
        clonedMaterial.emissiveIntensity = 0.2;
      }
      
      return clonedMaterial;
    };

    node.material = Array.isArray(node.material)
      ? node.material.map(applyLeafColor)
      : applyLeafColor(node.material);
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
  const treeScene = useMemo(() => cloneWithLeafColor(scene, color), [scene, color]);
  const normalizedGrowth = Math.max(0.55, Math.min(1, Number(growthScale) / 5 || 0.55));
  
  const baseScale = BASE_SCALES[resolvedAgeGroup] || 0.22;
  const finalScale = baseScale * normalizedGrowth;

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
    >
      <primitive object={treeScene} scale={finalScale} />
    </group>
  );
}

useGLTF.preload('/models/tree_young.glb');
useGLTF.preload('/models/tree_mature.glb');
useGLTF.preload('/models/tree_elderly.glb');

export default memo(Tree);
