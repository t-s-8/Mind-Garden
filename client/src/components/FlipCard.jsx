//comment for performing a check
import React, { useState, useRef, useEffect } from 'react';
import { Send, Sprout } from 'lucide-react';
import confetti from 'canvas-confetti';
import './FlipCard.css';

function FlipCard({ text, setText, onSync, loading }) {
  const [isFlipped, setIsFlipped] = useState(false);
  const textareaRef = useRef(null);

  // Handle flip on first hover - permanent flip
  const handleMouseEnter = () => {
    if (!isFlipped) {
      setIsFlipped(true);
    }
  };

  // Auto-focus textarea when flipped
  useEffect(() => {
    if (isFlipped && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isFlipped]);

  // Trigger orange spark particle effect
  const triggerSparks = () => {
    const sparkColors = ['#fb923c', '#f87171', '#fbbf24'];
    
    confetti({
      particleCount: 50,
      spread: 120,
      origin: { x: 0.5, y: 0.5 }, // Center of screen
      colors: sparkColors,
      scalar: 0.6,
      gravity: 0.8,
      velocity: { x: { min: -8, max: 8 }, y: { min: -12, max: -5 } },
      ticks: 200,
      decay: 0.95,
    });
  };

  // Enhanced onSync handler with spark effect
  const handleSyncWithSparks = async () => {
    triggerSparks();
    await onSync();
  };

  return (
    <div className="flip-card-container">
      <div
        className={`flip-card ${isFlipped ? 'flipped' : ''}`}
        onMouseEnter={handleMouseEnter}
      >
        {/* Back of Card - "Plant a Thought" */}
        <div className="flip-card-back">
          <div className="flex flex-col items-center justify-center h-full gap-6">
            <Sprout size={72} className="text-orange-400 animate-bounce" />
            <h3 className="text-4xl font-bold bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">
              Ready to plant your day?
            </h3>
          </div>
        </div>

        {/* Front of Card - Textarea + Sync Button */}
        <div className="flip-card-front">
          <div className="flex flex-col w-full h-full justify-between">
            <textarea
              ref={textareaRef}
              className="w-full h-full bg-transparent text-2xl font-light resize-none focus:outline-none placeholder-gray-700 leading-relaxed p-8"
              placeholder={"What's the first thing you did this morning?"}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />

            <div className="absolute bottom-8 right-8 flex justify-end">
              <button
                onClick={handleSyncWithSparks}
                disabled={loading}
                className={`group flex items-center gap-3 px-6 py-2 rounded-full font-semibold transition-all duration-300 border border-orange-500/50 ${
                  loading
                    ? 'bg-gray-800 cursor-not-allowed text-gray-500'
                    : 'bg-orange-500/10 text-orange-400 hover:bg-orange-500 hover:text-white active:scale-95'
                }`}
              >
                <span>{loading ? 'Planting...' : 'Plant'}</span>
                <Send
                  size={18}
                  className={loading ? 'animate-pulse' : 'group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform'}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default FlipCard;
