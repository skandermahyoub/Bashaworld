/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Self-Service Admin Account Password Change Modal
 * Verifies current password via Supabase Auth before updating to the new password.
 */

import React, { useState } from 'react';
import { KeyRound, X, Eye, EyeOff, ShieldCheck, AlertTriangle, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { AuthService } from '../../services/authService';
import { StorageService } from '../../services/storage';
import { ROLE_DEFINITIONS } from '../../types/auth';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onClose }) => {
  const { authUser, userProfile, realRole, changeOwnPassword, resetPassword, isSupabaseReady } = useAuth();
  const { showToast } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFeedback(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!currentPassword) {
      setFeedback({ type: 'error', text: 'يرجى إدخال كلمة المرور الحالية.' });
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({ type: 'error', text: 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'كلمتا المرور الجديدتان غير متطابقتين.' });
      return;
    }
    if (newPassword === currentPassword) {
      setFeedback({ type: 'error', text: 'يجب أن تكون كلمة المرور الجديدة مختلفة عن الحالية.' });
      return;
    }

    try {
      setIsSubmitting(true);
      await changeOwnPassword(currentPassword, newPassword);

      const actorName = userProfile?.displayName || authUser?.email || 'حساب إداري';
      const actorRole = realRole || 'owner';
      StorageService.logAudit(
        actorName,
        actorRole,
        'تغيير كلمة المرور الشخصية',
        authUser?.email || 'الحساب الشخصي'
      );
      await AuthService.logAuditToCloud({
        userName: actorName,
        userRole: actorRole,
        action: 'تغيير كلمة المرور الشخصية',
        entity: authUser?.email || 'الحساب الشخصي',
      }).catch(() => {});

      showToast({
        type: 'success',
        title: 'تم تغيير كلمة المرور بنجاح',
        message: 'يمكنك استخدام كلمة المرور الجديدة في تسجيل الدخول القادم.',
      });
      handleClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور. حاول مجدداً.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendResetLink = async () => {
    if (!authUser?.email) {
      setFeedback({ type: 'error', text: 'لا يوجد بريد إلكتروني مسجل في الجلسة الحالية.' });
      return;
    }
    try {
      setIsSendingReset(true);
      setFeedback(null);
      await resetPassword(authUser.email);
      const msg = `تم إرسال رابط إعادة تعيين كلمة المرور إلى ${authUser.email}`;
      setFeedback({ type: 'success', text: msg });
      showToast({ type: 'success', title: 'تم إرسال رابط التعيين إلى بريدك الإلكتروني' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال رابط إعادة التعيين';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setIsSendingReset(false);
    }
  };

  const passwordHasLetterAndNumber = /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">تغيير كلمة مرور الحساب</h3>
              <p className="text-[11px] text-zinc-400 font-mono truncate max-w-[230px]">
                {authUser?.email || 'غير متصل'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {realRole && (
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between">
              <span className="text-zinc-400">الصلاحية الحالية:</span>
              <span className="font-bold text-pink-400">{ROLE_DEFINITIONS[realRole]?.labelAr || realRole}</span>
            </div>
          )}

          {feedback && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2 leading-relaxed ${
                feedback.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-zinc-300 font-bold mb-1">كلمة المرور الحالية *</label>
              <div className="relative">
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور الحالية للتحقق"
                  dir="ltr"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 pr-10 text-left font-mono text-white focus:outline-none focus:border-pink-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="absolute inset-y-0 right-3 flex items-center text-zinc-400 hover:text-pink-400"
                  aria-label={showPasswords ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}
                >
                  {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-zinc-300 font-bold mb-1">كلمة المرور الجديدة *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8 أحرف على الأقل (أحرف وأرقام ورموز)"
                dir="ltr"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-left font-mono text-white focus:outline-none focus:border-pink-500"
              />
              {newPassword.length > 0 && (
                <p
                  className={`text-[10px] mt-1 ${
                    newPassword.length >= 8 && passwordHasLetterAndNumber
                      ? 'text-emerald-400'
                      : 'text-amber-400'
                  }`}
                >
                  {newPassword.length < 8
                    ? 'يجب أن تكون 8 أحرف على الأقل.'
                    : passwordHasLetterAndNumber
                    ? 'قوة كلمة المرور جيدة.'
                    : 'يُفضل أن تحتوي على أحرف إنجليزية وأرقام ورمز.'}
                </p>
              )}
            </div>

            <div>
              <label className="block text-zinc-300 font-bold mb-1">تأكيد كلمة المرور الجديدة *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة المرور الجديدة"
                dir="ltr"
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-left font-mono text-white focus:outline-none focus:border-pink-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || !isSupabaseReady}
              className="flex-1 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold transition disabled:opacity-50"
            >
              {isSubmitting ? 'جارٍ التحقق والتحديث...' : 'حفظ كلمة المرور الجديدة'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold transition"
            >
              إلغاء
            </button>
          </div>

          <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-500">نسيت كلمتك الحالية أو تسجل عبر Google؟</span>
            <button
              type="button"
              disabled={isSendingReset || !isSupabaseReady || !authUser?.email}
              onClick={handleSendResetLink}
              className="text-[11px] font-bold text-pink-400 hover:text-pink-300 flex items-center gap-1 disabled:opacity-40"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isSendingReset ? 'جارٍ الإرسال...' : 'أرسل رابط التعيين لبريدي'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
