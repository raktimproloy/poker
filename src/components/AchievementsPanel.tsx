"use client";
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function AchievementsPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [unlockedAchievements, setUnlockedAchievements] = useState<Record<string, number>>({});
  const [achievementsConfig, setAchievementsConfig] = useState<{ lifetime: any[], bounties: any[] }>({ lifetime: [], bounties: [] });
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const fetchAchievements = async () => {
      // Fetch dynamic configuration
      try {
        const configRes = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001'}/v1/achievements/config`);
        if (configRes.ok) {
          const configData = await configRes.json();
          if (configData && configData.BDPoker) {
            setAchievementsConfig({
              lifetime: configData.BDPoker.lifetime || [],
              bounties: configData.BDPoker.bounties || []
            });
          }
        }
      } catch (err) {
        console.error('Failed to fetch achievements config:', err);
      }

      // Fetch user's unlocked state
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        const { data } = await supabase
          .from('achievements')
          .select('achievement_key, unclaimed_count')
          .eq('profile_id', user.id)
          .eq('game_name', 'BDPoker');
        
        if (data) {
          const unlockedMap: Record<string, number> = {};
          data.forEach(d => { unlockedMap[d.achievement_key] = d.unclaimed_count; });
          setUnlockedAchievements(unlockedMap);
        }
      }
    };
    fetchAchievements();

    const handleRefresh = () => fetchAchievements();
    window.addEventListener('refreshAchievements', handleRefresh);
    return () => window.removeEventListener('refreshAchievements', handleRefresh);
  }, []);

  const handleClaim = async (achievementKey: string) => {
    if (!userId) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001'}/v1/achievements/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_id: userId, game_name: 'BDPoker', achievement_key: achievementKey })
      });
      if (res.ok) {
        const data = await res.json();
        setUnlockedAchievements(prev => ({
          ...prev,
          [achievementKey]: 0
        }));
        window.dispatchEvent(new CustomEvent('balanceUpdated', { detail: { addedAmount: data.total_reward } }));
      }
    } catch (err) {
      console.error('Failed to claim achievement:', err);
    }
  };

  const totalUnclaimed = Object.values(unlockedAchievements).reduce((sum, count) => sum + (count > 0 ? count : 0), 0);

  return (
    <>
      {/* Toggle Button */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          position: 'fixed',
          left: isOpen ? '360px' : '20px',
          top: '24px',
          zIndex: isOpen ? 10001 : 9997,
          width: '50px',
          height: '50px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #d4af37, #ffdf00)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 0 15px rgba(255, 215, 0, 0.4), inset 0 2px 5px rgba(255,255,255,0.5)',
          transition: 'all 0.3s cubic-bezier(0.25, 1, 0.5, 1)',
          border: '2px solid rgba(255, 255, 255, 0.5)'
        }}
        title="Achievements"
      >
        <span style={{ fontSize: '1.5rem', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.5))' }}>🏆</span>
        {totalUnclaimed > 0 && (
          <span style={{
            position: 'absolute',
            top: '-5px',
            right: '-5px',
            background: '#3b82f6',
            color: 'white',
            fontSize: '0.75rem',
            fontWeight: 'bold',
            padding: '2px 6px',
            borderRadius: '10px',
            border: '2px solid #fff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
          }}>+{totalUnclaimed}</span>
        )}
      </div>

      {/* Foldable Panel */}
      <div style={{
        position: 'fixed',
        left: isOpen ? '0' : '-360px',
        top: '0',
        bottom: '0',
        width: '340px',
        background: 'rgba(20, 15, 5, 0.85)',
        backdropFilter: 'blur(16px)',
        borderRight: '1px solid rgba(255, 215, 0, 0.3)',
        boxShadow: isOpen ? '10px 0 30px rgba(0,0,0,0.5)' : 'none',
        zIndex: isOpen ? 10000 : 9996,
        transition: 'all 0.3s cubic-bezier(0.25, 1, 0.5, 1)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}>
        {/* Header */}
        <div style={{
          padding: '30px 20px 20px',
          background: 'linear-gradient(to bottom, rgba(255,215,0,0.1), transparent)',
          borderBottom: '1px solid rgba(255, 215, 0, 0.2)'
        }}>
          <h2 style={{ color: '#ffdf00', margin: 0, fontSize: '1.5rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '2px', textShadow: '0 0 10px rgba(255,215,0,0.5)' }}>
            Achievements
          </h2>
          <p style={{ color: '#d1d5db', fontSize: '0.9rem', margin: '5px 0 0' }}>{unlockedAchievements.length} / {achievementsConfig.lifetime.length} Unlocked</p>
        </div>

        {/* Scrollable Content */}
        <div 
          className="achievements-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
        }}>
          <h3 style={{ color: '#fbbf24', fontSize: '1.1rem', margin: '0 0 10px', textTransform: 'uppercase', flexShrink: 0 }}>Lifetime</h3>
          {achievementsConfig.lifetime.map(ach => {
            const isUnlocked = Object.keys(unlockedAchievements).includes(ach.id);
            const unclaimedCount = unlockedAchievements[ach.id] || 0;
            return (
              <div key={ach.id} style={{
                background: isUnlocked ? 'rgba(255, 215, 0, 0.15)' : 'rgba(0,0,0,0.3)',
                border: `1px solid ${isUnlocked ? 'rgba(255,215,0,0.5)' : 'rgba(255,255,255,0.05)'}`,
                borderRadius: '12px',
                padding: '12px',
                opacity: isUnlocked ? 1 : 0.6,
                transition: 'all 0.2s',
                flexShrink: 0
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                  <span style={{ color: isUnlocked ? '#ffdf00' : 'white', fontWeight: 'bold', fontSize: '0.95rem' }}>
                    {isUnlocked && '✅ '} {ach.title}
                  </span>
                  {unclaimedCount > 0 ? (
                    <button 
                      onClick={() => handleClaim(ach.id)}
                      style={{ 
                        background: 'linear-gradient(135deg, #4ade80, #22c55e)', 
                        color: 'white', 
                        padding: '4px 10px', 
                        borderRadius: '20px', 
                        fontSize: '0.8rem', 
                        fontWeight: 'bold', 
                        border: 'none',
                        cursor: 'pointer',
                        boxShadow: '0 0 10px rgba(74, 222, 128, 0.5)',
                        animation: 'pulse 2s infinite'
                      }}
                    >
                      CLAIM {unclaimedCount > 1 ? `${unclaimedCount}x` : ''} 🪙{ach.reward * unclaimedCount}
                    </button>
                  ) : (
                    <span style={{ color: '#fbbf24', fontSize: '0.8rem', fontWeight: 'bold', flexShrink: 0 }}>🪙 {ach.reward}</span>
                  )}
                </div>
                <p style={{ color: isUnlocked ? '#d1d5db' : '#6b7280', fontSize: '0.85rem', margin: 0, lineHeight: '1.4' }}>{ach.desc}</p>
              </div>
            );
          })}
          {achievementsConfig.bounties.map(bounty => (
            <div key={bounty.id} style={{
              background: 'rgba(0,0,0,0.4)',
              border: '1px solid rgba(255,215,0,0.4)',
              borderRadius: '12px',
              padding: '12px',
              position: 'relative'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <span style={{ color: 'white', fontWeight: 'bold', fontSize: '0.95rem', wordBreak: 'break-word' }}>{bounty.title}</span>
                <span style={{ background: 'rgba(255,215,0,0.2)', color: '#ffdf00', padding: '2px 6px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 'bold', flexShrink: 0 }}>🪙 {bounty.reward}</span>
              </div>
              <p style={{ color: '#9ca3af', fontSize: '0.85rem', margin: '0 0 10px', lineHeight: '1.4', wordBreak: 'break-word' }}>{bounty.desc}</p>

              {/* Progress Bar Mockup */}
              <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: '0%', height: '100%', background: '#ffdf00', boxShadow: '0 0 10px #ffdf00' }}></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '0.75rem', color: '#6b7280' }}>
                <span>{bounty.current}</span>
                <span>{bounty.target}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
