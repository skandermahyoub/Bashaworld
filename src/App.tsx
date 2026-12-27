/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Unified Commerce & Operations App Root
 */

import React, { useState, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Header } from './components/common/Header';
import { FloatingSideDock } from './components/common/FloatingSideDock';
import { RightStoresEdgeDrawer } from './components/common/RightStoresEdgeDrawer';
import { ToastContainer } from './components/common/ToastContainer';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { StorefrontHome } from './components/storefront/StorefrontHome';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { CartDrawer } from './components/storefront/CartDrawer';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { PromoPopupModal } from './components/storefront/PromoPopupModal';
import { PasswordRecoveryModal } from './components/common/PasswordRecoveryModal';

const ComparePage = lazy(() =>
  import('./components/storefront/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const POSScreen = lazy(() =>
  import('./components/pos/POSScreen').then((m) => ({ default: m.POSScreen }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const OrderTrackingPage = lazy(() =>
  import('./components/storefront/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage }))
);
const CustomerAccountPage = lazy(() =>
  import('./components/storefront/CustomerAccountPage').then((m) => ({ default: m.CustomerAccountPage }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="flex-1 flex flex-col items-center justify-center py-24 px-6 text-center min-h-[50vh]">
    <Loader2 className="w-9 h-9 text-pink-500 animate-spin mb-3" />
    <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400">جاري تحميل القسم...</p>
  </div>
);
import { ShieldAlert, LogIn, Copy, Check, RefreshCw, LogOut, Store, Loader2, Lock, AlertTriangle, User, ChevronDown } from 'lucide-react';
import { Permission, ROLE_DEFINITIONS } from './types/auth';

interface ProtectedRouteGateProps {
  children: React.ReactNode;
  requiredPermissions: Permission[];
  portalTitle: string;
}

const ProtectedRouteGate: React.FC<ProtectedRouteGateProps> = ({
  children,
  requiredPermissions,
  portalTitle,
}) => {
  const { setMainView } = useApp();
  const {
    authUser,
    role,
    isAuthenticated,
    isLoading,
    isProfileMissing,
    isDisabled,
    isSupabaseReady,
    authError,
    can,
    signInWithEmail,
    resetPassword,
    signOut,
    refreshProfile,
  } = useAuth();
  const [copiedUid, setCopiedUid] = useState(false);
  const [showStaffOnboardingInfo, setShowStaffOnboardingInfo] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localMsg, setLocalMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const handleStaffSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    if (!email.trim() || !password) {
      setLocalMsg({ type: 'error', text: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.' });
      return;
    }
    try {
      setSubmitting(true);
      await signInWithEmail(email.trim(), password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الدخول';
      setLocalMsg({ type: 'error', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <Loader2 className="w-10 h-10 text-pink-500 animate-spin mb-4" />
        <h2 className="text-lg font-black mb-1">جاري التحقق من الهوية والصلاحيات...</h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">يرجى الانتظار لحظة أثناء التحقق من صلاحية الوصول</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-8 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5 shadow-2xl text-right">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-500">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-black">بوابة {portalTitle}</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              هذا القسم مخصص لموظفي وإدارة عالم الباشا المعتمدين فقط. تسجيل الدخول هنا لا يمنح صلاحيات إدارية إلا للحسابات المصرح لها مسبقاً.
            </p>
          </div>

          {!isSupabaseReady && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-600 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>خدمة المصادقة السحابية غير مفعلة حالياً في إعدادات الاستضافة.</span>
            </div>
          )}

          {(localMsg || authError) && (
            <div
              className={`p-3 rounded-xl border text-[11px] font-medium ${
                localMsg?.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
              }`}
            >
              {localMsg?.text || authError}
            </div>
          )}

          <form onSubmit={handleStaffSignIn} className="space-y-3 text-xs">
            <div>
              <label className="block text-zinc-500 dark:text-zinc-400 mb-1 font-bold">البريد الإلكتروني للموظف:</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@albashaworld.com"
                dir="ltr"
                className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-zinc-500 dark:text-zinc-400 font-bold">كلمة المرور:</label>
                <button
                  type="button"
                  disabled={submitting || !isSupabaseReady}
                  onClick={async () => {
                    setLocalMsg(null);
                    if (!email.trim()) {
                      setLocalMsg({ type: 'error', text: 'يرجى إدخال البريد الإلكتروني أولاً لاستعادة كلمة المرور.' });
                      return;
                    }
                    try {
                      setSubmitting(true);
                      await resetPassword(email.trim());
                      setLocalMsg({
                        type: 'success',
                        text: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.',
                      });
                    } catch (err) {
                      setLocalMsg({
                        type: 'error',
                        text: err instanceof Error ? err.message : 'تعذر إرسال رابط الاستعادة',
                      });
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="text-[10px] text-pink-600 dark:text-pink-400 hover:underline font-bold disabled:opacity-50"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-white font-mono text-left focus:outline-none focus:border-pink-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseReady}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'جاري التحقق...' : 'دخول الموظفين بالبريد الإلكتروني'}</span>
            </button>
          </form>

          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
            <button
              type="button"
              onClick={() => setMainView('account')}
              className="w-full py-2.5 px-4 rounded-xl bg-pink-500/10 hover:bg-pink-500/15 border border-pink-500/25 text-pink-600 dark:text-pink-400 font-extrabold text-xs flex items-center justify-center gap-2 transition"
            >
              <User className="w-4 h-4" />
              <span>هل أنت عميل؟ سجّل دخولك أو أنشئ حساباً من صفحة حسابي</span>
            </button>
            <button
              type="button"
              onClick={() => setMainView('storefront')}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-50 dark:bg-zinc-950 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <Store className="w-4 h-4" />
              <span>العودة إلى المتجر الإلكتروني</span>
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
          <h2 className="text-xl font-black">تم تعطيل صلاحية هذا الحساب</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            حسابك (<span className="font-mono">{authUser?.email}</span>) معطل حالياً عن الوصول إلى بوابات الموظفين. يرجى التواصل مع مالك النظام لإعادة التفعيل.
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

  if (isProfileMissing) {
    const uid = authUser?.uid || '';
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-2xl text-right">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black">هذا القسم مخصص للإدارة والموظفين فقط</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                أنت مسجل الدخول بحساب عميل ({authUser?.email}) ولا يملك هذا الحساب صلاحية دخول {portalTitle}.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              onClick={() => setMainView('account')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-l from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <User className="w-3.5 h-3.5" />
              <span>الانتقال إلى حسابي</span>
            </button>
            <button
              onClick={() => setMainView('storefront')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <Store className="w-3.5 h-3.5" />
              <span>العودة للمتجر</span>
            </button>
          </div>

          {/* Optional collapsed onboarding disclosure for legitimate new staff awaiting role assignment */}
          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setShowStaffOnboardingInfo((prev) => !prev)}
              className="w-full flex items-center justify-between text-[11px] font-bold text-zinc-500 dark:text-zinc-400 hover:text-pink-500 transition py-1"
            >
              <span>هل أنت موظف جديد بانتظار تفعيل الصلاحية من المالك؟</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showStaffOnboardingInfo ? 'rotate-180' : ''}`}
              />
            </button>

            {showStaffOnboardingInfo && (
              <div className="mt-2.5 p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  أرسل معرف حسابك التالي لمالك النظام لتعيين دورك الوظيفي من قسم فريق العمل، ثم اضغط إعادة التحقق.
                </p>
                {authError && (
                  <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-500">
                    {authError}
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <code className="font-mono text-pink-500 text-[10px] break-all">{uid}</code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(uid);
                      setCopiedUid(true);
                      setTimeout(() => setCopiedUid(false), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-200 dark:bg-zinc-800 text-[10px] font-bold flex items-center gap-1 shrink-0"
                  >
                    {copiedUid ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedUid ? 'تم النسخ' : 'نسخ المعرف'}</span>
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => refreshProfile()}
                    className="flex-1 py-2 px-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-[11px] flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>إعادة التحقق</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => signOut().then(() => setMainView('storefront'))}
                    className="py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-bold text-[11px] flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>خروج</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const hasRequiredAccess = requiredPermissions.some((perm) => can(perm));
  if (!hasRequiredAccess) {
    const roleLabel = role ? ROLE_DEFINITIONS[role]?.labelAr : 'عميل';
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white min-h-[60vh]">
        <div className="max-w-md w-full p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-rose-500/30 space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-black">غير مصرح لك بالوصول إلى {portalTitle}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            دورك الحالي ({roleLabel}) لا يملك صلاحية فتح هذا القسم.
          </p>
          <div className="flex flex-wrap gap-2 justify-center pt-1">
            {can('pos.access') && (
              <button
                onClick={() => setMainView('pos')}
                className="flex-1 py-2.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs transition"
              >
                فتح نقطة البيع
              </button>
            )}
            <button
              onClick={() => setMainView('storefront')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 font-bold text-xs transition"
            >
              العودة للمتجر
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
      } flex flex-col font-sans selection:bg-pink-600 selection:text-white pb-20 md:pb-24 overflow-x-clip transition-colors duration-300`}
    >
      {/* Minimal Sticky Header */}
      <Header />

      {/* Floating Left-Edge Utility Dock (Theme + Currency + Search) */}
      <FloatingSideDock />

      {/* Right-Edge Pull-Out Handle for Quick 5-Store Navigation */}
      <RightStoresEdgeDrawer />

      {/* Main View Router */}
      <main className="flex-1 flex flex-col pt-16">
        <Suspense fallback={<RouteLoadingFallback />}>
          {mainView === 'storefront' && <StorefrontHome />}
          {mainView === 'track' && <OrderTrackingPage />}
          {mainView === 'account' && <CustomerAccountPage initialTab="account" />}
          {mainView === 'wishlist' && <CustomerAccountPage initialTab="wishlist" />}
          {mainView === 'compare' && <ComparePage />}
          {mainView === 'pos' && (
            <ProtectedRouteGate requiredPermissions={['pos.access']} portalTitle="نقطة البيع (POS)">
              <POSScreen />
            </ProtectedRouteGate>
          )}
          {mainView === 'admin' && (
            <ProtectedRouteGate
              requiredPermissions={['admin.access', 'inventory.view', 'delivery.view']}
              portalTitle="لوحة التحكم والإدارة"
            >
              <AdminLayout />
            </ProtectedRouteGate>
          )}
        </Suspense>
      </main>

      {/* Luxury Animated 5-Button Bottom Navigation Bar */}
      <MobileBottomNav />

      {/* Global Modals & Drawers */}
      <ProductDetailModal />
      <CartDrawer />
      <GlobalSearchModal />
      <PromoPopupModal />
      <PasswordRecoveryModal />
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
