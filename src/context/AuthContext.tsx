/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Dedicated Real Firebase Auth & RBAC Context
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { AuthService } from '../services/authService';
import { UserProfile, UserRole, Permission, hasPermission } from '../types/auth';

export interface AuthContextType {
  // Real Firebase Identity
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  role: UserRole | null;
  realRole: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isActive: boolean;
  isDisabled: boolean;
  isProfileMissing: boolean;
  authError: string | null;

  // Granular Permission Evaluation
  can: (permission: Permission) => boolean;

  // Actions
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  // Owner-only UI Preview Filter (Visual UI preview ONLY - NEVER grants Firestore permissions)
  canUseUiPreview: boolean;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [previewRole, setPreviewRoleState] = useState<UserRole | null>(null);

  // Load profile for authenticated user
  const loadProfile = useCallback(async (fUser: FirebaseUser) => {
    setAuthError(null);
    try {
      const profile = await AuthService.getUserProfile(fUser.uid);
      setUserProfile(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل ملف الصلاحيات من Firestore';
      setAuthError(msg);
      setUserProfile(null);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = AuthService.subscribeToAuth(
      (user, profile) => {
        setFirebaseUser(user);
        setUserProfile(profile);
        if (!user || !profile || profile.role !== 'owner' || !profile.active) {
          setPreviewRoleState(null);
        }
        setIsLoading(false);
      },
      (error) => {
        const msg = error instanceof Error ? error.message : 'خطأ في التحقق من جلسة Firebase Auth';
        setAuthError(msg);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (firebaseUser) {
      await loadProfile(firebaseUser);
    }
  }, [firebaseUser, loadProfile]);

  const signInWithGoogle = useCallback(async () => {
    setIsLoading(true);
    setAuthError(null);
    try {
      const { user, profile } = await AuthService.signInWithGoogle();
      setFirebaseUser(user);
      setUserProfile(profile);
      setPreviewRoleState(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل تسجيل الدخول عبر Google';
      setAuthError(msg);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await AuthService.signOut();
      setFirebaseUser(null);
      setUserProfile(null);
      setPreviewRoleState(null);
      setAuthError(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const isAuthenticated = !!firebaseUser;
  const realRole: UserRole | null = userProfile?.role || null;
  const isActive = !!userProfile && userProfile.active === true;
  const isDisabled = isAuthenticated && !!userProfile && userProfile.active === false;
  const isProfileMissing = isAuthenticated && !userProfile;

  // UI preview switcher restricted strictly to active authenticated Owner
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

  // Effective role: Owner UI preview applies ONLY when active authenticated Owner explicitly activates it
  const effectiveRole: UserRole | null =
    canUseUiPreview && previewRole ? previewRole : isAuthenticated && isActive ? realRole : null;

  // Unified permission checker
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
        firebaseUser,
        userProfile,
        role: effectiveRole,
        realRole,
        isAuthenticated,
        isLoading,
        isActive,
        isDisabled,
        isProfileMissing,
        authError,
        can,
        signInWithGoogle,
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
