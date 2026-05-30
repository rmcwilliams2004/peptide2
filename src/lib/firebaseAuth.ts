import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export let isMockAuth = false;
let app: any = null;
export let auth: any = null;
export let db: any = null;

// Determine if Firebase configuration is missing, empty, or contains mock placeholder values
const configAny = firebaseConfig as any;
const isConfigInvalid = 
  !configAny || 
  typeof configAny !== 'object' ||
  !configAny.apiKey || 
  configAny.apiKey.trim() === "" || 
  configAny.apiKey.includes("YOUR_") ||
  Object.keys(configAny).length === 0;

if (isConfigInvalid) {
  isMockAuth = true;
  console.warn("[Firebase Guard] Empty or placeholder API key detected. Activating offline Mock Guest Researcher mode.");
} else {
  try {
    app = getApps().length === 0 ? initializeApp(configAny) : getApp();
    auth = getAuth(app);
    db = configAny.firestoreDatabaseId ? getFirestore(app, configAny.firestoreDatabaseId) : getFirestore(app);
  } catch (error: any) {
    console.error("[Firebase Guard] Initialization exception bypassed:", error.message || error);
    isMockAuth = true;
  }
}

const provider = new GoogleAuthProvider();
// Request Workspace Drive permissions
provider.addScope('https://www.googleapis.com/auth/drive');

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedUser: User | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  if (isMockAuth) {
    const guestUser = {
      uid: 'guest-researcher-uid',
      email: 'guest@aurapeptide.research',
      displayName: 'Guest Researcher',
      photoURL: null,
      emailVerified: true
    } as unknown as User;
    
    // Automatically log into guest session asynchronously to match standard patterns
    const timer = setTimeout(() => {
      cachedUser = guestUser;
      cachedAccessToken = 'mock-access-token-12345';
      if (onAuthSuccess) {
        onAuthSuccess(guestUser, 'mock-access-token-12345');
      }
    }, 150);
    
    return () => clearTimeout(timer);
  }

  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      cachedUser = user;
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      cachedUser = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  if (isMockAuth) {
    const guestUser = {
      uid: 'guest-researcher-uid',
      email: 'guest@aurapeptide.research',
      displayName: 'Guest Researcher',
      photoURL: null,
      emailVerified: true
    } as unknown as User;
    cachedAccessToken = 'mock-access-token-12345';
    cachedUser = guestUser;
    return { user: guestUser, accessToken: cachedAccessToken };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google OAuth access token.');
    }
    cachedAccessToken = credential.accessToken;
    cachedUser = result.user;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign-in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const googleSignOut = async () => {
  if (isMockAuth) {
    cachedAccessToken = null;
    cachedUser = null;
    return;
  }
  await auth.signOut();
  cachedAccessToken = null;
  cachedUser = null;
};
