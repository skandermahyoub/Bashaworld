/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Unified Commerce & Operations App Root
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/common/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { StorefrontHome } from './components/storefront/StorefrontHome';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { CartDrawer } from './components/storefront/CartDrawer';
import { POSScreen } from './components/pos/POSScreen';
import { AdminLayout } from './components/admin/AdminLayout';

const AppContent: React.FC = () => {
  const { mainView } = useApp();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans selection:bg-amber-500 selection:text-black">
      {/* Universal Top Bar */}
      <Header />

      {/* Main View Router */}
      <main className="flex-1 flex flex-col">
        {mainView === 'storefront' && <StorefrontHome />}
        {mainView === 'pos' && <POSScreen />}
        {mainView === 'admin' && <AdminLayout />}
      </main>

      {/* Global Modals & Drawers */}
      <ProductDetailModal />
      <CartDrawer />
      <GlobalSearchModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
