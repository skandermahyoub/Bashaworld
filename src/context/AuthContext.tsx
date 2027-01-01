/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Dedicated Supabase Auth & RBAC Context
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AuthService, AuthUser } from '../services/authService';
import { StorageService } from '../services/storage';
import { isSupabaseConfigured } from '../services/supabase';
import { UserProfile, UserRole, Permission, hasPermission } from '../types/auth';

export interface AuthContextType {
  // Real Supabase Identity
  authUser: AuthUser | null;
  userProfile: UserProfile | null;
  role: UserRole | null;
  realRole: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isActive: boolean;
  isDisabled: boolean;
  isProfileMissing: boolean;
  isSupabaseReady: boolean;
  authError: string | null;

  // Granular Permission Evaluation
  can: (permission: Permission) => boolean;

  // Actions
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  // Owner-only UI Preview Filter (Visual UI preview ONLY - NEVER grants DB permissions)
  canUseUiPreview: boolean;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [previewRole, setPreviewRoleState] = useState<UserRole | null>(null);
  const prevSessionRef = useRef<{ uid: string | null; isStaff: boolean }>({ uid: null, isStaff: false });

  const loadProfile = useCallback(async (user: AuthUser) => {
    setAuthError(null);
    try {
      const profile = await AuthService.getUserProfile(user.uid, user);
      setUserProfile(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل ملف الصلاحيات من Supabase';
      setAuthError(msg);
      setUserProfile(null);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = AuthService.subscribeToAuth(
      (user, profile) => {
        setAuthUser(user);
        setUserProfile(profile);
        if (!user || !profile || profile.role !== 'owner' || !profile.active) {
          setPreviewRoleState(null);
        }
        setIsLoading(false);
      },
      (error) => {
        const msg = error instanceof Error ? error.message : 'خطأ في التحقق من جلسة Supabase Auth';
        setAuthError(msg);
        setIsLoading(false);
      },
      () => {
        setIsPasswordRecovery(true);
      }
    );

    return () => unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (authUser) {
      await loadProfile(authUser);
    }
  }, [authUser, loadProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const { user, profile } = await AuthService.signInWithEmail(email, password);
      setAuthUser(user);
      setUserProfile(profile);
      setPreviewRoleState(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تسجيل الدخول';
      setAuthError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, displayName?: string) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const res = await AuthService.signUpWithEmail(email, password, displayName);
      if (res.user && !res.needsEmailConfirmation) {
        setAuthUser(res.user);
        setUserProfile(res.profile);
      }
      setPreviewRoleState(null);
      return { needsEmailConfirmation: res.needsEmailConfirmation };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل إنشاء الحساب';
      setAuthError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await AuthService.signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تسجيل الدخول عبر Google';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await AuthService.resetPasswordForEmail(email);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر إرسال رابط إعادة تعيين كلمة المرور';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    setAuthError(null);
    try {
      await AuthService.updatePassword(newPassword);
      setIsPasswordRecovery(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const changeOwnPassword = useCallback(async (currentPassword: string, newPassword: string) => {
    setAuthError(null);
    try {
      await AuthService.changeOwnPassword(currentPassword, newPassword);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await AuthService.signOut().catch((err) => {
        console.warn('[AuthContext] Sign out network notice:', err);
      });
    } finally {
      StorageService.clearSensitiveStaffData();
      setAuthUser(null);
      setUserProfile(null);
      setPreviewRoleState(null);
      setAuthError(null);
      prevSessionRef.current = { uid: null, isStaff: false };
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const currentUid = authUser?.uid || null;
    const currentIsStaff = !!(authUser && userProfile && userProfile.active === true && userProfile.role);
    const prev = prevSessionRef.current;

    if ((prev.uid && prev.uid !== currentUid) || (prev.isStaff && !currentIsStaff)) {
      StorageService.clearSensitiveStaffData();
    }
    prevSessionRef.current = { uid: currentUid, isStaff: currentIsStaff };
  }, [isLoading, authUser, userProfile]);

  const isAuthenticated = !!authUser;
  const realRole: UserRole | null = userProfile?.role || null;
  const isActive = !!userProfile && userProfile.active === true;
  const isDisabled = isAuthenticated && !!userProfile && userProfile.active === false;
  const isProfileMissing = isAuthenticated && !userProfile;

  const canUseUiPreview = isAuthenticated && isActive && realRole === 'owner';

  const setPreviewRole = useCallback(
    (nextRole: UserRole | null) => {
      if (!canUseUiPreview) {
        setPreviewRoleState(null);
        return;
      }
      setPreviewRoleState(nextRole);
    },
    [canUseUiPreview]
  );

  const effectiveRole: UserRole | null =
    canUseUiPreview && previewRole ? previewRole : isAuthenticated && isActive ? realRole : null;

  const can = useCallback(
    (permission: Permission): boolean => {
      if (!isAuthenticated || !isActive || !effectiveRole) {
        return false;
      }
      return hasPermission(effectiveRole, permission);
    },
    [isAuthenticated, isActive, effectiveRole]
  );

  return (
    <AuthContext.Provider
      value={{
        authUser,
        userProfile,
        role: effectiveRole,
        realRole,
        isAuthenticated,
        isLoading,
        isActive,
        isDisabled,
        isProfileMissing,
        isSupabaseReady: isSupabaseConfigured,
        authError,
        can,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        resetPassword,
        updatePassword,
        changeOwnPassword,
        isPasswordRecovery,
        clearPasswordRecovery,
        signOut,
        refreshProfile,
        canUseUiPreview,
        previewRole: canUseUiPreview ? previewRole : null,
        setPreviewRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
