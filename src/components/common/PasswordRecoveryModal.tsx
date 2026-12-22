/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - In-App Supabase Password Recovery Modal
 */

import React, { useState } from 'react';
import { KeyRound, Loader2, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

export const PasswordRecoveryModal: React.FC = () => {
  const { isPasswordRecovery, updatePassword, clearPasswordRecovery } = useAuth();
  const { showToast } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isPasswordRecovery) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.length < 6) {
      setErrorMsg('يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين.');
      return;
    }
    try {
      setSubmitting(true);
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      showToast({
        type: 'success',
        title: 'تم تحديث كلمة المرور بنجاح',
        message: 'يمكنك الآن استخدام كلمة المرور الجديدة لتسجيل الدخول.',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 border border-pink-500/40 p-6 shadow-2xl text-right space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-600 dark:text-pink-400 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-zinc-900 dark:text-white">تعيين كلمة المرور الجديدة</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                تم التحقق من رابط الاستعادة — أدخل كلمة مرور جديدة لحسابك
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearPasswordRecovery}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">كلمة المرور الجديدة:</label>
            <input
              type="password"
              required
              minLength={6}
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label className="block text-zinc-600 dark:text-zinc-400 font-bold mb-1">تأكيد كلمة المرور الجديدة:</label>
            <input
              type="password"
              required
              minLength={6}
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={clearPasswordRecovery}
              className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold"
            >
              لاحقاً
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-pink-600/20"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>حفظ كلمة المرور الجديدة</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
