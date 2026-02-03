import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Garden from '../components/Garden';

function GardenPage({ history, user }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center p-6 bg-obsidian text-gray-100 font-sans">
      {/* Header with Back Button */}
      <div className="w-full max-w-5xl mb-4 flex justify-between items-center">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-orange-400 via-red-500 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_0_8px_rgba(251,146,60,0.4)]">
          Your Mind Garden
        </h1>
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-sm bg-orange-500/10 border border-orange-500/50 text-orange-400 hover:bg-orange-500 hover:text-white transition-all duration-300 rounded-full px-6 py-2 font-semibold"
        >
          <ArrowLeft size={16} className="text-orange-400" />
          <span>Back to Journal</span>
        </button>
      </div>

      {/* 3D Forest in Fullscreen */}
      <div className="w-full max-w-5xl flex-grow">
        {history.length > 0 ? (
          <div className="relative group h-[600px]">
            <Garden entries={history} />
            <div className="absolute bottom-4 right-4 text-xs text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity">
              Drag to rotate • Scroll to zoom
            </div>
          </div>
        ) : (
          <div className="h-[600px] flex items-center justify-center border border-dashed border-white/10 rounded-2xl bg-white/5">
            <p className="text-gray-600 italic text-center">
              Your garden is empty. <br /> Plant your first thought to see it bloom.
            </p>
          </div>
        )}
      </div>

      {/* Persona Card (shows latest entry details if available) */}
      {history.length > 0 && (
        <div className="w-full max-w-5xl mt-8 mb-8">
          <div className="bg-[#141414] rounded-2xl p-6 border border-white/5 shadow-xl">
            <h3 className="text-xl font-semibold text-purple-300 mb-4">Latest Entry Analysis</h3>
            {history[0] && (
              <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
                <div className="flex flex-col">
                  <span className="text-xs uppercase text-gray-500 mb-1">Mood Score</span>
                  <span className="text-2xl font-bold text-emerald-400">{history[0].moodScore || '-'}/10</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs uppercase text-gray-500 mb-1">Growth Scale</span>
                  <span className="text-2xl font-bold text-blue-400">{history[0].growthScale || '-'}/5</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs uppercase text-gray-500 mb-1">Persona</span>
                  <span className="text-lg font-semibold text-purple-300">{history[0].persona || 'Unknown'}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs uppercase text-gray-500 mb-1">Color</span>
                  <div
                    className="w-12 h-12 rounded-lg border border-white/10"
                    style={{ backgroundColor: history[0].color || '#808080' }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer Decor */}
      <div className="mt-6 text-gray-700 text-xs">
        <span>Built under buildevs</span>
      </div>
    </div>
  );
}

export default GardenPage;
