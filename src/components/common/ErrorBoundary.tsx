/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Global Error Boundary & Stale-Chunk Recovery UI
 */

import React from 'react';
import { ShieldAlert, RotateCcw, RefreshCw } from 'lucide-react';
import { isDynamicImportError, recoverFromChunkError } from '../../utils/chunkRecovery';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  permissionPath: string | null;
  isChunkError: boolean;
  isRecovering: boolean;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      permissionPath: null,
      isChunkError: false,
      isRecovering: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const chunkErr = isDynamicImportError(error);
    let parsedMessage = error.message || 'حدث خطأ غير متوقع في التطبيق.';
    let permissionPath: string | null = null;

    if (chunkErr) {
      parsedMessage =
        'تم تحديث التطبيق بنسخة أحدث على الخادم. اضغط على إعادة تحميل الصفحة لفتح النسخة الجديدة مباشرة.';
    } else {
      try {
        const parsed = JSON.parse(error.message);
        if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
          permissionPath = parsed.path || null;
          parsedMessage = `تم رفض العملية السحابية (${parsed.operationType}) بسبب صلاحيات الأمان: ${parsed.error}`;
        }
      } catch {
        // Not structured permission error
      }
    }

    return {
      hasError: true,
      errorMessage: parsedMessage,
      permissionPath,
      isChunkError: chunkErr,
      isRecovering: false,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught error:', error, errorInfo);
  }

  handleRetry = async (): Promise<void> => {
    if (this.state.isChunkError) {
      this.setState({ isRecovering: true });
      await recoverFromChunkError(true);
      return;
    }
    this.setState({
      hasError: false,
      errorMessage: '',
      permissionPath: null,
      isChunkError: false,
      isRecovering: false,
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6 text-right" dir="rtl">
          <div className="max-w-md w-full bg-zinc-900 border border-rose-500/30 rounded-3xl p-6 space-y-4 shadow-2xl text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-pink-500/15 border border-pink-500/30 flex items-center justify-center text-pink-400">
              {this.state.isChunkError ? (
                <RefreshCw className={`w-7 h-7 ${this.state.isRecovering ? 'animate-spin' : ''}`} />
              ) : (
                <ShieldAlert className="w-7 h-7 text-rose-400" />
              )}
            </div>
            <h2 className="text-lg font-black text-white">
              {this.state.isChunkError ? 'يتوفر تحديث جديد للتطبيق' : 'تعذر إتمام العملية'}
            </h2>
            <p className="text-xs text-zinc-300 leading-relaxed">{this.state.errorMessage}</p>
            {this.state.permissionPath && (
              <p className="text-[11px] font-mono text-zinc-400 bg-zinc-950 px-3 py-1.5 rounded-xl border border-zinc-800">
                المسار: {this.state.permissionPath}
              </p>
            )}
            <button
              onClick={this.handleRetry}
              disabled={this.state.isRecovering}
              className="w-full py-2.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {this.state.isChunkError ? (
                <RefreshCw className={`w-4 h-4 ${this.state.isRecovering ? 'animate-spin' : ''}`} />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
              <span>
                {this.state.isChunkError
                  ? this.state.isRecovering
                    ? 'جاري تحديث الصفحة...'
                    : 'تحديث وإعادة تحميل الصفحة'
                  : 'إعادة المحاولة'}
              </span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
