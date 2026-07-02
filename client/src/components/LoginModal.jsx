import React, { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import axios from 'axios';
import { X, Mail, Lock, User, Loader2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050';

const LoginModal = ({ isOpen, onClose, onLoginSuccess }) => {
  const [mode, setMode] = useState('signin'); // 'signin' or 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setError('');
  };

  const toggleMode = () => {
    setMode(mode === 'signin' ? 'register' : 'signin');
    resetForm();
  };

  // Handle Google Login Success
  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError('');
    try {
      const credential = credentialResponse.credential;
      if (!credential) {
        setError('No credential returned from Google');
        return;
      }

      const res = await axios.post(`${API_URL}/api/auth/google`, {
        credential,
      });

      const { token, user } = res.data;

      // Persist auth data
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      // Notify parent component
      onLoginSuccess(token, user);
      onClose();
    } catch (err) {
      console.error('Google login failed:', err);
      setError('Google login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Google login was not successful. Please try again.');
  };

  // Unified Email auth: try login first; if user doesn't exist, fallback to register.
  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Basic client-side password hint (server enforces strong rules)
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      setLoading(false);
      return;
    }

    // Ensure we have a name for register; fall back to email local-part
    const safeName = name || email.split('@')[0];

    // 1) Try login first
    try {
      const loginRes = await axios.post(`${API_URL}/api/auth/login`, {
        email,
        password,
      });

      const { token, user } = loginRes.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLoginSuccess(token, user);
      onClose();
      resetForm();
      setLoading(false);
      return;
    } catch (loginErr) {
      const loginMsg = loginErr.response?.data?.error || '';

      // If login failed, attempt register only if login failure indicates user doesn't exist or is generic auth failure.
      // We'll attempt registration and if registration fails because email already exists, show the original login error.
      try {
        const reg = await axios.post(`${API_URL}/api/auth/register`, {
          name: safeName,
          email,
          password,
        });

        const { token, user } = reg.data;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        onLoginSuccess(token, user);
        onClose();
        resetForm();
        setLoading(false);
        return;
      } catch (regErr) {
        const regMsg = regErr.response?.data?.error || '';
        // If registration failed because email already exists, surface the original login error (likely bad password)
        if (regErr.response?.status === 400 && /email already registered/i.test(regMsg)) {
          setError(loginMsg || 'Invalid email or password');
        } else {
          // Otherwise surface registration error
          setError(regMsg || loginMsg || 'Authentication failed. Please try again.');
        }
        setLoading(false);
        return;
      }
    }
    
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-[#1a1a1a] rounded-2xl p-8 w-full max-w-md border border-white/10 shadow-2xl animate-in fade-in zoom-in duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors"
        >
          <X size={20} />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-white">
            {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p className="text-gray-500 mt-2 text-sm">
            {mode === 'signin' 
              ? 'Sign in to access your mind garden' 
              : 'Start growing your mind garden today'}
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm text-center">
            {error}
          </div>
        )}

        {/* Google Login Button */}
        <div className="flex justify-center mb-6">
          <GoogleLogin 
            onSuccess={handleGoogleSuccess} 
            onError={handleGoogleError}
            theme="filled_black"
            size="large"
            text={mode === 'signin' ? 'signin_with' : 'signup_with'}
          />
        </div>

        {/* Divider */}
        <div className="flex items-center gap-4 mb-6">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-gray-600 text-sm">or</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {/* Email/Password Form */}
        <form onSubmit={handleEmailAuth}>
          {/* Name Field (Register only) */}
          {mode === 'register' && (
            <div className="mb-4">
              <label className="block text-gray-400 text-sm mb-2">Name</label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-colors"
                />
              </div>
            </div>
          )}

          {/* Email Field */}
          <div className="mb-4">
            <label className="block text-gray-400 text-sm mb-2">Email</label>
            <div className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-white/5 border border-white/10 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-colors"
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="mb-6">
            <label className="block text-gray-400 text-sm mb-2">Password</label>
            <div className="relative">
              <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                required
                minLength={8}
                className="w-full bg-white/5 border border-white/10 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-colors"
              />
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 rounded-full font-semibold transition-all duration-300 flex items-center justify-center gap-2 ${
              loading
                ? 'bg-gray-700 cursor-not-allowed text-gray-400'
                : 'bg-gradient-to-r from-orange-500 to-red-600 text-white hover:shadow-[0_0_20px_rgba(239,68,68,0.5)] hover:scale-[1.02]'
            }`}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Please wait...</span>
              </>
            ) : (
              <span>{mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
            )}
          </button>
        </form>

        {/* Toggle Mode */}
        <p className="text-center mt-6 text-gray-500 text-sm">
          {mode === 'signin' ? "Don't have an account? " : "Already have an account? "}
          <span
            onClick={toggleMode}
            className="text-orange-500 font-medium hover:text-orange-400 cursor-pointer transition-colors"
          >
            {mode === 'signin' ? 'Sign Up' : 'Sign In'}
          </span>
        </p>
      </div>
    </div>
  );
};

export default LoginModal;