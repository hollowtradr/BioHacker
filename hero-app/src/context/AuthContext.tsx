'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { 
  User, 
  onAuthStateChanged,
  signOut as firebaseSignOut,
  Auth,
} from 'firebase/auth'
import { useRouter } from 'next/navigation'

// Don't import Firebase on server side
// We'll initialize conditionally in useEffect

interface AuthContextType {
  user: User | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Development mode mock user
const DEV_USER = {
  uid: 'dev-user-123',
  email: 'dev@example.com',
  displayName: 'Development User',
  photoURL: null,
  emailVerified: true,
} as User;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const [initialized, setInitialized] = useState(false)
  const [storageAvailable, setStorageAvailable] = useState<boolean | null>(null)
  const [auth, setAuth] = useState<Auth | null>(null)

  // Initialize auth on client side
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    
    // Dynamically import Firebase only on client side
    const initializeAuth = async () => {
      try {
        // Dynamic import to avoid server-side issues
        const firebaseConfigModule = await import('@/firebase/config');
        // Type assertion for the Auth type
        const firebaseAuth = firebaseConfigModule.auth as Auth;
        setAuth(firebaseAuth);
      } catch (error) {
        console.error('Error initializing Firebase Auth:', error);
        
        // If in development, provide fallback
        if (process.env.NODE_ENV === 'development') {
          console.log('Using mock auth in development');
          setUser(DEV_USER);
          setLoading(false);
        }
      }
    };
    
    initializeAuth();
  }, []);

  // Check if running on client side and if localStorage is available
  useEffect(() => {
    if (typeof window === 'undefined') {
      // Skip on server side
      return;
    }
    
    try {
      localStorage.setItem('test', 'test')
      localStorage.removeItem('test')
      setStorageAvailable(true)
    } catch (error) {
      console.log('localStorage not available:', error)
      setStorageAvailable(false)
    }
    
    setInitialized(true)
  }, [])

  useEffect(() => {
    // Skip if not yet initialized or on server side
    if (!initialized || typeof window === 'undefined' || !auth) {
      return () => {};
    }

    // Use development mock user if needed
    if (storageAvailable === false && process.env.NODE_ENV === 'development') {
      console.log('Using development mock user')
      setUser(DEV_USER)
      setLoading(false)
      return () => {};
    }

    console.log('Setting up auth state listener');
    const unsubscribe = onAuthStateChanged(auth, (authUser) => {
      setUser(authUser)
      setLoading(false)
    }, (error) => {
      console.error('Auth state error:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [storageAvailable, initialized, auth])

  const signOut = async () => {
    try {
      if (storageAvailable === false && process.env.NODE_ENV === 'development') {
        // In development with no localStorage, just redirect without actual signout
        setUser(null)
        router.push('/')
        return
      }
      
      if (auth) {
        await firebaseSignOut(auth)
        router.push('/')
      }
    } catch (error) {
      console.error('Error signing out: ', error)
    }
  }

  // IMPORTANT: Never render different content on server vs client
  // Instead, provide the loading state to consumers who can handle it appropriately
  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
} 