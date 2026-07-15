'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { motion, AnimatePresence } from 'framer-motion';
import { Coins, Sparkles, X } from 'lucide-react';

export function SignupBonusModal() {
  const [isVisible, setIsVisible] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkEligibility = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('signup_bonus_claimed')
        .eq('id', user.id)
        .single();

      if (!error && data && data.signup_bonus_claimed === false) {
        setUserId(user.id);
        setIsVisible(true);
      }
    };

    // Check immediately on mount
    checkEligibility();

    // Listen for auth state changes (like when the hash token is processed)
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || session) {
        checkEligibility();
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleClaim = async () => {
    if (!userId || isClaiming) return;
    setIsClaiming(true);

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          balance: 1000, 
          signup_bonus_claimed: true 
        })
        .eq('id', userId)
        .eq('signup_bonus_claimed', false);

      if (!updateError) {
        setIsVisible(false);
        window.dispatchEvent(new Event('signup_bonus_claimed'));
      }
    } catch (err) {
      console.error('Failed to claim bonus:', err);
    } finally {
      setIsClaiming(false);
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 50 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-[90%] max-w-md bg-gradient-to-b from-[#1a1a2e] to-[#0f0f1a] border border-cyan-500/30 rounded-3xl p-8 shadow-[0_0_50px_rgba(6,182,212,0.2)] overflow-hidden text-center"
          >
            {/* Ambient glows inside modal */}
            <div className="absolute top-[-50%] left-[-50%] w-full h-full bg-cyan-500/20 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute bottom-[-50%] right-[-50%] w-full h-full bg-purple-500/20 rounded-full blur-[80px] pointer-events-none" />

            <button
              onClick={() => setIsVisible(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors z-10"
            >
              <X size={24} />
            </button>

            <div className="relative z-10">
              <div className="w-24 h-24 mx-auto mb-6 relative flex items-center justify-center">
                <div className="absolute inset-0 bg-cyan-500/20 rounded-full animate-ping" />
                <div className="relative w-full h-full bg-gradient-to-br from-cyan-400 to-purple-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.5)] border-2 border-white/20">
                  <Coins size={48} className="text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]" />
                </div>
              </div>

              <h2 className="text-3xl font-black text-white mb-2 uppercase tracking-widest drop-shadow-md font-sans">
                Welcome to Aftonix!
              </h2>
              
              <p className="text-gray-300 font-mono text-sm mb-8 leading-relaxed">
                As a special thank you for joining, claim your starting bonus to jump straight into the action.
              </p>

              <div className="bg-black/40 border border-white/5 rounded-2xl p-6 mb-8 transform transition-transform hover:scale-105">
                <div className="flex items-center justify-center gap-3 text-cyan-400 font-black text-5xl tracking-wider font-sans">
                  <Sparkles size={32} className="text-cyan-400 animate-pulse" />
                  1,000
                </div>
                <div className="text-xs text-gray-500 font-mono uppercase tracking-[0.2em] mt-2">
                  Aftonix Coins
                </div>
              </div>

              <button
                onClick={handleClaim}
                disabled={isClaiming}
                className="w-full relative group overflow-hidden rounded-xl bg-cyan-400 text-[#050505] font-black text-xl uppercase tracking-widest py-4 transition-all hover:scale-[1.02] active:scale-95 shadow-[0_0_20px_rgba(34,211,238,0.4)] disabled:opacity-50 disabled:pointer-events-none font-sans"
              >
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                <span className="relative">{isClaiming ? 'Claiming...' : 'Claim Bonus'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
