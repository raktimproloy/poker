'use client';

import { useState, useEffect } from 'react';

interface ActionPanelProps {
  roomId: string;
  playerId: string;
  isActiveTurn: boolean;
  minRaise: number;
  maxChips: number;
  currentBet: number;
  currentRoundBet: number;
  onAction: (actionType: 'fold' | 'call' | 'raise', amount: number) => void;
}

export default function ActionPanel({
  roomId,
  playerId,
  isActiveTurn,
  minRaise,
  maxChips,
  currentBet,
  currentRoundBet,
  onAction,
}: ActionPanelProps) {
  // Call cost is the amount needed to match the current bet
  const callCost = Math.max(0, currentBet - currentRoundBet);
  
  // Lower bound for raising: must be at least the current bet + the minimum raise size
  const minRaiseTarget = Math.min(maxChips, currentBet + minRaise);
  
  const [betAmount, setBetAmount] = useState(minRaiseTarget);

  useEffect(() => {
    setBetAmount(minRaiseTarget);
  }, [minRaiseTarget]);

  return (
    <div className={`absolute bottom-4 left-4 right-4 md:left-auto md:bottom-6 md:right-6 w-auto md:w-[384px] transition-all duration-500 ease-out z-30 pointer-events-auto ${
      isActiveTurn ? 'opacity-100 translate-y-0' : 'opacity-0 pointer-events-none translate-y-8'
    }`}>
      <div className="bg-neutral-900/95 border border-neutral-800 backdrop-blur-md rounded-2xl p-4 md:p-5 shadow-2xl relative overflow-hidden">
        {/* Glow backdrop line */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-red-500 via-amber-500 to-green-500"></div>

        <div className="flex flex-col gap-4 mt-1">
          {/* Bet Range Slider (only show if player has chips to raise) */}
          {maxChips > callCost && (
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400 select-none">
                <span>Min: ${minRaiseTarget}</span>
                <span className="text-amber-500 font-extrabold">Raise Size: ${betAmount}</span>
                <span>Max: ${maxChips}</span>
              </div>
              <input
                type="range"
                min={minRaiseTarget}
                max={maxChips}
                step={10}
                value={betAmount}
                onChange={(e) => setBetAmount(Number(e.target.value))}
                className="w-full h-1 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-500 focus:outline-none"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-3 gap-3">
            {/* FOLD */}
            <button
              type="button"
              onClick={() => onAction('fold', 0)}
              className="py-3 bg-red-650/90 hover:bg-red-650 border border-red-750 hover:border-red-500 text-white font-mono font-bold text-[10px] tracking-widest uppercase rounded-xl shadow-[0_0_15px_rgba(239,68,68,0.12)] hover:shadow-[0_0_20px_rgba(239,68,68,0.35)] transition-all duration-300 active:scale-95 cursor-pointer"
            >
              Fold
            </button>

            {/* CALL / CHECK */}
            <button
              type="button"
              onClick={() => onAction('call', currentBet)}
              className="py-3 bg-neutral-800/90 hover:bg-neutral-750 border border-neutral-700 hover:border-blue-500/50 text-white font-mono font-bold text-[10px] tracking-widest uppercase rounded-xl shadow-[0_0_15px_rgba(59,130,246,0.04)] hover:shadow-[0_0_20px_rgba(59,130,246,0.25)] transition-all duration-300 active:scale-95 cursor-pointer"
            >
              {callCost === 0 ? 'Check' : `Call $${callCost}`}
            </button>

            {/* RAISE */}
            <button
              type="button"
              disabled={maxChips <= callCost}
              onClick={() => onAction('raise', betAmount)}
              className="py-3 bg-green-650/90 hover:bg-green-600 border border-green-750 hover:border-green-500 text-white font-mono font-bold text-[10px] tracking-widest uppercase rounded-xl shadow-[0_0_15px_rgba(34,197,94,0.12)] hover:shadow-[0_0_20px_rgba(34,197,94,0.35)] transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Raise ${betAmount}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
