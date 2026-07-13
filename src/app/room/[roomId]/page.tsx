'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import PokerTableWrapper from '../../../components/PokerTableWrapper';
import ActionPanel from '../../../components/ActionPanel';
import CardsOverlay from '../../../components/CardsOverlay';

interface Card {
  rank: string;
  suit: string;
  value: number;
}

interface Player {
  id: string;
  name: string;
  chips: number;
  status: string;
  currentRoundBet: number;
  lastAction?: string | null;
  holeCards: Card[];
}

interface GameState {
  phase: string;
  pot: number;
  currentBet: number;
  minRaise: number;
  communityCards: Card[];
  dealerIndex: number;
  currentTurnIndex: number;
  activeBettorId: string | null;
  players: Player[];
  winners?: { id: string; name: string; amount: number; description: string }[];
}

export default function RoomPage() {
  const params = useParams();
  const roomId = (params.roomId as string).toUpperCase();

  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketId, setSocketId] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('');
  const [playersList, setPlayersList] = useState<Array<{ id: string; name: string, isReady?: boolean }>>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [lobbyStatus, setLobbyStatus] = useState<string>('Connecting...');

  useEffect(() => {
    // Only connect once we have a valid player name entered
  }, []);

  useEffect(() => {
    if (!playerName || socket) return;

    // Connect to Socket.io backend
    const s = io(process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001', {
      transports: ['websocket'],
    });

    s.on('connect', () => {
      setSocket(s);
      setSocketId(s.id || '');
      setLobbyStatus('Lobby Connected');
      setErrorMsg('');
      
      // Auto join room now that we have a name
      s.emit('join_room', { playerName, roomId });
    });

    s.on('room_joined', (data: { roomId: string; players: Array<{ id: string; name: string, isReady?: boolean }> }) => {
      setPlayersList(data.players);
    });

    s.on('player_list', (players: Array<{ id: string; name: string, isReady?: boolean }>) => {
      setPlayersList(players);
    });

    s.on('game_state_update', (state: GameState) => {
      setGameState(state);
      setErrorMsg('');
    });

    s.on('error', (err: { message: string }) => {
      setErrorMsg(err.message);
    });

    s.on('disconnect', () => {
      setLobbyStatus('Disconnected');
    });

    return () => {
      s.disconnect();
    };
  }, [roomId, playerName]);

  const [inputName, setInputName] = useState<string>('');

  const handleToggleReady = () => {
    if (socket) {
      socket.emit('toggle_ready', { roomId });
    }
  };

  const handleAction = (actionType: 'fold' | 'call' | 'raise', amount: number) => {
    if (socket && socketId) {
      socket.emit('player_action', {
        roomId,
        playerId: socketId,
        actionType,
        amount
      });
    }
  };

  // Find local player in the game state
  const localPlayer = gameState?.players.find(p => p.id === socketId);
  const isMyTurn = gameState?.activeBettorId === socketId && gameState.phase !== 'SHOWDOWN';
  const isLocalPlayerReady = playersList.find(p => p.id === socketId)?.isReady;

  return (
    <main style={{ position: 'relative', width: '100vw', height: '100vh', background: '#070708', overflow: 'hidden' }}>
      {!socket ? (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-neutral-950/80 backdrop-blur-md">
          <div className="bg-neutral-900 border border-neutral-800 p-8 rounded-2xl shadow-2xl flex flex-col items-center max-w-sm w-full">
            <h2 className="text-xl font-bold font-mono text-amber-500 mb-6 uppercase tracking-widest text-center">Join Room</h2>
            <p className="text-xs font-mono text-neutral-400 mb-2 text-center uppercase tracking-wider">Room Code: <span className="text-white font-black">{roomId}</span></p>
            <input 
              type="text" 
              placeholder="Enter your name..." 
              value={inputName}
              onChange={(e) => setInputName(e.target.value)}
              className="w-full bg-neutral-950 border border-neutral-700 text-white font-mono text-center rounded-xl p-3 mb-6 focus:outline-none focus:border-amber-500 transition-colors"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && inputName.trim().length > 0) {
                  setPlayerName(inputName.trim());
                }
              }}
            />
            <button 
              onClick={() => {
                if (inputName.trim().length > 0) {
                  setPlayerName(inputName.trim());
                }
              }}
              disabled={inputName.trim().length === 0}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-neutral-800 disabled:text-neutral-500 text-neutral-950 font-bold font-mono uppercase tracking-widest py-3 rounded-xl transition-all active:scale-95"
            >
              Enter Game
            </button>
          </div>
        </div>
      ) : null}

      {/* 3D Canvas Poker Table */}
      <div style={{ position: 'absolute', inset: 0, width: '100vw', height: '100vh', zIndex: 0 }}>
        <PokerTableWrapper gameState={gameState} socketId={socketId} playersList={playersList} />
      </div>

      {/* 2D Cards Overlay */}
      <CardsOverlay gameState={gameState} socketId={socketId} playersList={playersList} />

      {/* Error Message banner */}
      {errorMsg && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-30 w-full max-w-md p-4 bg-red-950/80 border border-red-900 text-red-200 text-xs rounded-xl shadow-2xl backdrop-blur-sm select-none text-center">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Floating Room ID HUD */}
      <div className="absolute top-6 left-6 z-10 pointer-events-none select-none">
        <div className="bg-neutral-950/80 backdrop-blur-md border border-neutral-800 p-4 rounded-xl shadow-2xl">
          <span className="text-[10px] font-bold font-mono tracking-widest text-neutral-500 uppercase block mb-1">
            Active Room
          </span>
          <span className="text-2xl font-black font-mono tracking-wider text-amber-500">
            {roomId}
          </span>
          <span className="text-[9px] font-mono text-neutral-400 block mt-1">
            Joined as: {playerName}
          </span>
        </div>
      </div>

      {/* Connection Status Indicator */}
      <div className="absolute top-6 right-6 z-10 flex flex-col gap-2 items-end">
        <div className="bg-neutral-950/80 backdrop-blur-md border border-neutral-800 py-2.5 px-4 rounded-xl shadow-2xl flex items-center gap-2 select-none">
          <div className={`w-2 h-2 rounded-full animate-pulse shadow-md ${
            lobbyStatus === 'Lobby Connected' ? 'bg-green-500 shadow-green-500/50' : 'bg-red-500 shadow-red-500/50'
          }`}></div>
          <span className="text-[10px] font-bold font-mono tracking-wider text-neutral-300 uppercase">
            {lobbyStatus}
          </span>
        </div>

        {/* Ready button (Lobby State) */}
        {!gameState && playersList.length >= 2 && (
          <button
            type="button"
            onClick={handleToggleReady}
            className={`border font-mono text-[10px] tracking-widest uppercase font-extrabold py-2.5 px-5 rounded-xl shadow-2xl transition-all cursor-pointer z-10 active:scale-95 pointer-events-auto ${isLocalPlayerReady ? 'bg-green-500 hover:bg-green-400 border-green-600 text-neutral-900' : 'bg-amber-500 hover:bg-amber-400 border-amber-600 text-neutral-950'}`}
          >
            {isLocalPlayerReady ? 'Ready ✅' : 'Click to Ready'}
          </button>
        )}

        {!gameState && playersList.length < 2 && (
          <div className="bg-neutral-950/60 border border-neutral-850 backdrop-blur-sm py-2 px-4 rounded-lg text-[9px] font-mono text-neutral-400 uppercase tracking-widest">
            Waiting for players ({playersList.length}/2)
          </div>
        )}
      </div>

      {/* 2D HUD Action Panel */}
      {gameState && localPlayer && (
        <ActionPanel
          roomId={roomId}
          playerId={socketId}
          isActiveTurn={isMyTurn}
          minRaise={gameState.minRaise}
          maxChips={localPlayer.chips}
          currentBet={gameState.currentBet}
          currentRoundBet={localPlayer.currentRoundBet}
          onAction={handleAction}
        />
      )}

      {/* Turn indicator HUD overlay for general table state */}
      {gameState && !isMyTurn && gameState.phase !== 'SHOWDOWN' && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 select-none pointer-events-none">
          <div className="bg-neutral-950/80 border border-neutral-800 backdrop-blur-sm py-2 px-5 rounded-xl shadow-xl flex items-center gap-2">
            <svg className="animate-spin h-3.5 w-3.5 text-neutral-400" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="text-[10px] font-mono tracking-widest text-neutral-300 uppercase">
              <span className="text-amber-500 font-bold">{gameState.players[gameState.currentTurnIndex]?.name}</span> is playing...
            </span>
          </div>
        </div>
      )}

      {/* Showdown display overlay banner (Floating above community cards) */}
      {gameState && gameState.phase === 'SHOWDOWN' && (
        <div className="absolute top-[40%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 select-none pointer-events-auto">
          <div className="flex flex-col items-center gap-1 animate-in slide-in-from-bottom-4 fade-in duration-500">
            {gameState.winners && gameState.winners.length > 0 && (
              <div className="flex flex-col items-center gap-1 my-2">
                {gameState.winners.map((w, idx) => (
                  <div key={idx} className="text-center drop-shadow-2xl">
                    <span className="text-white font-black text-2xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{w.name} Wins</span>
                    <span className="text-green-400 font-black text-xl ml-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">+${w.amount}</span>
                    <div className="text-amber-400 text-sm font-mono uppercase tracking-widest font-extrabold mt-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{w.description}</div>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={handleToggleReady}
              className={`mt-4 px-8 py-2.5 rounded-full text-[11px] font-mono font-black uppercase tracking-widest transition-transform active:scale-95 ${isLocalPlayerReady ? 'bg-green-500 hover:bg-green-400 text-neutral-900 shadow-[0_0_20px_rgba(34,197,94,0.4)]' : 'bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-[0_0_20px_rgba(245,158,11,0.4)]'}`}
            >
              {isLocalPlayerReady ? 'Ready ✅' : 'Ready for Next Hand'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
