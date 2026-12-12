import React, { useState } from 'react';
import { Lock, LogIn, Mail, ShieldCheck, User, UserPlus, X } from 'lucide-react';
import { loginAccount, registerAccount, type AuthSession } from '../lib/auth.ts';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const session =
        mode === 'login'
          ? await loginAccount(login, password)
          : await registerAccount(name, login, password);
      onAuthenticated(session);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#151a1e] border border-white/[0.08] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#00b7ba]/15 text-[#00b7ba] flex items-center justify-center">
              {mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            </span>
            <h2 className="text-base font-bold text-[#e9edf0]">
              {mode === 'login' ? 'Sign In to IMWBD' : 'Create App Account'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close sign in"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8b959d] hover:text-[#e9edf0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0e1215] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#00b7ba] text-[#04171a]'
                  : 'text-[#8b959d] hover:text-[#e9edf0]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#00b7ba] text-[#04171a]'
                  : 'text-[#8b959d] hover:text-[#e9edf0]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#8b959d]">Full Name</span>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-[#8b959d] absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
                  />
                </div>
              </label>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#8b959d]">
                {mode === 'login' ? 'Email or WordPress Username' : 'Email Address'}
              </span>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-[#8b959d] absolute left-3.5 pointer-events-none" />
                <input
                  type={mode === 'register' ? 'email' : 'text'}
                  required
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  placeholder={mode === 'login' ? 'you@example.com or username' : 'you@example.com'}
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
                />
              </div>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#8b959d]">Password</span>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-[#8b959d] absolute left-3.5 pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[#1b2127] border border-white/[0.08] text-sm text-[#e9edf0] placeholder:text-[#8b959d] focus:outline-none focus:border-[#00b7ba]"
                />
              </div>
            </label>

            {error && (
              <p className="text-xs text-[#f5b50a] bg-[#f5b50a]/10 border border-[#f5b50a]/30 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl bg-[#00b7ba] text-[#04171a] text-sm font-semibold hover:bg-[#19c8cb] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading
                ? 'Verifying…'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create User Account'}
            </button>
          </form>

          <div className="p-3 rounded-xl bg-[#0e1215] border border-white/[0.06] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#00b7ba] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#8b959d] leading-relaxed">
              WordPress accounts are verified directly against IMWBD. Signing in with the
              WordPress administrator email assigns the Admin role badge in view-only app mode;
              all other accounts sign in as standard Users.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
