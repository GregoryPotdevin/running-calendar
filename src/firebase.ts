import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

/** `VITE_USE_EMULATORS=1` : branche l'app sur les émulateurs locaux (npm run emulators). */
export const useEmulators = import.meta.env.VITE_USE_EMULATORS === '1';

export const firebaseConfigured = useEmulators || Boolean(config.apiKey && config.projectId);

export const app = initializeApp(
  useEmulators ? { apiKey: 'demo', projectId: 'demo-allure', authDomain: 'localhost', appId: 'demo' } : firebaseConfigured ? config : { apiKey: 'missing', projectId: 'missing', appId: 'missing' }
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Cache hors-ligne : l'app reste consultable sans réseau (au bord d'une course…)
export const db = initializeFirestore(app, {
  localCache: useEmulators ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export const DEFAULT_GROUP_ID = import.meta.env.VITE_DEFAULT_GROUP_ID || 'ml-athle-78';
