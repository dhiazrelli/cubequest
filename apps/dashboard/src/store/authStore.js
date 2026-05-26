import { create } from 'zustand';
import { auth } from '../config/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';

const useAuthStore = create((set) => ({
  user: null,
  loading: true,
  error: null,

  // Initialize auth listener
  init: () => {
    try {
      onAuthStateChanged(auth, (user) => {
        set({
          user: user ? { uid: user.uid, email: user.email, name: user.displayName } : null,
          loading: false,
        });
      });
    } catch (e) {
      // Firebase not configured — use dev mode
      set({
        user: { uid: 'dev-user', email: 'dev@cubequest.local', name: 'Dev Teacher' },
        loading: false,
      });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  register: async (email, password, name) => {
    set({ loading: true, error: null });
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      set({
        user: { uid: cred.user.uid, email: cred.user.email, name },
        loading: false,
      });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  logout: async () => {
    try {
      await signOut(auth);
    } catch (e) {
      // Dev mode
    }
    set({ user: null });
  },

  // Dev login bypass
  devLogin: () => {
    set({
      user: { uid: 'dev-user', email: 'dev@cubequest.local', name: 'Dev Teacher' },
      loading: false,
    });
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
