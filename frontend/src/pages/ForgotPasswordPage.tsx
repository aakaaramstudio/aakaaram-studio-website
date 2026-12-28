import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { forgotPassword } from '../api/client';
import { SEOHead } from '../components/common/SEOHead';
import { useStore } from '../context/StoreContext';

export const ForgotPasswordPage: React.FC = () => {
  const { notify } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ message: string; devToken?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await forgotPassword(email.trim());
      setResult({ message: res.message, devToken: res.dev_reset_token });
      notify('Reset request processed.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to process request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <SEOHead title="Forgot Password | Aakaaram Studio" canonicalPath="/forgot-password" />
      <div className="studio-card p-8 space-y-6">
        <Link to="/account" className="inline-flex items-center gap-1.5 text-xs font-semibold text-burnt hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>

        <div>
          <h1 className="font-serif text-4xl font-semibold text-charcoal">Reset Password</h1>
          <p className="text-xs text-warmgray mt-2 leading-relaxed">
            Enter the email address registered with your Aakaaram Studio account and we will send password reset instructions.
          </p>
        </div>

        {result ? (
          <div className="rounded-2xl bg-emerald-900/5 border border-emerald-900/15 p-5 space-y-3 text-sm">
            <div className="flex items-center gap-2 text-emerald-900 font-semibold">
              <CheckCircle2 className="w-5 h-5" /> Request Sent
            </div>
            <p className="text-xs text-warmgray leading-relaxed">{result.message}</p>
            {result.devToken && (
              <div className="pt-2 border-t border-emerald-900/10 text-xs space-y-2">
                <div className="text-warmgray">Local dev reset link (mail disabled):</div>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(result.devToken)}`}
                  className="inline-block px-4 py-2 rounded-xl bg-charcoal text-ivory font-semibold hover:bg-burnt transition"
                >
                  Continue to Reset Password →
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="studio-label">Registered Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-warmgray absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="studio-input pl-10"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-burnt hover:bg-burntHover disabled:opacity-50 text-ivory text-sm font-semibold transition"
            >
              {submitting ? 'Sending...' : 'Send Reset Instructions'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
