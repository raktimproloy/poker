'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Card {
  rank: string;
  suit: string;
  value: number;
}

interface Player {
  id: string;
  name: string;
  status: string;
  holeCards: Card[];
  avatar_url?: string;
  avatar_decoration?: string;
}

interface GameState {
  phase: string;
  pot: number;
  communityCards: Card[];
  players: Player[];
  activeBettorId: string | null;
}

interface CardsOverlayProps {
  gameState: GameState | null;
  socketId: string;
  playersList?: Array<{ id: string; name: string }>;
}

const PlayingCard2D = ({ rank, suit, isHidden = false, className = '' }: { rank?: string, suit?: string, isHidden?: boolean, className?: string }) => {
  if (isHidden || !rank || rank === '?') {
    return (
      <img
        src="/cards/Backpart_1.png"
        alt="Card Back"
        className={`w-14 h-20 sm:w-16 sm:h-24 md:w-20 md:h-28 rounded-md md:rounded-lg shadow-xl object-contain ${className}`}
      />
    );
  }

  const suitMap: { [key: string]: string } = {
    'H': 'Hearts',
    'D': 'Diamonds',
    'C': 'Clubs',
    'S': 'Spades',
    'HEARTS': 'Hearts',
    'DIAMONDS': 'Diamonds',
    'CLUBS': 'Clubs',
    'SPADES': 'Spades'
  };

  const normalizedSuit = suit ? suit.toUpperCase() : '';
  const formattedSuit = suitMap[normalizedSuit] || (suit ? suit.charAt(0).toUpperCase() + suit.slice(1).toLowerCase() : '');
  const formattedRank = rank ? rank.toUpperCase() : '';

  return (
    <img
      src={`/cards/${formattedSuit}_${formattedRank}.png`}
      alt={`${rank} of ${suit}`}
      className={`w-14 h-20 sm:w-16 sm:h-24 md:w-20 md:h-28 rounded-md md:rounded-lg shadow-xl object-contain ${className}`}
    />
  );
};

function getSeatMapping(playerCount: number) {
  if (playerCount <= 0) return [];
  if (playerCount === 1) return [0];
  if (playerCount === 2) return [0, 2]; // Avoid Top Center (3)
  if (playerCount === 3) return [0, 2, 4];
  if (playerCount === 4) return [0, 1, 2, 4];
  // Max 5 seats, completely omitting Seat 3 (Top Center)
  return [0, 1, 2, 4, 5];
}

