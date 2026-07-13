'use client';

import dynamic from 'next/dynamic';

const PokerTable3D = dynamic(() => import('./PokerTable3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#070708] text-white min-h-screen">
      <div className="relative w-12 h-12 flex items-center justify-center">
        <svg className="animate-spin h-10 w-10 text-amber-500" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
      <span className="text-xs font-mono tracking-widest uppercase text-neutral-500 mt-4 animate-pulse">
        Initializing 3D Table...
      </span>
    </div>
  ),
});

interface PokerTableWrapperProps {
  gameState: any;
  socketId: string;
  playersList?: Array<{ id: string; name: string }>;
}

export default function PokerTableWrapper({ gameState, socketId, playersList = [] }: PokerTableWrapperProps) {
  return <PokerTable3D gameState={gameState} socketId={socketId} playersList={playersList} />;
}
