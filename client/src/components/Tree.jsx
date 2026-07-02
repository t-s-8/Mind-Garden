import React, { memo, useMemo } from "react";

export function Tree({
  moodScore = 0.5,
  color = "#2ecc71",
  growthScale = 1,
  onSelect,
  entry,
}) {
  // clamp helpers
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  const leafColor = useMemo(() => {
    const f = clamp01(moodScore);
    const hex = color.replace("#", "");
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const mix = (c) => Math.round(c + (255 - c) * f);
    const toHex = (n) => n.toString(16).padStart(2, "0");
    return `#${toHex(mix(r))}${toHex(mix(g))}${toHex(mix(b))}`;
  }, [color, moodScore]);

  const trunkColor = useMemo(() => {
    const base = { r: 139, g: 90, b: 43 };
    const darken = 1 - 0.3 * clamp01(moodScore);
    const toHex = (n) => Math.round(n * darken).toString(16).padStart(2, "0");
    return `#${toHex(base.r)}${toHex(base.g)}${toHex(base.b)}`;
  }, [moodScore]);

  const baseTrunkHeight = 1.2;
  const baseTrunkRadius = 0.12;
  const trunkHeight = baseTrunkHeight * clamp01(growthScale);
  const trunkRadius = baseTrunkRadius * (0.6 + 0.8 * clamp01(growthScale));

  const tiers = [
    { radius: 0.9, height: 0.9, yOffset: 0.0 },
    { radius: 0.65, height: 0.7, yOffset: 0.6 },
    { radius: 0.45, height: 0.6, yOffset: 1.05 },
  ].map((t) => ({
    ...t,
    radius: t.radius * 0.8 * clamp01(growthScale) * (0.8 + 0.4 * clamp01(moodScore)),
    height: t.height * 0.8 * clamp01(growthScale) * (0.9 + 0.2 * clamp01(moodScore)),
    yOffset: t.yOffset * clamp01(growthScale),
  }));

  return (
    <group
      scale={[1, 1, 1]}
      onClick={(e) => {
        e.stopPropagation();
        if (onSelect) onSelect(entry);
      }}
    >
      <mesh position={[0, trunkHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[trunkRadius * 0.9, trunkRadius, trunkHeight, 8]} />
        <meshStandardMaterial color={trunkColor} flatShading />
      </mesh>

      <group position={[0, trunkHeight, 0]}>
        {tiers.map((t, i) => (
          <mesh
            key={i}
            position={[0, t.yOffset, 0]}
            rotation={[0, 0, 0]}
            castShadow
            receiveShadow
          >
            <coneGeometry args={[t.radius, t.height, 6]} />
            <meshStandardMaterial color={leafColor} flatShading />
          </mesh>
        ))}

        <mesh position={[0, tiers[2].yOffset + tiers[2].height * 0.6, 0]} castShadow receiveShadow>
          <icosahedronGeometry args={[0.18 * clamp01(growthScale) * (1 + 0.2 * moodScore), 0]} />
          <meshStandardMaterial color={leafColor} flatShading />
        </mesh>
      </group>
    </group>
  );
}

export default memo(Tree);