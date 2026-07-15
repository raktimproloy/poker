'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';

export default function PokerProfile() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState('');
  const [achievementsConfig, setAchievementsConfig] = useState<any>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch global profile
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (!error && data) {
        // Fetch poker specific achievements
        const { data: achData } = await supabase
          .from('achievements')
          .select('*')
          .eq('profile_id', user.id)
          .eq('game_name', 'BDPoker'); // Update to BDPoker to match config

        // Fetch config
        try {
          const configRes = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001'}/v1/achievements/config`);
          if (configRes.ok) {
            setAchievementsConfig(await configRes.json());
          }
        } catch (err) {
          console.error('Failed to load achievement configs', err);
        }

        setProfile({
          ...data,
          email: user.email,
          achievements: achData || []
        });
        setNewName(data.username || data.display_name || 'Poker Legend');
      }
      setLoading(false);
    };

    fetchProfile();
  }, []);

  const handleSaveName = async () => {
    if (!newName.trim() || !profile) return;
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ username: newName.trim(), display_name: newName.trim() })
        .eq('id', profile.id);
      
      if (!error) {
        setProfile({ ...profile, username: newName.trim(), display_name: newName.trim() });
        setIsEditingName(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleClaim = async (ach: any) => {
    if (claiming || ach.unclaimed_count <= 0) return;
    setClaiming(ach.id);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001'}/v1/achievements/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_id: profile.id,
          game_name: ach.game_name,
          achievement_key: ach.achievement_key
        })
      });
      const data = await res.json();
      if (data.success) {
        // Update local state
        setProfile((prev: any) => ({
          ...prev,
          balance: prev.balance + data.total_reward,
          achievements: prev.achievements.map((a: any) => 
            a.id === ach.id ? { ...a, unclaimed_count: 0 } : a
          )
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setClaiming(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-700 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-700 flex flex-col items-center justify-center text-white font-mono">
        <h2 className="text-2xl text-amber-500 mb-4 uppercase tracking-widest font-black">Not Logged In</h2>
        <p className="text-neutral-400 mb-8">Please log in through the main Aftonix website to view your profile.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-700 text-white overflow-hidden font-sans relative">
      {/* Background styling for poker */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-neutral-600 via-slate-700 to-slate-700 z-0 opacity-50"></div>
      
      <main className="relative z-10 max-w-4xl mx-auto px-6 py-20">
        <div className="bg-white/10 border border-white/20 backdrop-blur-xl rounded-2xl p-8 shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
          
          {/* Header */}
          <div className="flex items-center gap-6 border-b border-white/20 pb-8">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-amber-700 p-1 shadow-[0_0_25px_rgba(245,158,11,0.3)]">
              <div className="w-full h-full bg-slate-700 rounded-full flex items-center justify-center text-3xl font-mono font-black text-white">
                {profile.username?.charAt(0).toUpperCase() || profile.email?.charAt(0).toUpperCase() || 'P'}
              </div>
            </div>
            <div>
              {isEditingName ? (
                <div className="flex items-center gap-2 mb-1">
                  <input 
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="bg-black/40 border border-amber-500/50 rounded-lg px-3 py-1 text-2xl font-black font-mono tracking-wider text-amber-500 focus:outline-none focus:border-amber-400 max-w-[200px]"
                    autoFocus
                  />
                  <button onClick={handleSaveName} className="p-2 bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-lg transition-colors">
                    ✓
                  </button>
                  <button onClick={() => { setIsEditingName(false); setNewName(profile?.username || profile?.display_name || 'Poker Legend'); }} className="p-2 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors">
                    ✕
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="text-3xl font-black font-mono tracking-wider text-amber-500">{profile.username || 'Poker Legend'}</h1>
                  <button onClick={() => setIsEditingName(true)} className="p-1.5 bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white rounded-lg transition-colors">
                    ✎
                  </button>
                </div>
              )}
              <p className="text-neutral-400 font-mono text-xs tracking-widest uppercase">{profile.email}</p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            <div className="bg-white/5 border border-white/10 rounded-xl p-6 flex flex-col justify-center">
              <p className="text-neutral-400 font-mono text-xs uppercase tracking-widest mb-2">Aftonix Balance</p>
              <p className="text-4xl font-black text-green-400">${profile.balance?.toLocaleString() || 0}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-6 flex flex-col justify-center">
              <p className="text-neutral-400 font-mono text-xs uppercase tracking-widest mb-2">Total Wins</p>
              <p className="text-4xl font-black text-white">{profile.total_wins || 0}</p>
            </div>
          </div>

          {/* Achievements */}
          <div className="mt-12">
            <h2 className="text-lg font-bold font-mono text-white uppercase tracking-widest border-b border-white/20 pb-3 mb-6">Poker Achievements</h2>
            {profile.achievements.filter((a: any) => a.lifetime_count > 0).length > 0 ? (
              <div className="flex flex-col gap-4">
                {profile.achievements.filter((a: any) => a.lifetime_count > 0).map((ach: any) => {
                  let title = ach.achievement_key.replace(/_/g, ' ');
                  let reward = 0;

                  if (achievementsConfig && achievementsConfig[ach.game_name]) {
                    const gameConf = achievementsConfig[ach.game_name];
                    const baseKey = ach.achievement_key.replace(/_\d{4}-\d{2}-\d{2}$/, '');
                    const def = gameConf.lifetime?.find((a: any) => a.id === baseKey) || gameConf.bounties?.find((b: any) => b.id === baseKey);
                    if (def) {
                      title = def.title;
                      reward = def.reward;
                    }
                  }

                  return (
                    <div key={ach.id} className={`p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${ach.unclaimed_count > 0 ? 'bg-amber-500/5 border-amber-500/40 shadow-[0_0_15px_rgba(245,158,11,0.1)]' : 'bg-white/5 border-white/10'}`}>
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded bg-amber-500/20 flex items-center justify-center text-amber-500 text-2xl ${ach.unclaimed_count > 0 ? 'shadow-[0_0_15px_rgba(245,158,11,0.5)]' : ''}`}>
                          🏆
                        </div>
                        <div>
                          <p className="font-bold text-sm text-amber-400 tracking-wider uppercase flex items-center gap-2">
                            {title}
                            <span className="bg-white/10 text-[10px] px-2 py-0.5 rounded-full text-neutral-300 tracking-widest">x{ach.lifetime_count}</span>
                          </p>
                          <p className="text-xs text-amber-500/70 uppercase tracking-widest mt-1">Unlocked</p>
                        </div>
                      </div>
                      {ach.unclaimed_count > 0 && (
                        <button 
                          onClick={() => handleClaim(ach)}
                          disabled={claiming === ach.id}
                          className="w-full sm:w-auto px-4 py-2 bg-amber-500 text-black font-bold uppercase tracking-widest text-xs rounded-lg hover:bg-amber-400 transition-colors shadow-[0_0_20px_rgba(245,158,11,0.3)] disabled:opacity-50"
                        >
                          {claiming === ach.id ? 'Claiming...' : `Claim ${ach.unclaimed_count}x 🪙${reward * ach.unclaimed_count}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 bg-white/5 rounded-xl border border-white/10 border-dashed">
                <p className="text-neutral-400 font-mono text-sm uppercase tracking-widest">No achievements yet</p>
                <p className="text-neutral-500 text-xs mt-2">Play some poker to unlock trophies!</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
