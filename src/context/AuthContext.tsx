import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { toFriendlyError } from '../utils/errors';
import type { UserProfile } from '../types';

interface OwnerCredentials {
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  /** True while the owner's session is momentarily switched to create a worker */
  addingWorker: boolean;
  signUpOwner: (name: string, email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Owner registers a worker by email; creates the auth account + profile */
  addWorker: (name: string, email: string, password: string) => Promise<void>;
  /** Worker changes their own password (requires their current password) */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingWorker, setAddingWorker] = useState(false);
  const credsRef = useRef<OwnerCredentials | null>(null);
  const unsubProfileRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);

      // Replace the old profile listener with one for the current user
      unsubProfileRef.current?.();
      unsubProfileRef.current = null;

      if (u) {
        setProfile(null);
        const unsubProfile = onSnapshot(
          doc(db, 'users', u.uid),
          (snap) => {
            if (snap.exists()) {
              setProfile(snap.data() as UserProfile);
            } else {
              console.warn(`No profile doc for user ${u.uid}`);
            }
          },
          (err) => {
            console.error('Profile query failed:', err);
          },
        );
        unsubProfileRef.current = unsubProfile;
      } else {
        setProfile(null);
        credsRef.current = null;
      }
      setLoading(false);
    });

    return () => {
      unsubAuth();
      unsubProfileRef.current?.();
    };
  }, []);

  async function signUpOwner(name: string, email: string, password: string) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const normalizedEmail = email.trim().toLowerCase();
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        email: normalizedEmail,
        displayName: name.trim(),
        role: 'owner',
        createdAt: serverTimestamp(),
      });
      credsRef.current = { email: normalizedEmail, password };
    } catch (err) {
      throw toFriendlyError(err);
    }
  }

  async function signIn(email: string, password: string) {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await signInWithEmailAndPassword(auth, normalizedEmail, password);
      credsRef.current = { email: normalizedEmail, password };
    } catch (err) {
      throw toFriendlyError(err);
    }
  }

  async function signOut() {
    await fbSignOut(auth);
  }

  async function addWorker(name: string, email: string, password: string) {
    const ownerProfile = profile;
    const creds = credsRef.current;
    const ownerUid = user?.uid;
    if (!ownerProfile || ownerProfile.role !== 'owner') {
      throw new Error('Only owners can add workers.');
    }
    if (!creds) {
      throw new Error('Session expired - please sign out and sign in again before adding a worker.');
    }
    if (!ownerUid) {
      throw new Error('Could not determine your account - please sign out and sign in again.');
    }

    let workerUid: string | null = null;
    setAddingWorker(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      workerUid = cred.user.uid;
      // Write the worker profile while we are (briefly) signed in as the worker,
      // so Firestore rules accept the self-create. ownerId comes from the auth
      // uid (user.uid), never from profile data that could be stale/undefined.
      await setDoc(doc(db, 'users', workerUid), {
        uid: workerUid,
        email: email.trim().toLowerCase(),
        displayName: name.trim(),
        role: 'worker',
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
      // Restore the owner session
      await signInWithEmailAndPassword(auth, creds.email, creds.password);
    } catch (err) {
      // Try to restore the owner session if we got switched mid-way
      if (workerUid && creds) {
        try {
          await signInWithEmailAndPassword(auth, creds.email, creds.password);
        } catch {
          /* ignore - the original error is more useful */
        }
      }
      throw toFriendlyError(err);
    } finally {
      setAddingWorker(false);
    }
  }

  async function changePassword(currentPassword: string, newPassword: string) {
    const current = auth.currentUser;
    if (!current || !current.email) throw new Error('Not signed in.');
    try {
      const cred = EmailAuthProvider.credential(current.email, currentPassword);
      await reauthenticateWithCredential(current, cred);
      await updatePassword(current, newPassword);
    } catch (err) {
      throw toFriendlyError(err);
    }
  }

  const value: AuthContextValue = {
    user,
    profile,
    loading,
    addingWorker,
    signUpOwner,
    signIn,
    signOut,
    addWorker,
    changePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}