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
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, deleteDoc } from 'firebase/firestore';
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
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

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
              email: currentUser.email || '',
              displayName: currentUser.displayName || 'Labs Explorer',
              photoURL: currentUser.photoURL || '',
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
      const updates: any = {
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
    const path = `users/${user.uid}/files/${file.id}`;
    try {
      const fileDocRef = doc(db, 'users', user.uid, 'files', file.id);
      await setDoc(
        fileDocRef,
        {
          id: file.id,
          name: file.name,
          extension: file.extension,
          size: file.size,
          content: file.content,
          folderId,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteFileFromCloud = async (fileId: string) => {
    if (!user) return;
    const path = `users/${user.uid}/files/${fileId}`;
    try {
      const fileDocRef = doc(db, 'users', user.uid, 'files', fileId);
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
      const snap = await getDocs(filesColRef);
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
