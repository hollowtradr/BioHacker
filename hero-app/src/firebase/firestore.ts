import { 
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  Timestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from './config';

// Helper to check if we're in development mode
const isDev = process.env.NODE_ENV === 'development';

// Define a more specific type for our dev storage
interface DevUserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  createdAt: Date;
  lastLogin: Date;
  lastUploadedImage?: string;
  latestImageUrl?: string;
  lastUploadAt?: Date;
  capabilities?: Record<string, string>;
  [key: string]: unknown; // Allow additional properties with unknown type
}

// In-memory storage for development mode
const devMemoryStorage: {
  users: Record<string, DevUserProfile>;
  apex_scores: Record<string, ApexScore>;
} = {
  users: {},
  apex_scores: {}
};

// User types
export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  createdAt: Date | Timestamp;
  lastLogin: Date | Timestamp;
  lastUploadedImage?: string;
  latestImageUrl?: string;
  lastUploadAt?: Date | Timestamp;
}

// Apex score types
export interface ApexScore {
  uid: string;
  imageUrl: string;
  compositeScore: number;
  aestheticScore: number;
  performanceScore: number;
  predictedFeats: {
    run5k: string;
    deadlift: string;
    lifespanGain: string;
  };
  proportions: {
    current: {
      shoulderToHipRatio: number;
      shoulderWidth: number;
      hipWidth: number;
    };
    ideal: {
      shoulderToHipRatio: number;
      shoulderSymmetry: number;
      hipSymmetry: number;
      kneeSymmetry: number;
    };
    improvementAreas: string[];
  };
  createdAt: Date | Timestamp;
}

// User collection operations
export const createUserProfile = async (user: { uid: string, email: string, displayName?: string, photoURL?: string }): Promise<void> => {
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
  const userData: UserProfile = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
    createdAt: new Date(),
        lastLogin: new Date(),
      };
      
      await setDoc(userRef, userData);
      console.log('User profile created');
    } else {
      // Update lastLogin
      await setDoc(userRef, { lastLogin: new Date() }, { merge: true });
      console.log('User profile updated');
    }
  } catch (error) {
    console.error('Error creating user profile:', error);
    throw error;
  }
};

// Development mode mock user creation with a valid photo URL
const createDevUser = (uid: string): DevUserProfile => {
  // Placeholder images
  const placeholderImages = [
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?q=80&w=1000&auto=format&fit=crop'
  ];
  
  // Get a random placeholder image
  const randomIndex = Math.floor(Math.random() * placeholderImages.length);
  const photoURL = placeholderImages[randomIndex];
  
  return {
    uid,
    email: 'dev@example.com',
    displayName: 'Development User',
    photoURL,
    lastUploadedImage: photoURL,
    latestImageUrl: photoURL,
    lastUploadAt: new Date(),
    createdAt: new Date(),
    lastLogin: new Date()
  };
};

// In the getUserProfile function, update the development mode user creation:
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  // In development mode, check in-memory storage first
  if (isDev) {
    if (!devMemoryStorage.users) {
      devMemoryStorage.users = {};
    }
    
    // If user doesn't exist in memory storage, create one with defaults
    if (!devMemoryStorage.users[uid]) {
      console.log('Development mode: creating new dev user');
      devMemoryStorage.users[uid] = createDevUser(uid);
      }
    
    console.log('Development mode: returning user profile from memory storage');
    return devMemoryStorage.users[uid] as UserProfile;
  }

  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    
    if (userSnap.exists()) {
      return userSnap.data() as UserProfile;
    }
    
    return null;
  } catch (error) {
    console.error('Error getting user profile:', error);
    throw error;
  }
};

export const updateUserProfile = async (uid: string, data: Partial<UserProfile>): Promise<void> => {
  try {
    const userRef = doc(db, 'users', uid);
    await setDoc(userRef, data, { merge: true });
    console.log('User profile updated');
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
};

// Save the user's image URL to their profile - ensure it actually updates photoURL
export const saveUserImageURL = async (uid: string, url: string): Promise<{ success: boolean, error: string | null }> => {
  // In development mode, use in-memory storage
  if (isDev) {
    console.log('Development mode: simulating successful image URL save');
    // Store in memory database
    if (!devMemoryStorage.users) {
      devMemoryStorage.users = {};
    }
    
    if (!devMemoryStorage.users[uid]) {
      // Create a new dev user with the image URL
      devMemoryStorage.users[uid] = createDevUser(uid);
    }
    
    // Update the user profile in memory with the image URL
    devMemoryStorage.users[uid].photoURL = url;
    devMemoryStorage.users[uid].lastUploadedImage = url;
    devMemoryStorage.users[uid].latestImageUrl = url;
    devMemoryStorage.users[uid].lastUploadAt = new Date();
    
    // Log the actual URL for debugging
    console.log('Development mode: updated user profile with image URL:', url);
    console.log('Development mode: user profile now has photoURL:', devMemoryStorage.users[uid].photoURL);
    
      return { success: true, error: null };
  }

  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      photoURL: url,
      lastUploadedImage: url,
      latestImageUrl: url,
      lastUploadAt: new Date()
    });
    return { success: true, error: null };
  } catch (error: unknown) {
    console.error('Error saving user image URL:', error);
    const firestoreError = error as Error;
    return { success: false, error: firestoreError.message };
  }
};

