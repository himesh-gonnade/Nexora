import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, CheckCircle2, AlertCircle, Lock, Mail, BadgeCheck } from 'lucide-react';
import { authApi } from '../api/authApi';

export const ActivateAccountPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<{
    officialEmail: string;
    fullName: string;
    employeeId: string;
    companyName: string;
    designation?: string;
    expiresAt: string;
  } | null>(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activated, setActivated] = useState<{
    officialEmail: string;
    fullName: string;
    employeeId: string;
    companyName: string;
  } | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Missing activation token. Please use the full activation link from your welcome email.');
      setLoading(false);
      return;
    }
    setLoading(true);
    authApi
      .validateActivationToken(token)
      .then((res) => {
        setInfo(res);
        setError(null);
      })
      .catch((err: unknown) => {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setError(msg || 'Invalid or expired activation link.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await authApi.activateAccount(token, password);
      setActivated(res);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || 'Failed to activate account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-brand-600 flex items-center justify-center text-white shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Employee Account Activation</h1>
            <p className="text-xs text-slate-500">Set your official company password to access onboarding</p>
          </div>
        </div>

        {loading && (
          <div className="py-8 text-center text-sm text-slate-500 animate-pulse">
            Verifying your activation link...
          </div>
        )}

        {!loading && error && !activated && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Unable to activate account</div>
              <div className="mt-0.5">{error}</div>
            </div>
          </div>
        )}

        {!loading && activated && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-xs">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm">Welcome to {activated.companyName}, {activated.fullName}!</div>
                <p className="mt-1">
                  Your official employee account (<span className="font-mono font-semibold">{activated.employeeId}</span>) is now active.
                </p>
                <p className="mt-1">
                  Sign in with your official email <strong className="font-mono">{activated.officialEmail}</strong> to continue your onboarding.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition"
            >
              Sign In to Employee Portal
            </button>
          </div>
        )}

        {!loading && info && !activated && (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Organization</span>
                <span className="font-semibold text-slate-900">{info.companyName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Employee Name</span>
                <span className="font-semibold text-slate-900">{info.fullName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Employee ID</span>
                <span className="font-mono font-semibold text-brand-700 inline-flex items-center gap-1">
                  <BadgeCheck className="h-3.5 w-3.5" /> {info.employeeId}
                </span>
              </div>
              {info.designation && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Designation</span>
                  <span className="font-medium text-slate-800">{info.designation}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                <span className="text-slate-500 inline-flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Official Login Email
                </span>
                <span className="font-mono font-semibold text-slate-900">{info.officialEmail}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Create Password *
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm Password *
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              {submitting ? 'Activating Account...' : 'Activate Account & Set Password'}
            </button>
          </form>
        )}

        <div className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
          Already activated?{' '}
          <Link to="/login" className="text-brand-600 font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
};
