import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
} from './config';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  deleteDoc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { FileItem } from '../utils/fileSystem';

export interface UserProfileData {
  id: string;
  email: string;
  displayName: string;
  photoURL: string;
  wallpaperId?: string;
  volume?: number;
  soundEnabled?: boolean;
}

export interface KeepNoteItem {
  id: string;
  title: string;
  content: string;
  color: string;
  pinned: boolean;
  updatedAt?: string;
}

interface FirebaseContextType {
  user: User | null;
  loading: boolean;
  profile: UserProfileData | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserPreferences: (prefs: { wallpaperId?: string; volume?: number; soundEnabled?: boolean }) => Promise<void>;
  syncFileToCloud: (file: FileItem, folderId?: string) => Promise<void>;
  deleteFileFromCloud: (fileId: string) => Promise<void>;
  fetchCloudFiles: () => Promise<FileItem[]>;
  fetchNotes: () => Promise<KeepNoteItem[]>;
  saveNote: (note: KeepNoteItem) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `item_${Date.now()}`;
}

export const FirebaseProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<UserProfileData | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const userDocRef = doc(db, 'users', currentUser.uid);
        try {
          const snapshot = await getDoc(userDocRef);
          if (snapshot.exists()) {
            setProfile(snapshot.data() as UserProfileData);
          } else {
            const initialProfile: UserProfileData = {
              id: currentUser.uid,
              email: (currentUser.email || '').slice(0, 256),
              displayName: (currentUser.displayName || 'Labs Explorer').slice(0, 120),
              photoURL: (currentUser.photoURL || '').slice(0, 1024),
              wallpaperId: 'cyber-grid',
              volume: 0.8,
              soundEnabled: true,
            };
            await setDoc(userDocRef, {
              ...initialProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setProfile(initialProfile);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        console.error('Google Sign In error:', err);
        throw err;
      }
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateUserPreferences = async (prefs: {
    wallpaperId?: string;
    volume?: number;
    soundEnabled?: boolean;
  }) => {
    if (!user) return;
    const path = `users/${user.uid}`;
    try {
      const userDocRef = doc(db, 'users', user.uid);
      const updates: Record<string, unknown> = {
        ...prefs,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(userDocRef, updates);
      setProfile((prev) => (prev ? { ...prev, ...prefs } : null));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const syncFileToCloud = async (file: FileItem, folderId: string = 'root') => {
    if (!user) return;
    const safeId = sanitizeDocId(file.id);
    const path = `users/${user.uid}/files/${safeId}`;
    try {
      const fileDocRef = doc(db, 'users', user.uid, 'files', safeId);
      const existingSnap = await getDoc(fileDocRef);
      const safeName = (file.name || 'Untitled').slice(0, 256);
      const safeExt = (file.extension || 'txt').slice(0, 32);
      const safeSize = (file.size || '1.0 KB').slice(0, 64);
      const safeContent = (file.content || '').slice(0, 524288);
      const safeFolder = (folderId || 'root').slice(0, 128);

      if (existingSnap.exists()) {
        await updateDoc(fileDocRef, {
          name: safeName,
          extension: safeExt,
          size: safeSize,
          content: safeContent,
          folderId: safeFolder,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(fileDocRef, {
          id: safeId,
          name: safeName,
          extension: safeExt,
          size: safeSize,
          content: safeContent,
          folderId: safeFolder,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteFileFromCloud = async (fileId: string) => {
    if (!user) return;
    const safeId = sanitizeDocId(fileId);
    const path = `users/${user.uid}/files/${safeId}`;
    try {
      const fileDocRef = doc(db, 'users', user.uid, 'files', safeId);
      await deleteDoc(fileDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const fetchCloudFiles = async (): Promise<FileItem[]> => {
    if (!user) return [];
    const path = `users/${user.uid}/files`;
    try {
      const filesColRef = collection(db, 'users', user.uid, 'files');
      const q = query(filesColRef, where('ownerId', '==', user.uid), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id,
          name: data.name,
          type: 'file',
          extension: data.extension,
          size: data.size || '1.0 KB',
          modified: 'Cloud Synced',
          content: data.content || '',
        } as FileItem;
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
      return [];
    }
  };

  const fetchNotes = async (): Promise<KeepNoteItem[]> => {
    if (!user) return [];
    const path = `users/${user.uid}/notes`;
    try {
      const notesColRef = collection(db, 'users', user.uid, 'notes');
      const q = query(notesColRef, where('ownerId', '==', user.uid), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id,
          title: data.title || '',
          content: data.content || '',
          color: data.color || 'slate',
          pinned: Boolean(data.pinned),
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : undefined,
        };
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
      return [];
    }
  };

  const saveNote = async (note: KeepNoteItem) => {
    if (!user) return;
    const safeId = sanitizeDocId(note.id);
    const path = `users/${user.uid}/notes/${safeId}`;
    try {
      const noteDocRef = doc(db, 'users', user.uid, 'notes', safeId);
      const existingSnap = await getDoc(noteDocRef);
      const safeTitle = (note.title || '').slice(0, 256);
      const safeContent = (note.content || '').slice(0, 32768);
      const safeColor = (note.color || 'slate').slice(0, 32);

      if (existingSnap.exists()) {
        await updateDoc(noteDocRef, {
          title: safeTitle,
          content: safeContent,
          color: safeColor,
          pinned: Boolean(note.pinned),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(noteDocRef, {
          id: safeId,
          title: safeTitle,
          content: safeContent,
          color: safeColor,
          pinned: Boolean(note.pinned),
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteNote = async (noteId: string) => {
    if (!user) return;
    const safeId = sanitizeDocId(noteId);
    const path = `users/${user.uid}/notes/${safeId}`;
    try {
      const noteDocRef = doc(db, 'users', user.uid, 'notes', safeId);
      await deleteDoc(noteDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        loading,
        profile,
        signInWithGoogle,
        logout,
        updateUserPreferences,
        syncFileToCloud,
        deleteFileFromCloud,
        fetchCloudFiles,
        fetchNotes,
        saveNote,
        deleteNote,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export const useFirebase = (): FirebaseContextType => {
  const context = useContext(FirebaseContext);
  if (!context) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
};
