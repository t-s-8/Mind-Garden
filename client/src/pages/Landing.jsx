import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LogIn, LogOut, Flower } from 'lucide-react';
import LoginModal from '../components/LoginModal';
import FlipCard from '../components/FlipCard';

// Wrapper to switch dynamically between the live Render backend and local dev environment
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050';

function Landing({ token, user, onLoginSuccess, onLogout, onHistoryUpdate }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const navigate = useNavigate();

  const handleSync = async () => {
    if (!token) {
      setShowLoginModal(true);
      return;
    }
    if (!text.trim()) return;
    
    setLoading(true);
    try {
      // FIX 1: Routed the journal submission to the dynamic production URL
      await axios.post(
        `${API_URL}/api/journal`,
        { text },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setText('');
      
      // FIX 2: Routed the updated history call to the dynamic production URL
      const res = await axios.get(`${API_URL}/api/history`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      onHistoryUpdate(res.data);
      
      // Navigate to garden after successful plant
      navigate('/garden');
    } catch (error) {
      console.error("Sync error:", error);
      alert("Sync failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-6 bg-obsidian text-gray-100 font-sans">
      {/* Header Section */}
      <div className="text-center mt-10 mb-8 animate-in fade-in duration-700">
        <h1 className="text-6xl font-bold bg-gradient-to-r from-orange-400 via-red-500 to-amber-500 bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(248,113,113,0.4)]">
          Mind Garden
        </h1>
        <p className="text-gray-500 mt-3 text-lg tracking-wide">
          Your thoughts, manifested in 3D space.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          {user ? (
            <>
              <p className="text-sm text-gray-400">
                Welcome, <span className="text-[#fff7ed] font-semibold drop-shadow-[0_0_5px_rgba(251,146,60,0.3)]">{user.name || user.email}</span>
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => navigate('/garden')}
                  className="flex items-center gap-2 text-sm bg-gradient-to-r from-orange-500 to-red-600 text-white font-semibold hover:shadow-[0_0_20px_rgba(239,68,68,0.5)] hover:scale-[1.02] transition-all duration-300 rounded-full px-6 py-2"
                >
                  <Flower size={16} className="text-white" />
                  <span>View Garden</span>
                </button>
                <button
                  onClick={onLogout}
                  className="flex items-center gap-2 text-sm bg-gradient-to-r from-orange-500 to-red-600 text-white font-semibold hover:shadow-[0_0_20px_rgba(239,68,68,0.5)] hover:scale-[1.02] transition-all duration-300 rounded-full px-6 py-2"
                >
                  <LogOut size={16} className="text-white" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={() => setShowLoginModal(true)}
              className="flex items-center gap-2 px-6 py-3 bg-white/5 hover:bg-orange-500/10 border border-orange-500/50 rounded-full font-semibold transition-all duration-300 hover:scale-105 text-orange-300 hover:text-orange-200"
            >
              <LogIn size={18} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Login Modal */}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onLoginSuccess={onLoginSuccess}
      />

      {/* Input & Sync Section - Now with 3D Flip Card */}
      <div className="w-full flex justify-center flex-1">
        <FlipCard
          text={text}
          setText={setText}
          onSync={handleSync}
          loading={loading}
        />
      </div>

      {/* Footer Decor */}
      <div className="mt-20 pb-10 text-gray-700 text-xs flex gap-4">
        <span>Built under buildevs</span>
      </div>
    </div>
  );
}

export default Landing;