import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase/firebase';
import { getReadableErrorMessage } from '../firebase/firestoreError';
import {
  logActivity,
  subscribeUserProfile,
  syncUserProfileOnSignIn,
} from '../services/libraryService';
import { UserAccount } from '../types/library';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserAccount | null;
  loading: boolean;
  needsEmailVerification: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerificationStatus: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in the Firebase Console. Please use Google Sign-In or enable Email/Password under Authentication → Sign-in method.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Please allow popups and try again.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase Authentication. Check your internet connection.';
    default:
      return getReadableErrorMessage(error);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let active = true;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!active) return;

      if (!user) {
        setFirebaseUser(null);
        setProfile(null);
        setNeedsEmailVerification(false);
        setLoading(false);
        return;
      }

      setFirebaseUser(user);

      // Security rules require email_verified == true (Google Auth is verified automatically).
      if (!user.emailVerified) {
        setNeedsEmailVerification(true);
        setProfile(null);
        setLoading(false);
        return;
      }

      setNeedsEmailVerification(false);
      setLoading(true);

      try {
        const synced = await syncUserProfileOnSignIn(user);
        if (!active) return;
        setProfile(synced);

        // Live subscription to role / active / studentId changes made by Admin/Librarian
        unsubProfile = subscribeUserProfile(
          user.uid,
          (liveProfile) => {
            if (!active) return;
            if (liveProfile) setProfile(liveProfile);
          },
          (err) => {
            console.error('Profile listener error:', err);
          }
        );
      } catch (err) {
        if (!active) return;
        setAuthError(getReadableErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    if (!email.trim() || !password) {
      const msg = 'Please enter both email and password.';
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  }, []);

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      setAuthError(null);
      if (!name.trim() || !email.trim() || password.length < 6) {
        const msg = 'Please provide your full name, a valid email, and a password (min 6 characters).';
        setAuthError(msg);
        throw new Error(msg);
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        await sendEmailVerification(cred.user);
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setAuthError(msg);
        throw new Error(msg);
      }
    },
    []
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return;
    await reload(auth.currentUser);
    if (auth.currentUser.emailVerified) {
      setNeedsEmailVerification(false);
      setLoading(true);
      try {
        const synced = await syncUserProfileOnSignIn(auth.currentUser);
        setProfile(synced);
      } catch (err) {
        setAuthError(getReadableErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    if (profile?.active) {
      await logActivity(profile.email, 'Signed out');
    }
    await signOut(auth);
    setProfile(null);
    setFirebaseUser(null);
    setNeedsEmailVerification(false);
  }, [profile]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        needsEmailVerification,
        authError,
        clearAuthError,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerification,
        refreshVerificationStatus,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
