/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Unified Commerce & Operations App Root
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Header } from './components/common/Header';
import { FloatingSideDock } from './components/common/FloatingSideDock';
import { ToastContainer } from './components/common/ToastContainer';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { StorefrontHome } from './components/storefront/StorefrontHome';
import { ComparePage } from './components/storefront/ComparePage';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { CartDrawer } from './components/storefront/CartDrawer';
import { POSScreen } from './components/pos/POSScreen';
import { AdminLayout } from './components/admin/AdminLayout';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { PromoPopupModal } from './components/storefront/PromoPopupModal';
import { OrderTrackingPage } from './components/storefront/OrderTrackingPage';
import { CustomerAccountPage } from './components/storefront/CustomerAccountPage';
import { ShieldAlert, LogIn, Copy, Check, RefreshCw, LogOut, Store, Loader2, Lock } from 'lucide-react';

const ProtectedRouteGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setMainView } = useApp();
  const {
    firebaseUser,
    isAuthenticated,
    isLoading,
    isProfileMissing,
    isDisabled,
    authError,
    signInWithGoogle,
    signOut,
    refreshProfile,
  } = useAuth();
  const [copiedUid, setCopiedUid] = useState(false);

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <Loader2 className="w-10 h-10 text-pink-500 animate-spin mb-4" />
        <h2 className="text-lg font-black mb-1">جاري التحقق من الهوية والصلاحيات...</h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">يتم الآن التحقق من جلسة Firebase Auth ومستند الصلاحيات</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-500">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black">تسجيل الدخول مطلوب</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              هذا القسم مخصص لموظفي عالم الباشا المعتمدين فقط. يرجى تسجيل الدخول بحساب Google المرتبط بصلاحياتك في النظام.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => signInWithGoogle().catch(() => {})}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول عبر Google</span>
            </button>
            <button
              onClick={() => setMainView('storefront')}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <Store className="w-4 h-4" />
              <span>العودة إلى المتجر الإلكتروني</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isProfileMissing) {
    const uid = firebaseUser?.uid || '';
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <div className="max-w-lg w-full p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-pink-500/30 space-y-4 shadow-2xl text-right">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-500 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black">حسابك غير مُربوط بدور وظيفي بعد</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                تم تسجيل دخولك بنجاح، ولكن لا يوجد مستند صلاحيات: <code className="text-pink-500 font-mono">users/{uid}</code>
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-500">
              {authError}
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
            <div>
              <span className="text-zinc-500 text-[10px] block">البريد الإلكتروني:</span>
              <span className="font-mono font-bold">{firebaseUser?.email}</span>
            </div>
            <div>
              <span className="text-zinc-500 text-[10px] block">معرف Firebase UID الخاص بك:</span>
              <div className="flex items-center justify-between gap-2 mt-1">
                <code className="font-mono text-pink-500 text-[11px] break-all">{uid}</code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(uid);
                    setCopiedUid(true);
                    setTimeout(() => setCopiedUid(false), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-[10px] font-bold flex items-center gap-1 shrink-0"
                >
                  {copiedUid ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUid ? 'تم النسخ' : 'نسخ UID'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={() => refreshProfile()}
              className="flex-1 py-2.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة التحقق</span>
            </button>
            <button
              onClick={() => signOut().then(() => setMainView('storefront'))}
              className="py-2.5 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isDisabled) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-rose-500/40 space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black">تم تعطيل هذا الحساب</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            حسابك (<span className="font-mono">{firebaseUser?.email}</span>) معطل حالياً. يرجى التواصل مع مالك النظام لإعادة التفعيل.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setMainView('storefront')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-200 dark:bg-zinc-800 font-bold text-xs"
            >
              العودة للمتجر
            </button>
            <button
              onClick={() => signOut().then(() => setMainView('storefront'))}
              className="flex-1 py-2.5 px-4 rounded-xl bg-rose-500/20 text-rose-500 font-bold text-xs"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const { mainView, themeMode } = useApp();

  return (
    <div
      className={`min-h-screen ${
        themeMode === 'light' ? 'bg-zinc-100 text-zinc-900 light' : 'bg-zinc-950 text-zinc-100 dark'
      } flex flex-col font-sans selection:bg-pink-600 selection:text-white pb-20 md:pb-24 overflow-x-hidden transition-colors duration-300`}
    >
      {/* Minimal Sticky Header */}
      <Header />

      {/* Floating Left-Edge Utility Dock (Theme + Currency + Search) */}
      <FloatingSideDock />

      {/* Main View Router */}
      <main className="flex-1 flex flex-col">
        {mainView === 'storefront' && <StorefrontHome />}
        {mainView === 'track' && <OrderTrackingPage />}
        {mainView === 'account' && <CustomerAccountPage initialTab="account" />}
        {mainView === 'wishlist' && <CustomerAccountPage initialTab="wishlist" />}
        {mainView === 'compare' && <ComparePage />}
        {mainView === 'pos' && (
          <ProtectedRouteGate>
            <POSScreen />
          </ProtectedRouteGate>
        )}
        {mainView === 'admin' && (
          <ProtectedRouteGate>
            <AdminLayout />
          </ProtectedRouteGate>
        )}
      </main>

      {/* Luxury Animated 5-Button Bottom Navigation Bar */}
      <MobileBottomNav />

      {/* Global Modals & Drawers */}
      <ProductDetailModal />
      <CartDrawer />
      <GlobalSearchModal />
      <PromoPopupModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
