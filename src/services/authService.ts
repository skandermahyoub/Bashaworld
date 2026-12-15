/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ALBASHA WORLD - Firebase Auth, Staff Profile & Cloud Audit Service
 */

import {
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  limit,
  serverTimestamp,
  orderBy,
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from './firebase';
import { UserProfile, UserRole } from '../types/auth';
import { AuditLog } from '../types';

const googleProvider = new GoogleAuthProvider();
const BOOTSTRAP_OWNER_EMAIL = 'skandermahyoub@gmail.com';

function isVerifiedBootstrapOwner(user: FirebaseUser | null): boolean {
  return Boolean(
    user &&
      user.email &&
      user.email.toLowerCase() === BOOTSTRAP_OWNER_EMAIL &&
      user.emailVerified
  );
}

function buildBootstrapOwnerProfile(user: FirebaseUser): UserProfile {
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

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export class AuthService {
  /**
   * Listen to Firebase Auth state and fetch corresponding Firestore user profile
   */
  static subscribeToAuth(
    onProfileLoaded: (user: FirebaseUser | null, profile: UserProfile | null) => void,
    onError?: (error: unknown) => void
  ): () => void {
    return onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (!firebaseUser) {
          onProfileLoaded(null, null);
          return;
        }

        try {
          const profile = await this.getUserProfile(firebaseUser.uid);
          onProfileLoaded(firebaseUser, profile);
        } catch (err) {
          console.error('[AuthService] Error fetching user profile:', err);
          if (isVerifiedBootstrapOwner(firebaseUser)) {
            onProfileLoaded(firebaseUser, buildBootstrapOwnerProfile(firebaseUser));
            return;
          }
          if (onError) onError(err);
          onProfileLoaded(firebaseUser, null);
        }
      },
      (err) => {
        console.error('[AuthService] Auth listener error:', err);
        if (onError) onError(err);
      }
    );
  }

  /**
   * Retrieve User Profile from Firestore: users/{uid}
   * Auto-provisions verified owner profile for the primary store owner if missing.
   */
  static async getUserProfile(uid: string): Promise<UserProfile | null> {
    const path = `users/${uid}`;
    const current = auth.currentUser;
    const isBootstrapOwner = Boolean(current && current.uid === uid && isVerifiedBootstrapOwner(current));

    try {
      const userRef = doc(db, 'users', uid);
      const snapshot = await getDoc(userRef);

      if (!snapshot.exists()) {
        if (isBootstrapOwner && current) {
          const ownerProfile = buildBootstrapOwnerProfile(current);
          try {
            await this.createProfileDocument(ownerProfile);
          } catch (createErr) {
            console.warn('[AuthService] Non-blocking owner profile persistence warning:', createErr);
          }
          return ownerProfile;
        }
        return null;
      }

      const data = snapshot.data();
      return {
        uid: data.uid || uid,
        displayName: data.displayName || 'مستخدم',
        email: data.email || '',
        role: data.role as UserRole,
        active: data.active ?? true,
        phone: data.phone,
        avatar: data.avatar,
        storeIds: data.storeIds,
        storeId: data.storeId,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    } catch (error) {
      if (isBootstrapOwner && current) {
        const ownerProfile = buildBootstrapOwnerProfile(current);
        this.createProfileDocument(ownerProfile).catch(() => {});
        return ownerProfile;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  /**
   * Sign in with Google (Client-side popup)
   */
  static async signInWithGoogle(): Promise<{ user: FirebaseUser; profile: UserProfile | null }> {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    let profile: UserProfile | null = null;
    try {
      profile = await this.getUserProfile(user.uid);
    } catch (err) {
      if (isVerifiedBootstrapOwner(user)) {
        profile = buildBootstrapOwnerProfile(user);
      } else {
        // Allow UI to handle missing/denied profile gracefully after auth succeeds
        console.warn('[AuthService] Post-login profile lookup notice:', err);
      }
    }
    return { user, profile };
  }

  /**
   * Sign out current user
   */
  static async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  }

  /**
   * Fetch all staff members from Firestore users collection (Owner / Admin only)
   */
  static async getStaffUsers(): Promise<UserProfile[]> {
    const path = 'users';
    try {
      const q = query(collection(db, 'users'), limit(100));
      const snapshot = await getDocs(q);
      const profiles: UserProfile[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.role) {
          profiles.push({
            uid: docSnap.id,
            displayName: data.displayName || 'موظف',
            email: data.email || '',
            role: data.role as UserRole,
            active: data.active ?? true,
            phone: data.phone,
            avatar: data.avatar,
            storeIds: data.storeIds,
            storeId: data.storeId,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          });
        }
      });

      return profiles;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  /**
   * Update staff role or status in Firestore: users/{uid}
   */
  static async updateStaffProfile(
    uid: string,
    updates: Partial<Pick<UserProfile, 'displayName' | 'email' | 'phone' | 'role' | 'active' | 'storeId' | 'storeIds' | 'avatar'>>
  ): Promise<void> {
    const path = `users/${uid}`;
    try {
      const userRef = doc(db, 'users', uid);
      await updateDoc(userRef, {
        ...updates,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  /**
   * Create a new staff user profile document in Firestore: users/{uid}
   */
  static async createProfileDocument(profile: UserProfile): Promise<void> {
    const path = `users/${profile.uid}`;
    try {
      const userRef = doc(db, 'users', profile.uid);
      const nowIso = new Date().toISOString();
      await setDoc(userRef, {
        uid: profile.uid,
        displayName: profile.displayName,
        email: profile.email,
        role: profile.role,
        active: profile.active,
        phone: profile.phone || '',
        avatar: profile.avatar || '',
        storeIds: profile.storeIds || [],
        storeId: profile.storeId || 'all',
        createdAt: profile.createdAt || nowIso,
        updatedAt: nowIso,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  /**
   * Delete staff user document in Firestore: users/{uid} (Owner only)
   */
  static async deleteStaffProfile(uid: string): Promise<void> {
    const path = `users/${uid}`;
    try {
      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  /**
   * Write immutable audit log entry to Firestore: audit_logs/{logId}
   */
  static async logAuditToFirestore(params: {
    userName: string;
    userRole: string;
    action: string;
    entity: string;
    oldValue?: string;
    newValue?: string;
  }): Promise<void> {
    const current = auth.currentUser;
    if (!current) return;

    const now = new Date();
    const id = `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const path = `audit_logs/${id}`;
    try {
      await setDoc(doc(db, 'audit_logs', id), {
        id,
        actorUid: current.uid,
        userName: params.userName.slice(0, 120),
        userRole: params.userRole.slice(0, 40),
        action: params.action.slice(0, 200),
        entity: params.entity.slice(0, 160),
        oldValue: (params.oldValue || '').slice(0, 200),
        newValue: (params.newValue || '').slice(0, 200),
        date: now.toISOString().split('T')[0],
        time: now.toLocaleTimeString('ar-SA'),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.warn('[AuthService] Audit log write warning:', path, error);
    }
  }

  /**
   * Fetch audit logs from Firestore (Owner / Admin only)
   */
  static async getCloudAuditLogs(): Promise<AuditLog[]> {
    const path = 'audit_logs';
    try {
      const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(q);
      const logs: AuditLog[] = [];
      snap.forEach((d) => {
        const data = d.data();
        logs.push({
          id: d.id,
          userName: data.userName || 'نظام',
          userRole: data.userRole || '',
          action: data.action || '',
          entity: data.entity || '',
          oldValue: data.oldValue || undefined,
          newValue: data.newValue || undefined,
          date: data.date || '',
          time: data.time || '',
        });
      });
      return logs;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
}
