'use client';

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'framer-motion-3d';

// Hook to construct crisp procedural playing card textures using Canvas
export function useCardTextures() {
  const [textures, setTextures] = useState<{ front: THREE.Texture; back: THREE.Texture } | null>(null);

  useEffect(() => {
    // 1. Front Texture: Ace of Spades
    const canvasFront = document.createElement('canvas');
    canvasFront.width = 256;
    canvasFront.height = 368;
    const ctxFront = canvasFront.getContext('2d')!;

    // Base card color (white felt-like finish)
    ctxFront.fillStyle = '#ffffff';
    ctxFront.fillRect(0, 0, 256, 368);

    // Border
    ctxFront.strokeStyle = '#d1d5db';
    ctxFront.lineWidth = 4;
    ctxFront.strokeRect(6, 6, 244, 356);

    // Suit text color
    ctxFront.fillStyle = '#171717';
    ctxFront.font = 'bold 36px "Courier New", monospace';
    
    // Top-Left Index
    ctxFront.fillText('A', 16, 44);
    ctxFront.fillText('♠', 16, 82);

    // Bottom-Right Index (inverted)
    ctxFront.save();
    ctxFront.translate(256, 368);
    ctxFront.rotate(Math.PI);
    ctxFront.fillText('A', 16, 44);
    ctxFront.fillText('♠', 16, 82);
    ctxFront.restore();

    // Center Large Spade
    ctxFront.font = '130px "Courier New", monospace';
    ctxFront.textAlign = 'center';
    ctxFront.textBaseline = 'middle';
    ctxFront.fillText('♠', 128, 184);

    const textureFront = new THREE.CanvasTexture(canvasFront);

    // 2. Back Texture: Casino Red Diamond Pattern
    const canvasBack = document.createElement('canvas');
    canvasBack.width = 256;
    canvasBack.height = 368;
    const ctxBack = canvasBack.getContext('2d')!;

    // Red backing
    ctxBack.fillStyle = '#991b1b';
    ctxBack.fillRect(0, 0, 256, 368);

    // Border
    ctxBack.strokeStyle = '#ffffff';
    ctxBack.lineWidth = 6;
    ctxBack.strokeRect(6, 6, 244, 356);

    // Diamond grid
    ctxBack.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctxBack.lineWidth = 2.5;
    const size = 18;
    for (let x = -368; x < 256 + 368; x += size) {
      ctxBack.beginPath();
      ctxBack.moveTo(x, 0);
      ctxBack.lineTo(x + 368, 368);
      ctxBack.stroke();

      ctxBack.beginPath();
      ctxBack.moveTo(x, 368);
      ctxBack.lineTo(x + 368, 0);
      ctxBack.stroke();
    }

    const textureBack = new THREE.CanvasTexture(canvasBack);

    setTextures({ front: textureFront, back: textureBack });

    return () => {
      textureFront.dispose();
      textureBack.dispose();
    };
  }, []);

  return textures;
}

interface PlayingCard3DProps {
  targetX: number;
  targetZ: number;
  isFlipped: boolean;
  delay?: number;
}

export default function PlayingCard3D({ targetX, targetZ, isFlipped, delay = 0 }: PlayingCard3DProps) {
  const textures = useCardTextures();
  const [hovered, setHovered] = useState(false);

  if (!textures) return null;

  return (
    <motion.mesh
      rotation={[-Math.PI / 2, 0, 0]} // Keep flat relative to table surface
      initial={{ x: 0, y: 1.5, z: 0, rotateY: Math.PI }} // Start at dealer position (face-down)
      animate={{ 
        x: targetX, 
        z: targetZ, 
        y: hovered ? 0.22 : 0.082, // Elevate when hovered
        rotateY: isFlipped ? 0 : Math.PI, // 180 deg flip
        scale: hovered ? 1.08 : 1.0,
      }}
      transition={{
        x: { type: 'spring', stiffness: 60, damping: 14, delay },
        z: { type: 'spring', stiffness: 60, damping: 14, delay },
        y: { type: 'spring', stiffness: 100, damping: 12 },
        scale: { type: 'spring', stiffness: 120, damping: 12 },
        rotateY: { type: 'spring', stiffness: 85, damping: 11 }, // Bouncy spring for flip
      }}
      castShadow
      receiveShadow
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
    >
      {/* Width, Height, Depth (card dimensions) */}
      <boxGeometry args={[0.22, 0.32, 0.006]} />
      
      {/* 6 material slots mapping to the box sides */}
      {/* Left, Right, Top, Bottom borders */}
      <meshStandardMaterial attach="material-0" color="#f3f4f6" roughness={0.4} />
      <meshStandardMaterial attach="material-1" color="#f3f4f6" roughness={0.4} />
      <meshStandardMaterial attach="material-2" color="#f3f4f6" roughness={0.4} />
      <meshStandardMaterial attach="material-3" color="#f3f4f6" roughness={0.4} />
      
      {/* Front Face (Positive Z) */}
      <meshStandardMaterial 
        attach="material-4" 
        map={textures.front} 
        roughness={0.25} 
        metalness={0.0} 
      />
      
      {/* Back Face (Negative Z) */}
      <meshStandardMaterial 
        attach="material-5" 
        map={textures.back} 
        roughness={0.25} 
        metalness={0.0} 
      />
    </motion.mesh>
  );
}
