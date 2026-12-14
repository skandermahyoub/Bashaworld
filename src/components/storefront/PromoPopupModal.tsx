/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Interactive Promotional & Announcement Popup Modal
 */

import React, { useState, useEffect } from 'react';
import { X, Copy, Check, ShoppingBag, MapPin } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const PromoPopupModal: React.FC = () => {
  const { settings, applyCouponCode } = useApp();
  const popup = settings.popupConfig;

  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!popup || !popup.enabled) return;

    const dismissed = sessionStorage.getItem('albasha_popup_dismissed');
    if (dismissed && popup.showOncePerSession !== false) return;

    const timer = setTimeout(() => {
      setIsOpen(true);
    }, 1500);

    return () => clearTimeout(timer);
  }, [popup]);

  if (!isOpen || !popup || !popup.enabled) return null;

  const handleClose = () => {
    setIsOpen(false);
    sessionStorage.setItem('albasha_popup_dismissed', 'true');
  };

  const handleCopyCode = () => {
    if (popup.discountCode) {
      navigator.clipboard.writeText(popup.discountCode);
      applyCouponCode(popup.discountCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 dark:bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700/80 rounded-3xl p-6 sm:p-7 shadow-2xl text-right text-zinc-900 dark:text-zinc-100 overflow-hidden">
        {/* Decorative Royal Pink Accent Glow */}
        <div className="absolute -top-20 -right-20 w-44 h-44 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-44 h-44 bg-rose-600/15 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-4 left-4 p-2 rounded-full bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition"
          aria-label="إغلاق الإعلان"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Badge */}
        {popup.badge && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/15 border border-pink-500/40 text-pink-600 dark:text-pink-400 text-xs font-black mb-3">
            <MapPin className="w-3.5 h-3.5" />
            <span>{popup.badge}</span>
          </div>
        )}

        {/* Title */}
        <h3 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white leading-snug">
          {popup.title}
        </h3>

        {/* Message */}
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 mt-2 leading-relaxed">
          {popup.message}
        </p>

        {/* Discount Code Box */}
        {popup.discountCode && (
          <div className="mt-5 p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/80 border border-pink-500/30 flex items-center justify-between gap-3">
            <div>
              <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 font-bold">كوبون خصم حصري:</span>
              <span className="text-base font-black font-mono text-pink-600 dark:text-pink-400 tracking-wider">
                {popup.discountCode}
              </span>
            </div>

            <button
              onClick={handleCopyCode}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-pink-600 hover:bg-pink-500 text-white'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم التطبيق</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ وتطبيق</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Action Button */}
        <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
          <button
            onClick={handleClose}
            className="flex-1 py-3 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-pink-600/25 transition hover:scale-[1.02] active:scale-95"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{popup.actionText || 'تسوق الآن في عالم الباشا'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
