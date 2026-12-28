import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react';
import { resetPassword } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';

export const ResetPasswordPage: React.FC = () => {
  const { notify } = useStore();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      notify('Passwords do not match.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetPassword(token.trim(), password);
      setDone(true);
      notify(res.message || 'Password reset successfully.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reset password.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <SEOHead title="Set New Password | Aakaaram Studio" canonicalPath="/reset-password" />
      <div className="studio-card p-8 space-y-6">
        <Link to="/account" className="inline-flex items-center gap-1.5 text-xs font-semibold text-burnt hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>

        <div>
          <h1 className="font-serif text-4xl font-semibold text-charcoal">Set New Password</h1>
          <p className="text-xs text-warmgray mt-2">
            Choose a strong password (minimum 8 characters) for your Aakaaram Studio account.
          </p>
        </div>

        {done ? (
          <div className="rounded-2xl bg-emerald-900/5 border border-emerald-900/15 p-5 space-y-4 text-center">
            <CheckCircle2 className="w-8 h-8 text-emerald-800 mx-auto" />
            <div className="text-sm font-medium text-charcoal">Your password has been updated.</div>
            <Link
              to="/account"
              className="inline-block px-6 py-3 rounded-xl bg-charcoal text-ivory text-xs font-semibold uppercase tracking-wider hover:bg-burnt transition"
            >
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!searchParams.get('token') && (
              <div>
                <label className="studio-label">Reset Token *</label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your 64-character reset token"
                  className="studio-input font-mono text-xs"
                />
              </div>
            )}
            <div>
              <label className="studio-label">New Password *</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-warmgray absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="studio-input pl-10"
                />
              </div>
            </div>
            <div>
              <label className="studio-label">Confirm New Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="studio-input"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory text-sm font-semibold transition"
            >
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
