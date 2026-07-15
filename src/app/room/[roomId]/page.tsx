'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import PokerTableWrapper from '../../../components/PokerTableWrapper';
import ActionPanel from '../../../components/ActionPanel';
import CardsOverlay from '../../../components/CardsOverlay';
import ProfileChip from '../../../components/ProfileChip';
import AchievementsPanel from '../../../components/AchievementsPanel';
import DailyBonusPanel from '../../../components/DailyBonusPanel';
import { supabase } from '../../../lib/supabase';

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
    // Check for username in URL params first
    const urlParams = new URLSearchParams(window.location.search);
    const userParam = urlParams.get('username') || urlParams.get('name');
    if (userParam) {
      setPlayerName(userParam);
    } else {
      // Fallback to Supabase session if no URL param
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setPlayerName(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Player');
        }
      });
    }
  }, []);

  const [uiScale, setUiScale] = useState<number>(1);

  useEffect(() => {
    const handleResize = () => {
      // For real-time fluid scaling, we use a single baseline for desktops and another for very small screens.
      // 1280 is a good safe baseline width for desktop UI layout.
      const baseWidth = window.innerWidth < 768 ? 390 : 1280; 
      
      let scale = window.innerWidth / baseWidth;
      
      // Allow it to shrink much more to avoid cutting off when window is half-screened
      scale = Math.max(0.3, Math.min(1.5, scale));
      
      setUiScale(scale);
    };

    window.addEventListener('resize', handleResize);
    handleResize(); // Initial call
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!playerName || socket) return;

    // Connect to Socket.io backend
    const s = io(process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001/bdpoker', {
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
          <div className="bg-neutral-900 border border-neutral-800 p-6 md:p-8 rounded-2xl shadow-2xl flex flex-col items-center max-w-sm w-full mx-4">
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

      {/* --- UNSCALED HUD ELEMENTS --- */}
      
      {/* Achievements Panel */}
      <div className="pointer-events-auto z-40 absolute top-0 left-0 w-full h-full" style={{ pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto' }}>
          <AchievementsPanel />
          <DailyBonusPanel />
        </div>
      </div>

      {/* Error Message banner */}
      {errorMsg && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-40 w-full max-w-md p-4 bg-red-950/80 border border-red-900 text-red-200 text-xs rounded-xl shadow-2xl backdrop-blur-sm select-none text-center">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Floating Room ID HUD */}
      <div className="absolute top-20 left-4 md:top-[140px] md:left-6 z-40 select-none scale-75 origin-top-left md:scale-100">
        <div className="bg-neutral-950/80 backdrop-blur-md border border-neutral-800 p-4 rounded-xl shadow-2xl pointer-events-auto">
          <span className="text-[10px] font-bold font-mono tracking-widest text-neutral-500 uppercase block mb-1">
            Active Room
          </span>
          <div className="flex items-center gap-3">
            <span className="text-2xl font-black font-mono tracking-wider text-amber-500">
              {roomId}
            </span>
            <button 
              onClick={() => {
                navigator.clipboard.writeText(window.location.origin + '/room/' + roomId);
                const btn = document.getElementById('copyBtnText');
                if(btn) {
                  btn.innerText = 'Copied!';
                  setTimeout(() => btn.innerText = 'Copy Link', 2000);
                }
              }}
              className="bg-neutral-800 hover:bg-neutral-700 transition-colors px-2 py-1 rounded border border-neutral-600 flex items-center gap-1 cursor-pointer active:scale-95"
              title="Copy Invite Link"
            >
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" className="text-neutral-300">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
              </svg>
              <span id="copyBtnText" className="text-[9px] font-mono font-bold text-neutral-300">Copy Link</span>
            </button>
          </div>
          <span className="text-[9px] font-mono text-neutral-400 block mt-1 pointer-events-none">
            Joined as: {playerName}
          </span>
        </div>
      </div>

      {/* Player Status (Ready / Waiting / Avatar) */}
      <div className="absolute top-4 right-4 md:top-6 md:right-6 z-40 flex flex-col gap-2 items-end scale-90 origin-top-right md:scale-100 pointer-events-auto">
        <div className="flex gap-2">
          {/* Profile Chip */}
          <ProfileChip />

          {/* Status Indicator */}
          <div className="bg-neutral-950/80 backdrop-blur-md border border-neutral-800 py-2.5 px-4 rounded-xl shadow-2xl flex items-center gap-2 select-none">
            <div className={`w-2 h-2 rounded-full animate-pulse shadow-md ${
              lobbyStatus === 'Lobby Connected' ? 'bg-green-500 shadow-green-500/50' : 'bg-red-500 shadow-red-500/50'
            }`}></div>
            <span className="text-[10px] font-bold font-mono tracking-wider text-neutral-300 uppercase">
              {lobbyStatus}
            </span>
          </div>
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


      {/* --- SCALED GAME UI OVERLAYS --- */}
      <div 
        className="pointer-events-none absolute"
        style={{ 
          top: `calc(50% - ${50 / uiScale}vh)`, 
          left: `calc(50% - ${50 / uiScale}vw)`, 
          width: `${100 / uiScale}vw`, 
          height: `${100 / uiScale}vh`, 
          transform: `scale(${uiScale})`, 
          transformOrigin: 'center center',
          zIndex: 20
        }}
      >
        {/* 2D Cards Overlay */}
        <CardsOverlay gameState={gameState} socketId={socketId} playersList={playersList} />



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
      
      </div> {/* END OF SCALED WRAPPER */}
    </main>
  );
}
