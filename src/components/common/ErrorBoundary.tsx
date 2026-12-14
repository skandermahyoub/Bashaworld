/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Global Error Boundary & Firestore Permission Guard UI
 */

import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  permissionPath: string | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      permissionPath: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message || 'حدث خطأ غير متوقع في التطبيق.';
    let permissionPath: string | null = null;

    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
        permissionPath = parsed.path || null;
        parsedMessage = `تم رفض العملية السحابية (${parsed.operationType}) بسبب صلاحيات الأمان في Firestore: ${parsed.error}`;
      }
    } catch {
      // Not JSON structured Firestore error
    }

    return {
      hasError: true,
      errorMessage: parsedMessage,
      permissionPath,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6 text-right" dir="rtl">
          <div className="max-w-md w-full bg-zinc-900 border border-rose-500/30 rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black text-white">تعذر إتمام العملية</h2>
            <p className="text-xs text-zinc-300 leading-relaxed">{this.state.errorMessage}</p>
            {this.state.permissionPath && (
              <p className="text-[11px] font-mono text-zinc-400 bg-zinc-950 px-3 py-1.5 rounded-xl border border-zinc-800">
                المسار: {this.state.permissionPath}
              </p>
            )}
            <button
              onClick={() => this.setState({ hasError: false, errorMessage: '', permissionPath: null })}
              className="w-full py-2.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
