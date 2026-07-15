"use client";
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

const DAILY_REWARDS = [400, 900, 1500, 2300, 3100, 4000, 5000];

export default function DailyBonusPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [bonusData, setBonusData] = useState<{
    canClaimToday: boolean;
    currentStreak: number;
    nextRewardAmount: number;
    streakReset: boolean;
  } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBonus = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        try {
          const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001'}/v1/auth/daily-bonus?profile_id=${user.id}`);
          if (res.ok) {
            const data = await res.json();
            setBonusData(data);
            if (data.canClaimToday) {
              setIsOpen(true);
            }
          }
        } catch (err) {
          console.error('Failed to fetch daily bonus:', err);
        }
      }
      setLoading(false);
    };
    fetchBonus();
  }, []);

  const claimBonus = async () => {
    if (!userId || !bonusData?.canClaimToday) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001'}/v1/auth/daily-bonus/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile_id: userId })
      });
      if (res.ok) {
        const data = await res.json();
        setBonusData({
          ...bonusData,
          canClaimToday: false,
          currentStreak: data.newStreak,
          nextRewardAmount: DAILY_REWARDS[Math.min(data.newStreak, 6)]
        });
        window.dispatchEvent(new CustomEvent('balanceUpdated', { detail: { addedAmount: data.reward } }));
      }
    } catch (err) {
      console.error('Failed to claim daily bonus:', err);
    }
  };

  if (loading) return null;

  return (
    <>
      {/* Toggle Button */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{
          position: 'fixed',
          left: isOpen ? '360px' : '80px', // Right of achievements button (20px + 50px + 10px spacing)
          top: '24px',
          zIndex: isOpen ? 10001 : 9997,
          width: '50px',
          height: '50px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #0ea5e9, #38bdf8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 0 15px rgba(14, 165, 233, 0.4), inset 0 2px 5px rgba(255,255,255,0.5)',
          transition: 'all 0.3s cubic-bezier(0.25, 1, 0.5, 1)',
          border: '2px solid rgba(255, 255, 255, 0.5)'
        }}
        title="Daily Bonus"
      >
        <span style={{ fontSize: '1.5rem', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.5))' }}>🎁</span>
        {bonusData?.canClaimToday && (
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
          }}>+1</span>
        )}
      </div>

      {/* Foldable Panel */}
      <div style={{
        position: 'fixed',
        left: isOpen ? '0' : '-360px',
        top: '0',
        bottom: '0',
        width: '340px',
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(16px)',
        borderRight: '1px solid rgba(14, 165, 233, 0.3)',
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
          background: 'linear-gradient(to bottom, rgba(14,165,233,0.1), transparent)',
          borderBottom: '1px solid rgba(14, 165, 233, 0.2)'
        }}>
          <h2 style={{ color: '#38bdf8', margin: 0, fontSize: '1.5rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '2px', textShadow: '0 0 10px rgba(14,165,233,0.5)' }}>
            Daily Bonus
          </h2>
          <p style={{ color: '#d1d5db', fontSize: '0.9rem', margin: '5px 0 0' }}>Current Streak: {bonusData?.currentStreak || 0} Days</p>
          {bonusData?.streakReset && (
            <p style={{ color: '#ef4444', fontSize: '0.8rem', margin: '5px 0 0', fontWeight: 'bold' }}>You missed a day! Streak reset.</p>
          )}
        </div>

        {/* Scrollable Content */}
        <div 
          className="bonus-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
        }}>
          <p style={{ color: '#9ca3af', fontSize: '0.9rem', margin: '0 0 10px' }}>Log in every day to get Aftonix Coins!</p>
          
          {DAILY_REWARDS.map((reward, index) => {
            const dayNum = index + 1;
            const isToday = bonusData?.currentStreak === index && bonusData?.canClaimToday;
            const isClaimed = bonusData ? index < bonusData.currentStreak : false;
            // For day 7, if streak is > 6, it stays active on the last item
            const isCurrentOrPastDay7 = dayNum === 7 && bonusData && bonusData.currentStreak >= 6;
            const isTodayDay7 = isCurrentOrPastDay7 && bonusData?.canClaimToday;
            const isClaimedDay7 = isCurrentOrPastDay7 && !bonusData?.canClaimToday;

            const isCurrentlyActive = (isToday && dayNum < 7) || isTodayDay7;
            const isAlreadyClaimed = (isClaimed && dayNum < 7) || isClaimedDay7;

            return (
              <div key={index} style={{
                background: isCurrentlyActive ? 'rgba(14, 165, 233, 0.15)' : (isAlreadyClaimed ? 'rgba(34, 197, 94, 0.1)' : 'rgba(0,0,0,0.3)'),
                border: `1px solid ${isCurrentlyActive ? 'rgba(14,165,233,0.5)' : (isAlreadyClaimed ? 'rgba(34, 197, 94, 0.3)' : 'rgba(255,255,255,0.05)')}`,
                borderRadius: '12px',
                padding: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                transition: 'all 0.2s',
                opacity: isAlreadyClaimed ? 0.7 : 1
              }}>
                <div>
                  <span style={{ color: isCurrentlyActive ? '#38bdf8' : (isAlreadyClaimed ? '#4ade80' : 'white'), fontWeight: 'bold', fontSize: '0.95rem', display: 'block' }}>
                    Day {dayNum}{dayNum === 7 ? '+' : ''}
                  </span>
                  <span style={{ color: '#fbbf24', fontSize: '0.9rem', fontWeight: 'bold' }}>🪙 {reward}</span>
                </div>
                <div>
                  {isCurrentlyActive ? (
                    <button 
                      onClick={claimBonus}
                      style={{
                        background: 'linear-gradient(to bottom, #38bdf8, #0284c7)',
                        border: 'none',
                        color: 'white',
                        padding: '6px 16px',
                        borderRadius: '20px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        boxShadow: '0 4px 10px rgba(14,165,233,0.4)',
                        textTransform: 'uppercase',
                        fontSize: '0.8rem'
                      }}
                    >
                      Claim
                    </button>
                  ) : isAlreadyClaimed ? (
                    <span style={{ color: '#4ade80', fontWeight: 'bold', fontSize: '0.9rem' }}>✅ Claimed</span>
                  ) : (
                    <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>🔒</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
