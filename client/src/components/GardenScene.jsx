import React from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import Tree from "./Tree";

export default function GardenScene({ history = [], onSelect }) {
    return (
        <Canvas camera={{ position: [10, 8, 10], fov: 50 }}>
            <ambientLight intensity={0.6} />
            <directionalLight position={[10, 15, 10]} intensity={1} />
            <group rotation={[-Math.PI / 6, Math.PI / 4, 0]}>
                <mesh position={[0, -1.25, 0]} castShadow receiveShadow>
                    <boxGeometry args={[10, 1, 10]} />
                    <meshStandardMaterial color="#6b4423" />
                </mesh>
                <mesh position={[0, -0.75, 0]} castShadow receiveShadow>
                    <boxGeometry args={[12, 1.5, 12]} />
                    <meshStandardMaterial color="#2a8b2a" />
                </mesh>

                {history.map((entry) => (
                    <Tree
                        key={entry._id}
                        entry={entry}
                        moodScore={entry.moodScore}
                        growthScale={entry.growthScale}
                        color={entry.color}
                        onSelect={onSelect}
                    />
                ))}
            </group>
            <OrbitControls />
        </Canvas>
    );
}