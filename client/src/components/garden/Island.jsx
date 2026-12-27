import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useCanonicalIsland, ISLAND_MODEL_URL } from './useCanonicalIsland.js';

function createGroundTexture() {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(27, 42, 34, 0.85)');
  gradient.addColorStop(0.45, 'rgba(27, 42, 34, 0.38)');
  gradient.addColorStop(1, 'rgba(27, 42, 34, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function Island({ island, url = ISLAND_MODEL_URL }) {
  const groundTexture = useMemo(() => createGroundTexture(), []);

  React.useEffect(() => {
    return () => {
      if (groundTexture) {
        groundTexture.dispose();
      }
    };
  }, [groundTexture]);

  return (
    <>
      {island ? <primitive object={island} /> : <IslandFromUrl url={url} />}
      <mesh
        name="island-ground-disc"
        position={[0, -0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[3, 48]} />
        <meshBasicMaterial
          map={groundTexture || undefined}
          color={groundTexture ? '#ffffff' : '#1B2A22'}
          transparent
          opacity={groundTexture ? 0.9 : 0.35}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

function IslandFromUrl({ url }) {
  const { island } = useCanonicalIsland(url);
  return <primitive object={island} />;
}

export default Island;
