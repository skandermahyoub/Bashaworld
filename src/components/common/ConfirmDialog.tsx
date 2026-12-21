/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - In-App Arabic Confirmation Dialog (replaces window.confirm)
 */

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'default';
  onConfirm?: () => void;
}

interface ConfirmDialogProps {
  state: ConfirmDialogState;
  onCancel: () => void;
  onAccept: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  state,
  onCancel,
  onAccept,
}) => {
  if (!state.open) return null;

  const isDanger = state.variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/90 p-5 sm:p-6 shadow-2xl text-right space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                  : 'bg-pink-500/15 text-pink-500 border border-pink-500/30'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-black text-zinc-900 dark:text-white leading-snug">
              {state.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          {state.message}
        </p>

        <div className="flex items-center gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onAccept}
            className={`flex-1 py-2.5 px-4 rounded-xl font-extrabold text-xs text-white transition shadow-lg ${
              isDanger
                ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                : 'bg-pink-600 hover:bg-pink-500 shadow-pink-600/20'
            }`}
          >
            {state.confirmLabel || 'تأكيد'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-bold text-xs transition"
          >
            {state.cancelLabel || 'إلغاء'}
          </button>
        </div>
      </div>
    </div>
  );
};
