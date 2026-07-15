'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import { supabase } from '../lib/supabase';

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [playerName, setPlayerName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState<any>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Check if we have tokens in hash from Aftonix Login redirect
    const hash = window.location.hash;
    if (hash && hash.includes('access_token')) {
      const params = new URLSearchParams(hash.substring(1));
      const access_token = params.get('access_token');
      const refresh_token = params.get('refresh_token');
      
      if (access_token && refresh_token) {
        supabase.auth.setSession({ access_token, refresh_token }).then(({ data }) => {
          if (data.session) {
            setSession(data.session);
            setPlayerName(data.session.user.user_metadata?.full_name || data.session.user.email?.split('@')[0] || 'Player');
            window.location.hash = ''; // Clear hash
          }
        });
      }
    } else {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setSession(session);
          setPlayerName(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Player');
        }
      });
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session && !playerName) {
        setPlayerName(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Player');
      }
    });

    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam) {
      setMode('join');
      setRoomId(roomParam.toUpperCase());
    }

    return () => subscription.unsubscribe();
  }, []);

  const handleLoginRedirect = () => {
    // Redirect to Aftonix main website login
    const mainWebsiteUrl = process.env.NEXT_PUBLIC_MAIN_WEBSITE_URL || 'http://localhost:3000';
    window.location.href = `${mainWebsiteUrl}/login?gameUrl=${encodeURIComponent(window.location.origin)}`;
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setPlayerName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!playerName.trim()) {
      setError('Player name is required.');
      return;
    }

    if (mode === 'join' && !roomId.trim()) {
      setError('Room ID is required.');
      return;
    }

    setLoading(true);

    const socket = io(process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001/bdpoker', {
      transports: ['websocket'],
      timeout: 5000,
      auth: {
        token: session?.access_token
      }
    });

    socket.on('connect', () => {
      if (mode === 'create') {
        socket.emit('create_room', { playerName: playerName.trim() });
      } else {
        socket.emit('join_room', { playerName: playerName.trim(), roomId: roomId.trim().toUpperCase() });
      }
    });

    socket.on('connect_error', () => {
      setError('Unable to connect to the game server. Make sure the server is running.');
      setLoading(false);
      socket.disconnect();
    });

    socket.on('room_created', (data: { roomId: string }) => {
      setLoading(false);
      socket.disconnect();
      router.push(`/room/${data.roomId}?username=${encodeURIComponent(playerName.trim())}`);
    });

    socket.on('room_joined', (data: { roomId: string }) => {
      setLoading(false);
      socket.disconnect();
      router.push(`/room/${data.roomId}?username=${encodeURIComponent(playerName.trim())}`);
    });

    socket.on('error', (err: { message: string }) => {
      setError(err.message || 'An error occurred.');
      setLoading(false);
      socket.disconnect();
    });
  };

  if (!mounted) return null;

  return (
    <main className="min-h-screen bg-neutral-950 text-white flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-red-900/10 rounded-full blur-3xl -z-10 pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-900/10 rounded-full blur-3xl -z-10 pointer-events-none"></div>

      <div className="max-w-md w-full bg-neutral-900/80 backdrop-blur-md border border-neutral-800 rounded-2xl p-8 shadow-2xl relative">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black tracking-wider bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 bg-clip-text text-transparent uppercase">
            Poker Arena
          </h1>
          <p className="text-neutral-400 text-sm mt-2">
            Multiplayer Texas Hold'em Game Room
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-950/50 border border-red-900 text-red-200 text-sm rounded-xl flex items-start gap-3">
            <span className="text-red-400 mt-0.5">⚠️</span>
            <p className="flex-1 font-medium">{error}</p>
          </div>
        )}

        {!session ? (
          <div className="mb-8 p-5 bg-neutral-950 border border-neutral-800 rounded-xl text-center">
            <h3 className="font-bold text-lg mb-2">Login with Aftonix</h3>
            <p className="text-xs text-neutral-400 mb-4">Sync your profile, balance, and achievements across all games.</p>
            <button
              onClick={handleLoginRedirect}
              className="w-full bg-white text-black py-2.5 rounded-lg font-bold hover:bg-gray-200 transition-colors"
            >
              Log In
            </button>
            <div className="mt-4 flex items-center gap-2">
              <div className="h-px bg-neutral-800 flex-1"></div>
              <span className="text-xs text-neutral-500 uppercase font-bold tracking-widest">Or Play as Guest</span>
              <div className="h-px bg-neutral-800 flex-1"></div>
            </div>
          </div>
        ) : (
          <div className="mb-8 p-4 bg-neutral-950 border border-green-900/30 rounded-xl flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs text-neutral-400 uppercase tracking-widest">Logged in</span>
              <span className="font-bold text-green-400">{session.user.user_metadata?.full_name || session.user.email}</span>
            </div>
            <button onClick={handleLogout} className="text-xs text-neutral-500 hover:text-white transition-colors underline">
              Logout
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 bg-neutral-950 p-1.5 rounded-xl border border-neutral-850 mb-6">
          <button
            type="button"
            onClick={() => { setMode('create'); setError(''); }}
            disabled={loading}
            className={`py-2.5 px-4 text-sm font-semibold rounded-lg transition-all duration-200 ${
              mode === 'create' ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white shadow-md' : 'text-neutral-400 hover:text-white'
            } disabled:opacity-50`}
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => { setMode('join'); setError(''); }}
            disabled={loading}
            className={`py-2.5 px-4 text-sm font-semibold rounded-lg transition-all duration-200 ${
              mode === 'join' ? 'bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md' : 'text-neutral-400 hover:text-white'
            } disabled:opacity-50`}
          >
            Join Room
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="playerName" className="block text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
              Player Name {session ? '(Linked)' : '(Guest)'}
            </label>
            <input
              id="playerName"
              type="text"
              placeholder="Enter your name"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              disabled={loading || !!session}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-600 focus:border-transparent transition-all disabled:opacity-50"
            />
          </div>

          {mode === 'join' && (
            <div>
              <label htmlFor="roomId" className="block text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
                Room ID
              </label>
              <input
                id="roomId"
                type="text"
                placeholder="6-Character Code"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                disabled={loading}
                maxLength={6}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-4 py-3 text-white placeholder-neutral-500 font-mono text-center tracking-widest focus:outline-none focus:ring-2 focus:ring-orange-600 focus:border-transparent transition-all disabled:opacity-50"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-red-600 via-orange-600 to-amber-600 text-white py-3.5 px-4 font-bold rounded-xl shadow-lg shadow-orange-950/20 hover:brightness-110 active:brightness-95 transition-all duration-205 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Connecting...' : mode === 'create' ? 'Create Table' : 'Join Table'}
          </button>
        </form>
      </div>
    </main>
  );
}
