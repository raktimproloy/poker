"use client";
import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function ProfileChip() {
  const [balance, setBalance] = useState<number>(0);

  useEffect(() => {
    const fetchBalance = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('balance')
          .eq('id', user.id)
          .single();
        if (data) {
          setBalance(data.balance);
        }
      }
    };
    fetchBalance();

    // Set up real-time subscription for balance updates
    let subscription: any = null;
    const setupSubscription = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        subscription = supabase
          .channel(`public:profiles:bdpoker-${user.id}-${Date.now()}`)
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` }, payload => {
             setBalance(payload.new.balance);
          })
          .subscribe();
      }
    };
    setupSubscription();

    return () => {
      if (subscription) {
        supabase.removeChannel(subscription);
      }
    };
  }, []);

  return (
    <div 
      onClick={() => window.open('/profile', '_self')}
      className="bg-neutral-950/80 hover:bg-neutral-900 transition-colors backdrop-blur-md border border-neutral-800 py-1.5 px-4 rounded-xl shadow-2xl flex flex-col items-end justify-center select-none pointer-events-auto active:scale-95 cursor-pointer"
      title="View Profile"
    >
      <span className="text-[9px] font-bold font-mono tracking-wider text-amber-500 uppercase mb-0.5">
        Profile
      </span>
      <div className="flex items-center gap-1">
        <span className="text-[10px]">🪙</span>
        <span className="text-amber-400 font-black text-xs font-mono tracking-wider">${balance.toLocaleString()}</span>
      </div>
    </div>
  );
}
