'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion-3d';

// Hook to generate crisp canvas textures for the poker chip edges and face sticker
export function useChipTextures(color: string, stripeColor: string = '#ffffff') {
  const [textures, setTextures] = useState<{ edge: THREE.Texture; cap: THREE.Texture } | null>(null);

  useEffect(() => {
    // 1. Edge/Radial Texture (Alternating casino stripes)
    const canvasEdge = document.createElement('canvas');
    canvasEdge.width = 256;
    canvasEdge.height = 32;
    const ctxEdge = canvasEdge.getContext('2d')!;

    ctxEdge.fillStyle = color;
    ctxEdge.fillRect(0, 0, 256, 32);

    // 8 edge stripes
    ctxEdge.fillStyle = stripeColor;
    const stripeWidth = 10;
    const numStripes = 8;
    const spacing = 256 / numStripes;
    for (let i = 0; i < numStripes; i++) {
      ctxEdge.fillRect(i * spacing + (spacing - stripeWidth) / 2, 0, stripeWidth, 32);
    }

    const textureEdge = new THREE.CanvasTexture(canvasEdge);
    textureEdge.wrapS = THREE.RepeatWrapping;

    // 2. Cap/Sticker Texture (Face design)
    const canvasCap = document.createElement('canvas');
    canvasCap.width = 128;
    canvasCap.height = 128;
    const ctxCap = canvasCap.getContext('2d')!;

    // Circle background
    ctxCap.fillStyle = color;
    ctxCap.beginPath();
    ctxCap.arc(64, 64, 64, 0, Math.PI * 2);
    ctxCap.fill();

    // Dash pattern outer ring
    ctxCap.strokeStyle = stripeColor;
    ctxCap.lineWidth = 8;
    ctxCap.setLineDash([6, 10]);
    ctxCap.beginPath();
    ctxCap.arc(64, 64, 56, 0, Math.PI * 2);
    ctxCap.stroke();

    // Inner gold border ring
    ctxCap.strokeStyle = '#d97706';
    ctxCap.lineWidth = 3;
    ctxCap.setLineDash([]);
    ctxCap.beginPath();
    ctxCap.arc(64, 64, 42, 0, Math.PI * 2);
    ctxCap.stroke();

    // Center spade logo
    ctxCap.fillStyle = '#ffffff';
    ctxCap.font = 'bold 36px serif';
    ctxCap.textAlign = 'center';
    ctxCap.textBaseline = 'middle';
    ctxCap.fillText('♠', 64, 63);

    const textureCap = new THREE.CanvasTexture(canvasCap);

    setTextures({ edge: textureEdge, cap: textureCap });

    return () => {
      textureEdge.dispose();
      textureCap.dispose();
    };
  }, [color, stripeColor]);

  return textures;
}

// Single animated 3D Poker Chip
interface PokerChip3DProps {
  color: string;
  stripeColor?: string;
  initialPos: [number, number, number];
  targetPos: [number, number, number];
  delay?: number;
}

export function PokerChip3D({ color, stripeColor = '#ffffff', initialPos, targetPos, delay = 0 }: PokerChip3DProps) {
  const textures = useChipTextures(color, stripeColor);

  if (!textures) return null;

  return (
    <motion.mesh
      initial={{ x: initialPos[0], y: initialPos[1], z: initialPos[2] }}
      animate={{ x: targetPos[0], y: targetPos[1], z: targetPos[2] }}
      transition={{
        x: { type: 'spring', stiffness: 50, damping: 12, delay },
        z: { type: 'spring', stiffness: 50, damping: 12, delay },
        y: { type: 'spring', stiffness: 80, damping: 11, delay },
      }}
      castShadow
      receiveShadow
    >
      {/* RadiusTop, RadiusBottom, Height, RadialSegments */}
      <cylinderGeometry args={[0.06, 0.06, 0.012, 32]} />
      
      {/* Side material */}
      <meshStandardMaterial attach="material-0" map={textures.edge} roughness={0.35} />
      {/* Top cap material */}
      <meshStandardMaterial attach="material-1" map={textures.cap} roughness={0.35} />
      {/* Bottom cap material */}
      <meshStandardMaterial attach="material-2" map={textures.cap} roughness={0.35} />
    </motion.mesh>
  );
}

// Static/Stack component of chips
interface ChipStack3DProps {
  value: number;
  x: number;
  z: number;
  color?: string;
}

export function ChipStack3D({ value, x, z, color }: ChipStack3DProps) {
  const chipHeight = 0.012;
  const numChips = value > 0 ? Math.max(1, Math.min(25, Math.ceil(value / 40))) : 0;
  const [chipsData, setChipsData] = useState<Array<{ yOffset: number; rX: number; rZ: number }>>([]);

  // Determine chip color based on player balance if color is not explicitly passed
  const stackColor = color || (
    value >= 1500 ? '#1e3a8a' : // Blue for high stack
    value >= 800  ? '#15803d' : // Green for medium-high stack
    value >= 400  ? '#b91c1c' : // Red for medium stack
    '#4b5563'                   // Gray/Black for low stack
  );

  useEffect(() => {
    // Generate deterministic tiny offsets so the stack looks realistic/imperfect
    const stack = [];
    for (let i = 0; i < numChips; i++) {
      stack.push({
        yOffset: i * chipHeight,
        // Tiny horizontal offsets
        rX: (Math.sin(i * 45) * 0.003),
        rZ: (Math.cos(i * 35) * 0.003),
      });
    }
    setChipsData(stack);
  }, [numChips]);

  const textures = useChipTextures(stackColor);
  if (!textures || numChips <= 0) return null;

  return (
    <group position={[x, 0.081, z]}>
      {chipsData.map((c, i) => (
        <mesh 
          key={i} 
          position={[c.rX, c.yOffset + chipHeight / 2, c.rZ]} 
          castShadow 
          receiveShadow
        >
          <cylinderGeometry args={[0.06, 0.06, chipHeight, 32]} />
          <meshStandardMaterial attach="material-0" map={textures.edge} roughness={0.35} />
          <meshStandardMaterial attach="material-1" map={textures.cap} roughness={0.35} />
          <meshStandardMaterial attach="material-2" map={textures.cap} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}
