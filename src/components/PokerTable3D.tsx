'use client';

import { useState, useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Html as DreiHtml } from '@react-three/drei';
import * as THREE from 'three';
import { PokerChip3D, ChipStack3D } from './PokerChip3D';

interface ChipData {
  id: string;
  color: string;
  initialPos: [number, number, number];
  targetPos: [number, number, number];
  delay: number;
}

// Component for 5 community card placeholders in the center of the table
function CommunityCardPlaceholders() {
  const cards = [-0.7, -0.35, 0, 0.35, 0.7]; // X coordinates
  return (
    <group position={[0, 0.081, 0]}>
      {cards.map((x, i) => (
        <mesh key={i} position={[x, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.22, 0.32]} />
          <meshBasicMaterial color="#0c3417" transparent opacity={0.4} side={THREE.DoubleSide} />
          <lineSegments>
            <edgesGeometry attach="geometry" args={[new THREE.PlaneGeometry(0.22, 0.32)]} />
            <lineBasicMaterial attach="material" color="#d97706" transparent opacity={0.3} />
          </lineSegments>
        </mesh>
      ))}
    </group>
  );
}

// Seat marker component
interface SeatProps {
  x: number;
  z: number;
  label: string;
  chips: number;
  isActive: boolean;
  isAllIn: boolean;
  isReady?: boolean;
  lastAction?: string | null;
}

function PlayerSeat({ x, z, label, chips, isActive, isAllIn, isReady, lastAction }: SeatProps) {
  return (
    <group position={[x, 0.081, z]}>
      {/* Outer glowing ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.18, 0.2, 32]} />
        <meshBasicMaterial
          color={isAllIn ? "#f97316" : (isActive ? "#ef4444" : "#f59e0b")}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Inner translucent disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0, 0.18, 32]} />
        <meshBasicMaterial
          color={isAllIn ? "#f97316" : (isActive ? "#ef4444" : "#f59e0b")}
          transparent
          opacity={0.12}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Glassmorphic Player Nametag Overlay */}
      <DreiHtml position={[0, 0.2, 0]} center distanceFactor={8}>
        <div className={`flex flex-col items-center select-none ${isActive ? 'scale-105' : ''} transition-all duration-300`}>

          {/* Avatar Placeholder (for future cosmetics) */}
          <div className="w-12 h-12 mb-2 rounded-full border-2 border-white/20 shadow-[0_4px_15px_rgba(0,0,0,0.5)] flex items-center justify-center bg-gradient-to-br from-neutral-700 to-neutral-900 relative">
            <span className="text-white font-bold font-mono text-lg">{label ? label.charAt(0).toUpperCase() : '?'}</span>
            {/* Future cosmetics can be absolute positioned here, e.g. <div className="absolute -top-3 -right-3 w-8 h-8 bg-gold-crown bg-cover" /> */}
          </div>

          <div className={`backdrop-blur-md bg-white/10 border border-white/20 text-white text-[10px] font-sans tracking-wide px-3 py-1.5 rounded-xl shadow-2xl flex flex-col items-center min-w-[90px] border-solid transition-all duration-300 ${isAllIn ? 'ring-2 ring-orange-500 bg-orange-950/40 border-orange-500/50 shadow-[0_0_15px_rgba(249,115,22,0.25)]' :
            (isActive ? 'ring-2 ring-red-500 bg-red-950/40 border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.25)]' : '')
            }`}>
            <span className="font-extrabold uppercase tracking-widest text-[9px] text-white/90 text-center truncate max-w-[80px]">
              {label} {isReady && '✅'}
            </span>
            {chips > 0 ? (
              <span className="font-mono font-black text-[11px] mt-0.5 text-amber-400">
                ${chips}
              </span>
            ) : (
              <span className="font-mono font-bold text-[10px] mt-0.5 text-neutral-500">
                {isAllIn ? 'ALL-IN' : 'FOLDED/OUT'}
              </span>
            )}
          </div>

          {/* ALL-IN visual badge */}
          {isAllIn && (
            <div className="mt-1 px-2 py-0.5 bg-orange-600 border border-orange-500 text-white font-sans font-black text-[8px] tracking-widest rounded-md shadow-md animate-bounce select-none uppercase">
              All-In
            </div>
          )}

          {/* Action or Playing Badge */}
          {!isAllIn && isActive && (
            <div className="mt-1.5 flex items-center gap-1.5 opacity-100 transition-opacity duration-300">
              <div className="w-1.5 h-1.5 rounded-full shadow-md bg-red-500 animate-ping shadow-red-500/50"></div>
              <span className="text-[7px] uppercase tracking-widest font-bold text-red-400">Playing...</span>
            </div>
          )}

          {!isAllIn && !isActive && lastAction && (
            <div className="mt-1.5 px-2 py-0.5 bg-blue-600/80 border border-blue-400/50 text-white font-sans font-bold text-[7px] tracking-widest rounded shadow-md select-none uppercase">
              {lastAction}
            </div>
          )}
        </div>
      </DreiHtml>
    </group>
  );
}

