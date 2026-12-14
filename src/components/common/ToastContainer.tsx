/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CheckCircle2, AlertTriangle, Info, AlertCircle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        let borderClass = 'border-pink-500/40 bg-white/95 dark:bg-zinc-900/95 text-zinc-900 dark:text-zinc-100';
        let Icon = Info;
        let iconColor = 'text-pink-600 dark:text-pink-400';

        if (toast.type === 'success') {
          borderClass = 'border-emerald-500/40 bg-white/95 dark:bg-zinc-900/95 text-zinc-900 dark:text-zinc-100';
          Icon = CheckCircle2;
          iconColor = 'text-emerald-600 dark:text-emerald-400';
        } else if (toast.type === 'error') {
          borderClass = 'border-rose-500/40 bg-white/95 dark:bg-zinc-900/95 text-zinc-900 dark:text-zinc-100';
          Icon = AlertCircle;
          iconColor = 'text-rose-600 dark:text-rose-400';
        } else if (toast.type === 'warning') {
          borderClass = 'border-pink-500/40 bg-white/95 dark:bg-zinc-900/95 text-zinc-900 dark:text-zinc-100';
          Icon = AlertTriangle;
          iconColor = 'text-pink-600 dark:text-pink-400';
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-2xl backdrop-blur-md transition-all animate-slideUp text-right ${borderClass}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1">
              <h4 className="text-xs font-bold text-zinc-900 dark:text-white">{toast.title}</h4>
              {toast.message && <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{toast.message}</p>}
            </div>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-300 p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