export default function CardsOverlay({ gameState, socketId, playersList = [] }: CardsOverlayProps) {
  if (!gameState) return null;

  const activePlayers = gameState.players || [];
  const localIndex = activePlayers.length > 0
    ? Math.max(0, activePlayers.findIndex(p => p.id === socketId))
    : 0;

  // Seat positions in CSS absolute coordinates for opponents (excluding seat 0 which is local player)
  // 6 max players. Seat 0 is bottom center.
  // Seat 1: Bottom Left, Seat 2: Top Left, Seat 3: Top Center, Seat 4: Top Right, Seat 5: Bottom Right
  const seatClasses = [
    'bottom-[35%] md:bottom-[10%] left-1/2 -translate-x-1/2 scale-75 md:scale-100 origin-bottom', // Local Player (Seat 0) - Moved much higher on mobile to clear ActionPanel
    'bottom-[30%] md:bottom-[25%] left-2 md:left-[8%] scale-75 md:scale-100 origin-left', // Seat 1
    'top-[25%] left-2 md:left-[8%] scale-75 md:scale-100 origin-left',    // Seat 2
    'top-[10%] left-1/2 -translate-x-1/2 scale-75 md:scale-100 origin-top', // Seat 3
    'top-[25%] right-2 md:right-[8%] scale-75 md:scale-100 origin-right',   // Seat 4
    'bottom-[30%] md:bottom-[25%] right-2 md:right-[8%] scale-75 md:scale-100 origin-right', // Seat 5
  ];

  const communityCards = gameState.communityCards || [];

  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">

      {/* Dealer UI */}
      <div className="absolute top-[15%] left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-30">
        <div className="bg-neutral-900 border border-neutral-700/50 rounded-full h-20 w-20 flex items-center justify-center shadow-lg">
          <span className="text-4xl">🤵</span>
        </div>
        <span className="text-[8px] sm:text-[9px] font-mono font-bold text-neutral-400 mt-1 uppercase tracking-widest bg-neutral-950/80 px-2 py-0.5 rounded backdrop-blur">Dealer</span>
      </div>

      {/* Pot Display */}
      {gameState.pot > 0 && (
        <div className="absolute top-[27%] left-1/2 -translate-x-1/2 flex items-center justify-center animate-in fade-in zoom-in duration-500 z-30">
          <div className="bg-neutral-950/80 backdrop-blur-md border border-neutral-700/50 px-4 py-1.5 rounded-full shadow-2xl flex items-center gap-2">
            <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-widest font-bold">Pot</span>
            <span className="text-sm font-mono text-amber-400 font-black tracking-wider">${gameState.pot}</span>
          </div>
        </div>
      )}

      {/* Community Cards (Center of screen) */}
      {communityCards.length > 0 && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center gap-1 sm:gap-2 scale-75 md:scale-100 origin-center">
          <AnimatePresence>
            {communityCards.map((card, idx) => (
              <motion.div
                key={`comm-${idx}-${card.rank}-${card.suit}`}
                initial={{ y: -300, opacity: 0, scale: 0.5 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20, delay: idx * 0.1 }}
              >
                <PlayingCard2D
                  rank={card.rank}
                  suit={card.suit}
                  isHidden={card.rank === '?'}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Player Cards */}
      {Array.from({ length: 6 }).map((_, physicalSeatIndex) => {
        const seatMapping = getSeatMapping(activePlayers.length);
        const playerRelativeIndex = seatMapping.indexOf(physicalSeatIndex);

        const player = playerRelativeIndex !== -1
          ? activePlayers[(localIndex + playerRelativeIndex) % activePlayers.length]
          : null;

        if (!player || player.status === 'folded' || !player.holeCards || player.holeCards.length < 2) {
          return null;
        }

        const isLocalPlayer = playerRelativeIndex === 0;

        return (
          <div
            key={`player-cards-${physicalSeatIndex}`}
            className={`absolute flex ${isLocalPlayer ? 'flex-col items-center justify-center' : 'flex-row items-center'} gap-2 transition-all duration-500 ${seatClasses[physicalSeatIndex]}`}
          >
            {/* Player name label & avatar beside cards if not local */}
            {!isLocalPlayer && (
              <div className="flex flex-col items-center gap-1">
                <div className="relative w-8 h-8 rounded-full bg-neutral-800 border border-neutral-600 shadow-xl overflow-hidden flex items-center justify-center">
                  {player.avatar_url ? (
                    <img src={player.avatar_url} alt={player.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white text-xs font-bold uppercase">{player.name.charAt(0)}</span>
                  )}
                  {player.avatar_decoration && (
                    <img src={player.avatar_decoration} alt="Decoration" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                  )}
                </div>
                <span className="bg-neutral-900/80 backdrop-blur text-white text-[9px] font-mono px-2 py-0.5 rounded shadow-lg whitespace-nowrap">
                  {player.name}
                </span>
              </div>
            )}

            {/* The cards */}
            <div className={`flex items-center ${isLocalPlayer ? 'gap-4' : '-space-x-8 md:-space-x-10'}`}>
              
              {isLocalPlayer && (
                <div className="flex flex-col items-center gap-1 mt-4 mr-2">
                  <div className="relative w-12 h-12 rounded-full bg-neutral-800 border-2 border-amber-500 shadow-xl overflow-hidden flex items-center justify-center">
                    {player.avatar_url ? (
                      <img src={player.avatar_url} alt={player.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-amber-500 text-lg font-black uppercase">{player.name.charAt(0)}</span>
                    )}
                    {player.avatar_decoration && (
                      <img src={player.avatar_decoration} alt="Decoration" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
                    )}
                  </div>
                  <span className="bg-neutral-900/90 border border-neutral-700 text-amber-500 text-[10px] font-mono px-2 py-0.5 rounded shadow-lg whitespace-nowrap font-bold">
                    {player.name}
                  </span>
                </div>
              )}

              <div className={`flex ${isLocalPlayer ? 'gap-2' : ''}`}>
                <motion.div
                  key={`card0-${player.holeCards[0].rank}`}
                  initial={{ rotateY: 90, scale: 0.8, x: isLocalPlayer ? 0 : -200, y: isLocalPlayer ? -300 : -200 }}
                  animate={{ rotateY: 0, scale: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.5, delay: playerRelativeIndex * 0.15 }}
                >
                  <PlayingCard2D
                    rank={player.holeCards[0].rank}
                    suit={player.holeCards[0].suit}
                    isHidden={!isLocalPlayer && gameState.phase !== 'SHOWDOWN'}
                    className={!isLocalPlayer ? '-rotate-6' : 'rotate-[-2deg] -translate-y-2'}
                  />
                </motion.div>
                <motion.div
                  key={`card1-${player.holeCards[1].rank}`}
                  initial={{ rotateY: 90, scale: 0.8, x: isLocalPlayer ? 0 : -200, y: isLocalPlayer ? -300 : -200 }}
                  animate={{ rotateY: 0, scale: 1, x: 0, y: 0 }}
                  transition={{ duration: 0.5, delay: playerRelativeIndex * 0.15 + 0.1 }}
                >
                  <PlayingCard2D
                    rank={player.holeCards[1].rank}
                    suit={player.holeCards[1].suit}
                    isHidden={!isLocalPlayer && gameState.phase !== 'SHOWDOWN'}
                    className={!isLocalPlayer ? 'rotate-6' : 'rotate-[2deg] -translate-y-2'}
                  />
                </motion.div>
              </div>
            </div>
          </div>
        );
      })}

    </div>
  );
}
