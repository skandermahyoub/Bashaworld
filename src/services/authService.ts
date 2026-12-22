/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Supabase Auth, Staff Profile & Cloud Audit Service
 */

import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabase';
import { UserProfile, UserRole } from '../types/auth';
import { AuditLog } from '../types';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  phoneNumber?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
}

const BOOTSTRAP_OWNER_EMAIL = 'skandermahyoub@gmail.com';
const VALID_ROLES: UserRole[] = ['owner', 'admin', 'cashier', 'inventory_manager', 'delivery'];

export function mapSupabaseUser(user: SupabaseAuthUser | null): AuthUser | null {
  if (!user) return null;
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (user.email ? user.email.split('@')[0] : 'مستخدم');
  const photoURL =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;

  return {
    uid: user.id,
    email: user.email || null,
    displayName,
    phoneNumber: user.phone || null,
    photoURL,
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at || user.app_metadata?.provider === 'google'),
  };
}

function isBootstrapOwnerEmail(email: string | null | undefined, emailVerified?: boolean): boolean {
  return Boolean(
    email &&
      email.trim().toLowerCase() === BOOTSTRAP_OWNER_EMAIL &&
      emailVerified !== false
  );
}

function buildBootstrapOwnerProfile(user: AuthUser): UserProfile {
  const nowIso = new Date().toISOString();
  return {
    uid: user.uid,
    displayName: user.displayName || 'مالك عالم الباشا',
    email: user.email || BOOTSTRAP_OWNER_EMAIL,
    role: 'owner',
    active: true,
    phone: user.phoneNumber || '',
    avatar: user.photoURL || '',
    storeId: 'all',
    storeIds: ['shisha', 'vape', 'perfume', 'boutique', 'pets'],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function mapProfileRow(row: Record<string, any>): UserProfile | null {
  const roleVal = row.role as UserRole | null;
  if (!roleVal || !VALID_ROLES.includes(roleVal)) {
    return null;
  }
  return {
    uid: String(row.id),
    displayName: row.display_name || 'مستخدم',
    email: row.email || '',
    role: roleVal,
    active: row.active ?? true,
    phone: row.phone || '',
    avatar: row.avatar || '',
    storeIds: Array.isArray(row.store_ids) ? row.store_ids : [],
    storeId: row.store_id || 'all',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

export class AuthService {
  /**
   * Listen to Supabase Auth state and load corresponding staff profile from public.profiles
   */
  static subscribeToAuth(
    onProfileLoaded: (user: AuthUser | null, profile: UserProfile | null) => void,
    onError?: (error: unknown) => void,
    onPasswordRecovery?: () => void
  ): () => void {
    if (!supabase || !isSupabaseConfigured) {
      onProfileLoaded(null, null);
      return () => {};
    }

    let isMounted = true;

    const handleSessionUser = async (rawUser: SupabaseAuthUser | null) => {
      const mappedUser = mapSupabaseUser(rawUser);
      if (!mappedUser) {
        if (isMounted) onProfileLoaded(null, null);
        return;
      }
      try {
        const profile = await this.getUserProfile(mappedUser.uid, mappedUser);
        if (isMounted) onProfileLoaded(mappedUser, profile);
      } catch (err) {
        console.error('[AuthService] Error fetching profile:', err);
        if (isBootstrapOwnerEmail(mappedUser.email, mappedUser.emailVerified)) {
          if (isMounted) onProfileLoaded(mappedUser, buildBootstrapOwnerProfile(mappedUser));
          return;
        }
        if (onError) onError(err);
        if (isMounted) onProfileLoaded(mappedUser, null);
      }
    };

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          if (onError) onError(error);
          if (isMounted) onProfileLoaded(null, null);
          return;
        }
        handleSessionUser(data.session?.user || null);
      })
      .catch((err) => {
        if (onError) onError(err);
        if (isMounted) onProfileLoaded(null, null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && onPasswordRecovery) {
        onPasswordRecovery();
      }
      handleSessionUser(session?.user || null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }

  /**
   * Retrieve User Profile from Supabase: public.profiles
   */
  static async getUserProfile(uid: string, fallbackAuthUser?: AuthUser | null): Promise<UserProfile | null> {
    if (!supabase) return null;

    let currentUser = fallbackAuthUser || null;
    if (!currentUser) {
      const { data: userData } = await supabase.auth.getUser();
      currentUser = mapSupabaseUser(userData.user);
    }
    const isBootstrap = Boolean(
      currentUser &&
        currentUser.uid === uid &&
        isBootstrapOwnerEmail(currentUser.email, currentUser.emailVerified)
    );

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      if (isBootstrap && currentUser) {
        return buildBootstrapOwnerProfile(currentUser);
      }
      throw new Error(error.message);
    }

    if (!data || !data.role) {
      if (isBootstrap && currentUser) {
        const ownerProfile = buildBootstrapOwnerProfile(currentUser);
        await this.createProfileDocument(ownerProfile).catch(() => {});
        return ownerProfile;
      }
      return null;
    }

    return mapProfileRow(data);
  }

  /**
   * Sign in with Email & Password (Supabase Auth)
   */
  static async signInWithEmail(
    email: string,
    password: string
  ): Promise<{ user: AuthUser; profile: UserProfile | null }> {
    if (!supabase) {
      throw new Error('لم يتم ربط مفاتيح Supabase في البيئة بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).');
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    const mapped = mapSupabaseUser(data.user);
    if (!mapped) {
      throw new Error('تعذر استرجاع بيانات الحساب من Supabase');
    }

    let profile: UserProfile | null = null;
    try {
      profile = await this.getUserProfile(mapped.uid, mapped);
    } catch (err) {
      if (isBootstrapOwnerEmail(mapped.email, mapped.emailVerified)) {
        profile = buildBootstrapOwnerProfile(mapped);
      } else {
        console.warn('[AuthService] Post-login profile lookup notice:', err);
      }
    }
    return { user: mapped, profile };
  }

  /**
   * Register new account with Email & Password (Supabase Auth)
   */
  static async signUpWithEmail(
    email: string,
    password: string,
    displayName?: string
  ): Promise<{ user: AuthUser | null; profile: UserProfile | null; needsEmailConfirmation: boolean }> {
    if (!supabase) {
      throw new Error('لم يتم ربط مفاتيح Supabase في البيئة بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).');
    }

    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: displayName?.trim() || cleanEmail.split('@')[0],
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    const mapped = mapSupabaseUser(data.user);
    const needsEmailConfirmation = Boolean(data.user && !data.session);
    let profile: UserProfile | null = null;

    if (mapped && data.session) {
      profile = await this.getUserProfile(mapped.uid, mapped).catch(() =>
        isBootstrapOwnerEmail(mapped.email, mapped.emailVerified) ? buildBootstrapOwnerProfile(mapped) : null
      );
    }

    return { user: mapped, profile, needsEmailConfirmation };
  }

  /**
   * Sign in with Google OAuth via Supabase
   */
  static async signInWithGoogle(): Promise<void> {
    if (!supabase) {
      throw new Error('لم يتم ربط مفاتيح Supabase في البيئة بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).');
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Send password reset link via Supabase Auth email
   */
  static async resetPasswordForEmail(email: string): Promise<void> {
    if (!supabase) {
      throw new Error('لم يتم ربط مفاتيح Supabase في البيئة بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/account`,
    });
    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Update authenticated user's password (used after PASSWORD_RECOVERY link)
   */
  static async updatePassword(newPassword: string): Promise<void> {
    if (!supabase) {
      throw new Error('لم يتم ربط مفاتيح Supabase في البيئة بعد (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY).');
    }
    if (!newPassword || newPassword.length < 6) {
      throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Sign out current user
   */
  static async signOut(): Promise<void> {
    if (!supabase) return;
    await supabase.auth.signOut();
  }

  /**
   * Fetch all assigned staff members from Supabase profiles table
   */
  static async getStaffUsers(): Promise<UserProfile[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .not('role', 'is', null)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      throw new Error(error.message);
    }

    return (data || [])
      .map((row) => mapProfileRow(row))
      .filter((p): p is UserProfile => p !== null);
  }

  /**
   * Update staff role or status in Supabase: public.profiles
   */
  static async updateStaffProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'email' | 'phone' | 'role' | 'active' | 'storeId' | 'storeIds' | 'avatar'>>
  ): Promise<void> {
    if (!supabase) throw new Error('Supabase غير مفعّل');
    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.displayName !== undefined) payload.display_name = updates.displayName;
    if (updates.email !== undefined) payload.email = updates.email;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.active !== undefined) payload.active = updates.active;
    if (updates.storeId !== undefined) payload.store_id = updates.storeId;
    if (updates.storeIds !== undefined) payload.store_ids = updates.storeIds;
    if (updates.avatar !== undefined) payload.avatar = updates.avatar;

    const { error } = await supabase.from('profiles').update(payload).eq('id', uid);
    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Upsert a staff user profile in Supabase: public.profiles
   */
  static async createProfileDocument(profile: UserProfile): Promise<void> {
    if (!supabase) throw new Error('Supabase غير مفعّل');
    const nowIso = new Date().toISOString();
    const { error } = await supabase.from('profiles').upsert(
      {
        id: profile.uid,
        display_name: profile.displayName,
        email: (profile.email || '').toLowerCase(),
        role: profile.role,
        active: profile.active,
        phone: profile.phone || '',
        avatar: profile.avatar || '',
        store_ids: profile.storeIds || [],
        store_id: profile.storeId || 'all',
        created_at: profile.createdAt || nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );
    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Remove staff role or delete profile row (Owner only)
   */
  static async deleteStaffProfile(uid: string): Promise<void> {
    if (!supabase) throw new Error('Supabase غير مفعّل');
    const { error } = await supabase.from('profiles').delete().eq('id', uid);
    if (error) {
      throw new Error(error.message);
    }
  }

  /**
   * Write audit log entry to Supabase: public.audit_logs
   */
  static async logAuditToCloud(params: {
    userName: string;
    userRole: string;
    action: string;
    entity: string;
    oldValue?: string;
    newValue?: string;
  }): Promise<void> {
    if (!supabase) return;
    const { data: sessionData } = await supabase.auth.getSession();
    const actorUid = sessionData.session?.user?.id;
    if (!actorUid) return;

    const now = new Date();
    const id = `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const payload: AuditLog = {
      id,
      userName: params.userName.slice(0, 120),
      userRole: params.userRole.slice(0, 40),
      action: params.action.slice(0, 200),
      entity: params.entity.slice(0, 160),
      oldValue: (params.oldValue || '').slice(0, 200) || undefined,
      newValue: (params.newValue || '').slice(0, 200) || undefined,
      date: now.toISOString().split('T')[0],
      time: now.toLocaleTimeString('ar-YE'),
    };

    const { error } = await supabase.from('audit_logs').insert({
      id,
      actor_uid: actorUid,
      data: payload,
      created_at: now.toISOString(),
    });
    if (error) {
      console.warn('[AuthService] Audit log write warning:', error.message);
    }
  }

  /**
   * Fetch audit logs from Supabase (Owner / Admin only)
   */
  static async getCloudAuditLogs(): Promise<AuditLog[]> {
    if (!supabase) return [];
    const { data, error } = await supabase
      .from('audit_logs')
      .select('id, data')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      throw new Error(error.message);
    }

    return (data || []).map((row: { id: string; data: any }) => ({
      id: row.id,
      userName: row.data?.userName || 'نظام',
      userRole: row.data?.userRole || '',
      action: row.data?.action || '',
      entity: row.data?.entity || '',
      oldValue: row.data?.oldValue || undefined,
      newValue: row.data?.newValue || undefined,
      date: row.data?.date || '',
      time: row.data?.time || '',
    }));
  }
}
