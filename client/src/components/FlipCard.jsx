//comment for performing a check
import React, { useState, useRef, useEffect } from 'react';
import { Send, Sprout, Mic, MicOff } from 'lucide-react';
import confetti from 'canvas-confetti';
import './FlipCard.css';

const SpeechRecognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

function FlipCard({ text, setText, onSync, loading }) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');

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

  // Clean up speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Trigger a lush green ecosystem particle effect.
  const triggerSparks = () => {
    const sparkColors = ['#10b981', '#34d399', '#059669'];
    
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
    if (!text.trim() || loading) return;
    triggerSparks();
    await onSync();
  };

  const toggleListening = () => {
    if (!SpeechRecognition) {
      alert("Speech recognition is not supported in your browser. Please try Chrome, Safari, or Edge.");
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    } else {
      // Explicitly trigger user permission prompt
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then((stream) => {
          // Release the microphone stream immediately as SpeechRecognition will request its own
          stream.getTracks().forEach((track) => track.stop());

          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';

          baseTextRef.current = text;

          recognition.onstart = () => {
            setIsListening(true);
          };

          recognition.onresult = (event) => {
            let fullSessionTranscript = '';
            for (let i = 0; i < event.results.length; ++i) {
              fullSessionTranscript += event.results[i][0].transcript;
            }
            setText(() => {
              const base = baseTextRef.current.trim();
              const currentSpeech = fullSessionTranscript.trim();
              if (base) {
                return `${base} ${currentSpeech}`;
              } else {
                return currentSpeech;
              }
            });
          };

          recognition.onerror = (e) => {
            console.error("Speech recognition error:", e);
            if (e.error !== 'aborted') {
              alert(`Speech recognition error: ${e.error}`);
            }
            setIsListening(false);
          };

          recognition.onend = () => {
            setIsListening(false);
          };

          recognitionRef.current = recognition;
          recognition.start();
        })
        .catch((err) => {
          console.error("Microphone access denied:", err);
          alert("Could not access microphone. Please check your browser site settings and allow microphone access.");
        });
     }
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
            <Sprout size={72} className="text-emerald-400 animate-bounce" />
            <h3 className="text-4xl font-bold bg-gradient-to-r from-emerald-400 to-green-700 bg-clip-text text-transparent">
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

            <div className="absolute bottom-8 right-8 flex justify-end items-center gap-3">
              <button
                type="button"
                onClick={toggleListening}
                className={`flex items-center justify-center p-3 rounded-full border transition-all duration-300 ${
                  isListening
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 animate-pulse shadow-[0_0_15px_rgba(16,185,129,0.6)] scale-105'
                    : !SpeechRecognition
                    ? 'bg-gray-800/50 border-gray-700 text-gray-500 cursor-not-allowed'
                    : 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400 hover:bg-emerald-500 hover:text-white hover:shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                }`}
                title={!SpeechRecognition ? "Voice-to-Text not supported in this browser" : isListening ? "Stop listening" : "Start voice-to-text"}
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              <button
                onClick={handleSyncWithSparks}
                disabled={loading || !text.trim()}
                className={`group flex items-center gap-3 px-6 py-2 rounded-full font-semibold transition-all duration-300 border border-emerald-500/50 ${
                  loading || !text.trim()
                    ? 'bg-gray-800 cursor-not-allowed text-gray-500'
                    : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-white active:scale-95 hover:shadow-[0_0_20px_rgba(16,185,129,0.5)]'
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