interface TableSceneProps {
  gameState: any;
  socketId: string;
  potChips: ChipData[];
  playersList?: Array<{ id: string; name: string }>;
}

function getSeatMapping(playerCount: number) {
  if (playerCount <= 0) return [];
  if (playerCount === 1) return [0];
  if (playerCount === 2) return [0, 2]; // Avoid Top Center (3)
  if (playerCount === 3) return [0, 2, 4];
  if (playerCount === 4) return [0, 1, 2, 4];
  // Max 5 seats, completely omitting Seat 3 (Top Center)
  return [0, 1, 2, 4, 5];
}

// Scene setup (lights, table, and camera targets)
function TableScene({ gameState, socketId, potChips, playersList = [] }: TableSceneProps) {
  const { size } = useThree();

  const activePlayers = gameState ? gameState.players : playersList;
  const localIndex = activePlayers.length > 0
    ? Math.max(0, activePlayers.findIndex((p: any) => p.id === socketId))
    : 0;

  // Radial positions for 6 physical seats along an ellipse
  const a = 2.5;
  const b = 1.4;
  const seats = Array.from({ length: 6 }).map((_, physicalSeatIndex) => {
    // Start at bottom center (90 deg / Math.PI/2) and distribute evenly
    const theta = Math.PI / 2 + (physicalSeatIndex * (Math.PI * 2)) / 6;
    return {
      x: a * Math.cos(theta),
      z: b * Math.sin(theta),
      label: `Seat ${physicalSeatIndex + 1}`,
      index: physicalSeatIndex
    };
  });

  const seatMapping = getSeatMapping(activePlayers.length);

  // Responsive FOV: Dynamic zoom out based on aspect ratio to guarantee the table fits.
  // Standard aspect is around 1.77 (16:9). If it goes below 1.5, we widen the FOV.
  const aspect = size.width / size.height;
  const isMobile = size.width < 768;
  
  let cameraFov = 35;
  if (aspect < 1.6) {
    cameraFov = 35 * (1.6 / Math.max(aspect, 0.45)); // Scale up FOV as width gets narrower
  }
  if (cameraFov > 80) cameraFov = 80; // clamp max FOV
  
  const cameraZ = isMobile ? 5.5 : 4.5;

  return (
    <>
      {/* Sleek Gray Casino Fog */}
      <fog attach="fog" args={['#4a4a4a', 12, 25]} />

      {/* Camera Configuration */}
      <PerspectiveCamera makeDefault position={[0, 4.5, cameraZ]} fov={cameraFov} />

      {/* Lighting */}
      <ambientLight intensity={1.5} />

      <spotLight
        position={[0, 8, 0]}
        angle={Math.PI / 2.2}
        penumbra={0.6}
        intensity={15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0001}
      />

      <directionalLight position={[3, 5, 3]} intensity={1.5} />
      <directionalLight position={[-3, 4, -2]} intensity={0.8} />

      {/* 3D Poker Table (BDUno Style Oval) */}
      <group position={[0, 0, 0]}>
        {/* Outer Wooden Rim */}
        <mesh receiveShadow castShadow scale={[1.7, 1, 1]}>
          <cylinderGeometry args={[2.0, 2.0, 0.15, 64]} />
          <meshStandardMaterial
            color="#3b2210"
            roughness={0.4}
            metalness={0.1}
          />
        </mesh>

        {/* Inner Green Felt */}
        <mesh receiveShadow position={[0, 0.08, 0]} scale={[1.7, 1, 1]}>
          <cylinderGeometry args={[1.85, 1.85, 0.02, 64]} />
          <meshStandardMaterial
            color="#0c4a2a"
            roughness={0.9}
            metalness={0.0}
          />
        </mesh>

        {/* Table felt details */}
        <CommunityCardPlaceholders />

        {/* Player Seats */}
        {seats.map((seat) => {
          if (seat.index === 3) return null; // Do not render any seat ring at the Dealer position

          const playerRelativeIndex = seatMapping.indexOf(seat.index);
          const player = playerRelativeIndex !== -1
            ? activePlayers[(localIndex + playerRelativeIndex) % activePlayers.length]
            : null;

          const label = player ? player.name : `Empty Seat`;
          const chips = player ? (player.chips !== undefined ? player.chips : 0) : 0;
          const isActive = player && gameState ? (player.id === gameState.activeBettorId && gameState.phase !== 'SHOWDOWN') : false;
          const isAllIn = player && gameState ? (player.status === 'all-in') : false;
          const isReady = player ? playersList.find(p => p.id === player.id)?.isReady : false;
          const lastAction = player ? player.lastAction : null;

          return (
            <PlayerSeat
              key={seat.index}
              x={seat.x}
              z={seat.z}
              label={label}
              chips={chips}
              isActive={isActive}
              isAllIn={isAllIn}
              isReady={isReady}
              lastAction={lastAction}
            />
          );
        })}

        {/* Player Chip Stacks */}
        {gameState && seats.map((seat) => {
          const playerRelativeIndex = seatMapping.indexOf(seat.index);
          const player = playerRelativeIndex !== -1
            ? gameState.players[(localIndex + playerRelativeIndex) % gameState.players.length]
            : null;

          if (!player || player.chips <= 0 || player.status === 'folded') return null;

          return (
            <ChipStack3D
              key={`stack-${seat.index}`}
              value={player.chips}
              x={seat.x * 0.65 - 0.3}
              z={seat.z * 0.65}
            />
          );
        })}

        {/* Pot Chips (Flying + Landed) */}
        {potChips.map((chip) => (
          <PokerChip3D
            key={chip.id}
            color={chip.color}
            initialPos={chip.initialPos}
            targetPos={chip.targetPos}
            delay={chip.delay}
          />
        ))}
      </group>

      {/* Floor Shadow Catcher */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.075, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial opacity={0.4} />
      </mesh>
    </>
  );
}

interface PokerTable3DProps {
  gameState: any;
  socketId: string;
  playersList?: Array<{ id: string; name: string }>;
}

export default function PokerTable3D({ gameState, socketId, playersList = [] }: PokerTable3DProps) {
  const [lastPot, setLastPot] = useState(0);
  const [potChips, setPotChips] = useState<ChipData[]>([]);
  const prevPlayersRef = useRef<any[]>([]);

  const seats = Array.from({ length: 6 }).map((_, physicalSeatIndex) => {
    const theta = Math.PI / 2 + (physicalSeatIndex * (Math.PI * 2)) / 6;
    const a = 2.5;
    const b = 1.4;
    return {
      x: a * Math.cos(theta),
      z: b * Math.sin(theta),
      index: physicalSeatIndex
    };
  });

  const localIndex = gameState
    ? Math.max(0, gameState.players.findIndex((p: any) => p.id === socketId))
    : 0;

  // React to pot size adjustments to trigger chip flight animations
  useEffect(() => {
    if (!gameState) {
      setPotChips([]);
      setLastPot(0);
      prevPlayersRef.current = [];
      return;
    }

    if (gameState.pot > lastPot) {
      // Find who placed the bet by seeing whose chips decreased
      let bettorIndex = -1;
      if (prevPlayersRef.current.length > 0) {
        for (let i = 0; i < gameState.players.length; i++) {
          const currP = gameState.players[i];
          const prevP = prevPlayersRef.current.find((p: any) => p.id === currP.id);
          if (prevP && currP.chips < prevP.chips) {
            bettorIndex = i;
            break;
          }
        }
      }

      // Fallback if we couldn't detect a decrease
      if (bettorIndex === -1) {
        bettorIndex = gameState.players.findIndex((p: any) => p.id === gameState.activeBettorId);
      }

      const playerCount = gameState.players.length;
      const relativeIndex = bettorIndex > -1 ? (bettorIndex - localIndex + playerCount) % playerCount : 0;
      const seatMapping = getSeatMapping(playerCount);
      const seatIndex = seatMapping[relativeIndex] ?? 0;
      const seat = seats[seatIndex];

      const chipColors = ['#b91c1c', '#15803d', '#1e3a8a', '#d97706', '#4b5563'];
      const chosenColor = chipColors[seatIndex % chipColors.length];

      // Spawn 5 flying chips from player seat into the pot
      const newChips: ChipData[] = [];
      for (let i = 0; i < 5; i++) {
        const chipId = `chip-${seatIndex}-${Date.now()}-${i}`;
        const targetX = (Math.random() - 0.5) * 0.4;
        const targetZ = -1.2 + (Math.random() - 0.5) * 0.2; // Gather chips near the top-middle of the green felt
        const targetY = 0.081 + (potChips.length + i) * 0.0022;

        newChips.push({
          id: chipId,
          color: chosenColor,
          initialPos: [
            seat.x * 0.76 + (Math.random() - 0.5) * 0.05,
            0.081 + i * 0.012,
            seat.z * 0.76 + (Math.random() - 0.5) * 0.05
          ],
          targetPos: [targetX, targetY, targetZ],
          delay: i * 0.05,
        });
      }

      setPotChips(prev => [...prev, ...newChips]);
      setLastPot(gameState.pot);
    } else if (gameState.pot === 0 && gameState.phase !== 'SHOWDOWN') {
      // Pot swept normally
      setPotChips([]);
      setLastPot(0);
    }

    // Handle Showdown Animation
    if (gameState.phase === 'SHOWDOWN' && gameState.winners && gameState.winners.length > 0) {
      // Grab the first winner for the pot sweep animation
      const winnerIndex = gameState.players.findIndex((p: any) => p.id === gameState.winners[0].id);
      const playerCount = gameState.players.length;
      const relativeIndex = winnerIndex > -1 ? (winnerIndex - localIndex + playerCount) % playerCount : 0;
      const seatMapping = getSeatMapping(playerCount);
      const seatIndex = seatMapping[relativeIndex] ?? 0;
      const seat = seats[seatIndex];

      // Animate existing pot chips flying to the winner's seat
      setPotChips(prev => prev.map(chip => ({
        ...chip,
        targetPos: [
          seat.x * 0.76 + (Math.random() - 0.5) * 0.1,
          0.081,
          seat.z * 0.76 + (Math.random() - 0.5) * 0.1
        ]
      })));

      // Clear chips after they fly
      setTimeout(() => {
        setPotChips([]);
        setLastPot(0);
      }, 1500); // 1.5s is enough for the spring animation to complete
    }

    // Store current players state for the next update
    prevPlayersRef.current = JSON.parse(JSON.stringify(gameState.players));
  }, [gameState?.pot, gameState?.activeBettorId, lastPot, localIndex]);

  return (
    <div style={{ width: '100vw', height: '100vh', background: 'radial-gradient(circle at center, #6a6a6a 0%, #2a2a2a 100%)', position: 'relative', overflow: 'hidden' }}>
      <Canvas
        shadows
        gl={{ antialias: true }}
        style={{ width: '100vw', height: '100vh' }}
      >
        <TableScene
          gameState={gameState}
          socketId={socketId}
          potChips={potChips}
          playersList={playersList}
        />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableRotate={false}
          target={[0, 0, 0.3]}
        />
      </Canvas>
    </div>
  );
}