// Apex score collection operations
export const saveApexScore = async (
  params: {
    userId: string,
    imageUrl: string,
    aestheticScore: number,
    performanceScore: number,
    compositeScore: number,
    predictedFeats: {
      run5k: string,
      deadlift: string,
      lifespanGain: string
    },
    proportions?: {
      current: {
        shoulderToHipRatio: number;
        shoulderWidth: number;
        hipWidth: number;
      };
      ideal: {
        shoulderToHipRatio: number;
        shoulderSymmetry: number;
        hipSymmetry: number;
        kneeSymmetry: number;
      };
      improvementAreas: string[];
    }
  }
): Promise<{ success: boolean, error: string | null }> => {
  // In development mode, simulate successful save
  if (isDev) {
    console.log('Development mode: simulating successful score save');
    
    // Use provided proportions or create default ones if not provided
    const proportions = params.proportions || {
      current: {
        shoulderToHipRatio: 1.5,
        shoulderWidth: 1.0,
        hipWidth: 0.7
      },
      ideal: {
        shoulderToHipRatio: 1.618, // Golden ratio
        shoulderSymmetry: 1.0,
        hipSymmetry: 1.0,
        kneeSymmetry: 1.0
      },
      improvementAreas: ['posture', 'shoulder development']
    };
    
    // Create a score object and save to in-memory storage
      const scoreData: ApexScore = {
      uid: params.userId,
      imageUrl: params.imageUrl,
      compositeScore: params.compositeScore,
      aestheticScore: params.aestheticScore,
      performanceScore: params.performanceScore,
      predictedFeats: params.predictedFeats,
      proportions: proportions,
      createdAt: new Date()
    };
    
    // Store in the in-memory database
    const scoreId = `dev-score-${Date.now()}`;
    devMemoryStorage.apex_scores[scoreId] = scoreData;
    
    // Also update the user profile with the image URL
    if (devMemoryStorage.users[params.userId]) {
      devMemoryStorage.users[params.userId].lastUploadedImage = params.imageUrl;
      devMemoryStorage.users[params.userId].latestImageUrl = params.imageUrl;
    }
    
    return { success: true, error: null };
  }

  try {
    const scoreRef = doc(collection(db, 'apex_scores'));
    
    // Use provided proportions or create default ones if not provided
    const proportions = params.proportions || {
      current: {
        shoulderToHipRatio: 1.5,
        shoulderWidth: 1.0,
        hipWidth: 0.7
      },
      ideal: {
        shoulderToHipRatio: 1.618, // Golden ratio
        shoulderSymmetry: 1.0,
        hipSymmetry: 1.0,
        kneeSymmetry: 1.0
      },
      improvementAreas: ['posture', 'shoulder development']
    };
    
    const scoreData: ApexScore = {
      uid: params.userId,
      imageUrl: params.imageUrl,
      compositeScore: params.compositeScore,
      aestheticScore: params.aestheticScore,
      performanceScore: params.performanceScore,
      predictedFeats: params.predictedFeats,
      proportions: proportions,
      createdAt: new Date()
    };
    
    await setDoc(scoreRef, scoreData);
    console.log('Apex score saved');
    
    // Update user profile with latest image
    await updateUserProfile(params.userId, { 
      lastUploadedImage: params.imageUrl,
      latestImageUrl: params.imageUrl 
    });
    
    return { success: true, error: null };
  } catch (error: unknown) {
    console.error('Error saving apex score:', error);
    const firestoreError = error as Error;
    return { success: false, error: firestoreError.message };
  }
};

// Fix the sort function to better type the Timestamp handling
const sortByCreatedAt = (a: ApexScore, b: ApexScore): number => {
  // Get timestamp in milliseconds
  const getTimeMs = (item: ApexScore): number => {
    if (item.createdAt instanceof Date) {
      return item.createdAt.getTime();
    }
    
    // Handle Firestore Timestamp
    if (typeof item.createdAt === 'object' && 'toMillis' in item.createdAt) {
      return item.createdAt.toMillis();
  }
    
    return 0;
  };
  
  return getTimeMs(b) - getTimeMs(a);
};

