import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { isBrowser } from '@/utils/clientUtils';

// Your Firebase configuration
// Replace these values with your actual Firebase config values
const firebaseConfig = {
    apiKey: "AIzaSyCdGL5rQrZX-uUg38Ua9P-VkhqaGuLwEfg",
    authDomain: "biohacker-b1c03.firebaseapp.com",
    projectId: "biohacker-b1c03",
    storageBucket: "biohacker-b1c03.appspot.com",
    messagingSenderId: "784255869093",
    appId: "1:784255869093:web:4bd1156441f4e6ec60ad4c",
    measurementId: "G-3EFHQTFCW7"
  };

// Initialize Firebase safely, with SSR support
let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;

// Check if we're in a browser environment
if (isBrowser()) {
  try {
    // Initialize Firebase only if not already initialized
    if (!getApps().length) {
      app = initializeApp(firebaseConfig);
      console.log('Firebase initialized successfully');
    } else {
      app = getApps()[0];
    }
    
    // Initialize services
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  } catch (error) {
    console.error('Error initializing Firebase:', error);
  }
} else {
  console.log('Skipping Firebase initialization on server side');
}

export { app, auth, db, storage }; 