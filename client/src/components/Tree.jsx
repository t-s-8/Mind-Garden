import React, { useMemo, useRef, useEffect } from 'react';
import { useSpring, animated } from '@react-spring/three';
import * as THREE from 'three';

function Tree({ moodScore = 5, color = '#22c55e', growthScale = 3, entry = null, onSelect = null }) {
  // Normalize mood score (1-10 scale) to trunk height (0.5 to 3 units)
  const trunkHeight = 0.5 + (moodScore / 10) * 2.5;

  // Use growth scale to determine foliage density and size
  const foliageScale = 0.5 + growthScale * 0.3;
  const foliageDensity = Math.max(3, growthScale);

  // Pop-in animation: trees grow from ground up
  const springProps = useSpring({
    from: { scaleY: 0 },
    to: { scaleY: 1 },
    config: { tension: 280, friction: 60 },
  });

  // Refs for instanced meshes
  const trunkInstancedRef = useRef(null);
  const foliage1InstancedRef = useRef(null);
  const foliage2InstancedRef = useRef(null);
  const foliage3InstancedRef = useRef(null);
  const foliage4InstancedRef = useRef(null);

  // Create transform matrices for each part of the tree
  const trunkMatrix = useMemo(() => {
    const matrix = new THREE.Matrix4();
    matrix.makeTranslation(0, trunkHeight / 2, 0);
    return matrix;
  }, [trunkHeight]);

  const foliage1Matrix = useMemo(() => {
    const matrix = new THREE.Matrix4();
    matrix.makeTranslation(0, trunkHeight + 1, 0);
    matrix.scale(new THREE.Vector3(foliageScale * 1.2, foliageScale * 1.5, foliageScale * 1.2));
    return matrix;
  }, [trunkHeight, foliageScale]);

  const foliage2Matrix = useMemo(() => {
    const matrix = new THREE.Matrix4();
    matrix.makeTranslation(0, trunkHeight + 1.8, 0);
    matrix.scale(new THREE.Vector3(foliageScale * 0.9, foliageScale * 1.2, foliageScale * 0.9));
    return matrix;
  }, [trunkHeight, foliageScale]);

  const foliage3Matrix = useMemo(() => {
    const matrix = new THREE.Matrix4();
    matrix.makeTranslation(0, trunkHeight + 2.5, 0);
    matrix.scale(new THREE.Vector3(foliageScale * 0.6, foliageScale * 1, foliageScale * 0.6));
    return matrix;
  }, [trunkHeight, foliageScale]);

  const foliage4Matrix = useMemo(() => {
    const matrix = new THREE.Matrix4();
    matrix.makeTranslation(0, trunkHeight + 3.2, 0);
    matrix.scale(new THREE.Vector3(foliageScale * 0.4, foliageScale * 0.4, foliageScale * 0.4));
    return matrix;
  }, [trunkHeight, foliageScale]);

  // Update instance matrices
  useEffect(() => {
    if (trunkInstancedRef.current) {
      trunkInstancedRef.current.setMatrixAt(0, trunkMatrix);
      trunkInstancedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [trunkMatrix]);

  useEffect(() => {
    if (foliage1InstancedRef.current) {
      foliage1InstancedRef.current.setMatrixAt(0, foliage1Matrix);
      foliage1InstancedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [foliage1Matrix]);

  useEffect(() => {
    if (foliage2InstancedRef.current) {
      foliage2InstancedRef.current.setMatrixAt(0, foliage2Matrix);
      foliage2InstancedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [foliage2Matrix]);

  useEffect(() => {
    if (foliage3InstancedRef.current) {
      foliage3InstancedRef.current.setMatrixAt(0, foliage3Matrix);
      foliage3InstancedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [foliage3Matrix]);

  useEffect(() => {
    if (foliage4InstancedRef.current && foliageDensity >= 4) {
      foliage4InstancedRef.current.setMatrixAt(0, foliage4Matrix);
      foliage4InstancedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [foliage4Matrix, foliageDensity]);

  const handleClick = (e) => {
    e.stopPropagation();
    if (onSelect) onSelect(entry);
  };

  return (
    <animated.group
      scale={springProps.scaleY}
      onPointerDown={handleClick}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = 'default')}
    >
      {/* Trunk - InstancedMesh (1 instance per tree) */}
      <instancedMesh
        ref={trunkInstancedRef}
        args={[new THREE.CylinderGeometry(0.4, 0.5, trunkHeight, 8), new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.8, metalness: 0 }), 1]}
        castShadow
        receiveShadow
      />

      {/* Foliage Layer 1 - InstancedMesh */}
      <instancedMesh
        ref={foliage1InstancedRef}
        args={[new THREE.ConeGeometry(1, 1, 8), new THREE.MeshStandardMaterial({ color: color, roughness: 0.6, metalness: 0.05 }), 1]}
        castShadow
        receiveShadow
      />

      {/* Foliage Layer 2 - InstancedMesh */}
      <instancedMesh
        ref={foliage2InstancedRef}
        args={[new THREE.ConeGeometry(1, 1, 8), new THREE.MeshStandardMaterial({ color: color, roughness: 0.6, metalness: 0.05 }), 1]}
        castShadow
        receiveShadow
      />

      {/* Foliage Layer 3 - InstancedMesh */}
      <instancedMesh
        ref={foliage3InstancedRef}
        args={[new THREE.ConeGeometry(1, 1, 8), new THREE.MeshStandardMaterial({ color: color, roughness: 0.6, metalness: 0.05 }), 1]}
        castShadow
        receiveShadow
      />

      {/* Foliage Layer 4 (Optional) - InstancedMesh */}
      {foliageDensity >= 4 && (
        <instancedMesh
          ref={foliage4InstancedRef}
          args={[new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: color, roughness: 0.6, metalness: 0.05 }), 1]}
          castShadow
          receiveShadow
        />
      )}
    </animated.group>
  );
}

export default React.memo(Tree);