export const getApexScores = async (uid: string): Promise<ApexScore | null> => {
  // In development mode, return from in-memory storage if available
  if (isDev) {
    // Look for the latest score from this user in our in-memory storage
    const userScores = Object.values(devMemoryStorage.apex_scores)
      .filter(score => score.uid === uid)
      .sort(sortByCreatedAt);
    
    if (userScores.length > 0) {
      console.log('Development mode: returning apex score from memory storage');
      return userScores[0];
    }
    
    // If no scores exist yet, create a mock score with realistic values
    console.log('Development mode: creating mock apex score');
    const mockScore: ApexScore = {
      uid,
      imageUrl: devMemoryStorage.users[uid]?.photoURL || '',
      compositeScore: 87,
      aestheticScore: 83,
      performanceScore: 94,
      predictedFeats: {
        run5k: '21:29',
        deadlift: '1.9x BW',
        lifespanGain: '+7.0 years'
      },
      proportions: {
        current: {
          shoulderToHipRatio: 1.50,
          shoulderWidth: 1.0,  // Normalized value (1.0 = 100%)
          hipWidth: 0.67       // Normalized value (0.67 = 67% of shoulder width)
        },
        ideal: {
          shoulderToHipRatio: 1.62, // Close to golden ratio
          shoulderSymmetry: 0.98,   // Almost perfect symmetry
          hipSymmetry: 0.95,
          kneeSymmetry: 0.97
        },
        improvementAreas: [
          'Shoulder development to achieve golden ratio (1.618)',
          'Improve posture alignment',
          'Develop core strength for better stability'
        ]
      },
      createdAt: new Date()
    };
    
    // Store it for future calls
    const scoreId = `dev-score-${Date.now()}`;
    devMemoryStorage.apex_scores[scoreId] = mockScore;
    
    return mockScore;
  }
  
  // Real production code
  try {
    const scoresQuery = query(
      collection(db, 'apex_scores'), 
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    
    const querySnapshot = await getDocs(scoresQuery);
    
    if (querySnapshot.empty) {
      return null;
    }
    
    return querySnapshot.docs[0].data() as ApexScore;
  } catch (error) {
    console.error('Error getting apex scores:', error);
    throw error;
  }
};

// Update user capabilities
export const updateUserCapabilities = async (uid: string, capabilities: Record<string, string>): Promise<{ success: boolean, error: string | null }> => {
  try {
    // In development mode, use in-memory storage
    if (isDev) {
      console.log('Development mode: simulating successful capabilities update');
      
      // Create user if not exists
      if (!devMemoryStorage.users[uid]) {
        devMemoryStorage.users[uid] = createDevUser(uid);
      }
      
      // Update with new capabilities
      devMemoryStorage.users[uid].capabilities = capabilities;
      
      return { success: true, error: null };
    }
    
    if (!db) {
      return { success: false, error: 'Firestore not initialized' };
    }
    
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, { capabilities });
    return { success: true, error: null };
  } catch (error: unknown) {
    console.error('Error updating user capabilities:', error);
    const firestoreError = error as Error;
    return { success: false, error: firestoreError.message };
  }
};

// Get latest Hero score instead of Apex score
export const getLatestHeroScore = async (uid: string): Promise<any> => {
  try {
    // In development mode, return mock data
    if (isDev) {
      console.log('Development mode: returning mock Hero score data');
      
      // Generate mock hero score 
      return {
        uid,
        compositeScore: Math.floor(Math.random() * 15) + 75, // 75-90
        aestheticScore: Math.floor(Math.random() * 15) + 70, // 70-85
        performanceScore: Math.floor(Math.random() * 15) + 75, // 75-90
        archetype: ['Warrior', 'Athlete', 'Endurance', 'Aesthetic', 'Tactician'][Math.floor(Math.random() * 5)],
        predictedFeats: {
          run5k: `${Math.floor(20 + Math.random() * 5)}:${Math.floor(Math.random() * 60).toString().padStart(2, '0')}`,
          deadlift: `${(1 + Math.random() * 0.8).toFixed(1)}x BW`,
          lifespanGain: `+${(3 + Math.random() * 4).toFixed(1)} years`
        },
        createdAt: new Date().toISOString()
      };
    }
    
    if (!db) {
      throw new Error('Firestore not initialized');
    }
    
    // In production, query Firestore
    const scoresRef = collection(db, 'hero_scores');
    const q = query(
      scoresRef,
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      // No scores yet, generate a placeholder score
      return {
        uid,
        compositeScore: 75, 
        aestheticScore: 73,
        performanceScore: 77,
        archetype: 'Warrior',
        predictedFeats: {
          run5k: '24:30',
          deadlift: '1.2x BW',
          lifespanGain: '+3.5 years'
        },
        createdAt: new Date().toISOString()
      };
    }
    
    return snapshot.docs[0].data();
  } catch (error) {
    console.error('Error getting latest Hero score:', error);
    throw error;
  }
};

// Add the updateUserVitals function
export const updateUserVitals = async (uid: string, vitalsData: Record<string, string>): Promise<{ success: boolean, error: string | null }> => {
  // In development mode, use in-memory storage
  if (isDev) {
    console.log('Development mode: updating user vitals');
    
    if (!devMemoryStorage.users) {
      devMemoryStorage.users = {};
    }
    
    if (!devMemoryStorage.users[uid]) {
      devMemoryStorage.users[uid] = createDevUser(uid);
    }
    
    // Update the user profile with vitals data
    Object.keys(vitalsData).forEach(key => {
      devMemoryStorage.users[uid][key] = vitalsData[key];
    });
    
    return { success: true, error: null };
  }
  
  try {
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, vitalsData);
    return { success: true, error: null };
  } catch (error: unknown) {
    console.error('Error updating user vitals:', error);
    const firestoreError = error as Error;
    return { success: false, error: firestoreError.message };
  }
}; 