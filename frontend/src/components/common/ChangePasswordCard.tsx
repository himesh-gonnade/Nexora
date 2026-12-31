import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, XCircle } from 'lucide-react';
import { authApi } from '../../api/authApi';

interface ChangePasswordCardProps {
  onSuccess?: (message: string) => void;
  onCancel?: () => void;
  compact?: boolean;
}

export const ChangePasswordCard: React.FC<ChangePasswordCardProps> = ({
  onSuccess,
  onCancel,
  compact = false,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const checks = useMemo(() => {
    return {
      length: newPassword.length >= 8,
      upper: /[A-Z]/.test(newPassword),
      lower: /[a-z]/.test(newPassword),
      digit: /[0-9]/.test(newPassword),
      special: /[^A-Za-z0-9]/.test(newPassword),
    };
  }, [newPassword]);

  const strengthScore = useMemo(() => {
    return Object.values(checks).filter(Boolean).length;
  }, [checks]);

  const strengthMeta = useMemo(() => {
    if (!newPassword) return { label: 'Enter a new password', color: 'bg-slate-200', text: 'text-slate-500', width: 'w-0' };
    if (strengthScore <= 2) return { label: 'Weak', color: 'bg-rose-500', text: 'text-rose-600', width: 'w-1/4' };
    if (strengthScore === 3) return { label: 'Fair', color: 'bg-amber-500', text: 'text-amber-600', width: 'w-2/4' };
    if (strengthScore === 4) return { label: 'Good', color: 'bg-sky-500', text: 'text-sky-600', width: 'w-3/4' };
    return { label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-600', width: 'w-full' };
  }, [newPassword, strengthScore]);

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!currentPassword) {
      setErrorMsg('Please enter your current password.');
      return;
    }
    if (strengthScore < 5) {
      setErrorMsg('New password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg('New password must be different from your current password.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const msg = await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessMsg(msg);
      onSuccess?.(msg);
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setErrorMsg(apiMsg || 'Failed to change password. Please verify your current password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'bg-white rounded-2xl border border-slate-200 p-6 space-y-4'}>
      {!compact && (
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Security &amp; Password</h3>
            <p className="text-xs text-slate-500">Update your account password. Other active sessions will be invalidated.</p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-center gap-2">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-xs">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Current Password *</label>
          <div className="relative">
            <input
              type={showCurrent ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full rounded-xl border border-slate-300 pl-3 pr-10 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
              aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
            >
              {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
          <div className="relative">
            <input
              type={showNew ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              className="w-full rounded-xl border border-slate-300 pl-3 pr-10 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
            >
              {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500">Password Strength</span>
              <span className={`font-semibold ${strengthMeta.text}`}>{strengthMeta.label}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className={`h-full transition-all duration-200 ${strengthMeta.color} ${strengthMeta.width}`} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 pt-1 text-[11px]">
              {[
                { ok: checks.length, label: '8+ characters' },
                { ok: checks.upper, label: 'Uppercase (A-Z)' },
                { ok: checks.lower, label: 'Lowercase (a-z)' },
                { ok: checks.digit, label: 'Number (0-9)' },
                { ok: checks.special, label: 'Special (!@#$...)' },
              ].map((rule) => (
                <span key={rule.label} className={rule.ok ? 'text-emerald-600 font-medium' : 'text-slate-400'}>
                  {rule.ok ? '✓' : '○'} {rule.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Confirm New Password *</label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-slate-300 pl-3 pr-10 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {confirmNewPassword && confirmNewPassword !== newPassword && (
            <p className="mt-1 text-[11px] text-rose-600">Passwords do not match.</p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              resetForm();
              onCancel?.();
            }}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-sm disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {submitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
