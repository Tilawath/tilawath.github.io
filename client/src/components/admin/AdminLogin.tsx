import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Lock, User } from 'lucide-react';
import { adminLogin } from '../../utils/adminApi';

interface AdminLoginProps {
  onSuccess: (token: string) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { token } = await adminLogin(username.trim(), password);
      onSuccess(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#141414] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl glass-player-card p-7 sm:p-9">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141414]/60 hover:text-[#141414] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Quran Player</span>
        </Link>

        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-2xl bg-[#FCF7F3] border border-[#141414]/10 flex items-center justify-center shadow-sm p-1.5">
            <img
              src={`${import.meta.env.BASE_URL}logo-mark.png`}
              alt="Al-Mushaf Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#141414]/50 font-semibold">
              Protected Area
            </p>
            <h1 className="text-xl font-bold tracking-tight">Admin Dashboard</h1>
          </div>
        </div>

        <p className="text-sm text-[#141414]/65 mt-3 mb-6">
          Sign in with your administrator credentials to manage reciter folders, Surah MP3 tracks, and the Quran cover image.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#141414]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                autoFocus
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white/80 border border-[#141414]/12 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#141414]/60 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#141414]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-10 pr-11 py-3 rounded-2xl bg-white/80 border border-[#141414]/12 text-sm text-[#141414] placeholder:text-[#141414]/35 focus:outline-none focus:border-[var(--accent-color)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#141414]/45 hover:text-[#141414]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="text-xs font-medium text-red-700 bg-red-50/90 border border-red-200 px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl text-sm font-semibold text-white shadow-md hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
            style={{ backgroundColor: 'var(--accent-color)' }}
          >
            {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
