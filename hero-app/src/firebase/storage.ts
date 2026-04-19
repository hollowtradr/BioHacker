import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from './config';
import { removeBackground } from '@/lib/selfieSegmentationBackgroundRemoval';
import { removeBackgroundSimple } from '@/lib/simpleBackgroundRemoval';
import { analyzePose, PoseLandmark } from '@/lib/pose';

// Helper to check if we're in development mode
const isDev = process.env.NODE_ENV === 'development';

// In-memory storage for development mode
const devMemoryStorage: Record<string, string> = {};

// For caching detected landmarks between upload and processing
const cachedLandmarks: Record<string, PoseLandmark[]> = {};

// Add metadata with CORS headers for Firebase Storage uploads
const getStorageMetadata = (contentType: string) => {
  return {
    contentType,
    customMetadata: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    },
    cacheControl: 'public, max-age=31536000' // Cache for 1 year
  };
};

export const uploadImage = async (file: File, userId: string): Promise<{ url: string | null, error: string | null }> => {
  // In development mode, always use simulated upload
  if (isDev) {
    console.log("Using development mode workaround for image upload");
    return simulateUpload(file, userId);
  }
  
  try {
    // Create a unique file path using userId and timestamp
    const filePath = `users/${userId}/images/${Date.now()}_${file.name}`;
    const storageRef = ref(storage, filePath);
    
    // Use the file's content type if available
    const contentType = file.type || 'image/jpeg';
    
    const metadata = getStorageMetadata(contentType);
    console.log("Uploading with metadata:", JSON.stringify(metadata));
    
    // Upload file to Firebase Storage with metadata
    // Use retry mechanism for reliability
    let attempts = 0;
    const maxAttempts = 3;
    let lastError: Error | null = null;
    
    while (attempts < maxAttempts) {
      try {
        console.log(`Upload attempt ${attempts + 1} of ${maxAttempts}`);
        const snapshot = await uploadBytes(storageRef, file, metadata);
    
    // Get download URL
        const downloadURL = await getDownloadURL(snapshot.ref);
        console.log("Upload successful, download URL:", downloadURL);
    
    return { url: downloadURL, error: null };
      } catch (error) {
        lastError = error as Error;
        console.error(`Upload attempt ${attempts + 1} failed:`, lastError);
        attempts++;
        
        // Short delay before retry
        if (attempts < maxAttempts) {
          const delay = 1000 * attempts; // Increasing delay for each retry
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // If we get here, all attempts failed
    console.error(`All ${maxAttempts} upload attempts failed`);
    return { url: null, error: lastError?.message || "Upload failed after multiple attempts" };
  } catch (error: unknown) {
    const storageError = error as Error;
    console.error("Upload error in uploadImage:", storageError);
    return { url: null, error: storageError.message };
  }
};

/**
 * Processes an image by removing its background
 * @param file Original image file
 * @param userId User ID for landmark caching
 * @returns A Promise that resolves to a new Blob with transparent background
 */
export const processImageWithBackgroundRemoval = async (file: File, userId: string): Promise<Blob> => {
  try {
    console.log('🎭 Processing image to remove background');
    
    // Create an image element from the file
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    
    // Load the image
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load image for background removal'));
      img.src = objectUrl;
    });
    
    // First detect pose landmarks
    console.log('👤 Detecting pose landmarks for background removal');
    const landmarks = await analyzePose(img);
    console.log('✅ Detected', landmarks.length, 'landmarks for background removal');
    
    // Cache landmarks for later use in Apex transformation
    const cacheKey = `user_${userId}_${Date.now()}`;
    cachedLandmarks[cacheKey] = landmarks;
    
    // Try MediaPipe first if available
    let backgroundRemovedDataUrl: string;
    try {
      if (typeof window !== 'undefined' && 'SelfieSegmentation' in window) {
        console.log('🧠 Using MediaPipe SelfieSegmentation for background removal');
        backgroundRemovedDataUrl = await removeBackground(img, landmarks);
      } else {
        throw new Error('MediaPipe not available');
      }
    } catch (error) {
      console.log('⚠️ MediaPipe failed, using simple background removal instead:', error);
      backgroundRemovedDataUrl = await removeBackgroundSimple(img, landmarks);
    }
    
    // Revoke the object URL to free memory
    URL.revokeObjectURL(objectUrl);
    
    // Convert data URL to Blob
    const response = await fetch(backgroundRemovedDataUrl);
    const processedBlob = await response.blob();
    
    console.log('✅ Background removal complete');
    return processedBlob;
  } catch (error) {
    console.error('❌ Background removal failed:', error);
    console.log('⚠️ Using original image as fallback');
    return file; // Return original file if processing fails
  }
};

/**
 * Uploads a user's image to Firebase Storage
 * First processes the image to remove background, then uploads
 */
export const uploadUserImage = async (userId: string, file: File): Promise<string> => {
  try {
    // Process the image to remove background
    const processedImage = await processImageWithBackgroundRemoval(file, userId);
    
    // In development mode, use data URL approach to avoid CORS issues with Firebase Storage
    if (isDev) {
      console.log('📌 DEVELOPMENT MODE: Using simulated storage for processed image');
      
      // Convert the processed image to a data URL for local development
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          console.log('✅ Created data URL from processed image, length:', dataUrl.length);
          
          // Store in the simulated storage
          const storageKey = `dev-storage-${userId}-${Date.now()}`;
          devMemoryStorage[storageKey] = dataUrl;
          
          resolve(dataUrl);
        };
        reader.onerror = () => {
          console.error('Failed to read processed image');
          reject(new Error('Failed to read processed image data'));
        };
        
        reader.readAsDataURL(processedImage);
      });
    }
    
    // For production: Upload to Firebase Storage
    console.log('🚀 PRODUCTION MODE: Uploading to Firebase Storage');
    
    // Get file extension
    const fileExtension = file.name.split('.').pop() || 'png';
    
    // Create a unique filename
    const filename = `user_${userId}_${Date.now()}.${fileExtension}`;
    
    // Use the imported storage instance directly
    const storageRef = ref(storage, `user_images/${userId}/${filename}`);
    
    // Create metadata with CORS headers and cache control
    const metadata = {
      contentType: processedImage.type || 'image/png',
      customMetadata: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      },
      cacheControl: 'public, max-age=31536000' // Cache for 1 year
    };
    
    console.log("Uploading with metadata:", JSON.stringify(metadata));
    
    // Implement retry logic for reliability
    let attempts = 0;
    const maxAttempts = 3;
    let lastError: Error | unknown = null;
    
    while (attempts < maxAttempts) {
      try {
        console.log(`Upload attempt ${attempts + 1} of ${maxAttempts}`);
    
        // Upload the processed image
        const snapshot = await uploadBytes(storageRef, processedImage, metadata);
    
        // Get the download URL
        const downloadURL = await getDownloadURL(snapshot.ref);
        console.log('✅ Image uploaded to Firebase Storage:', downloadURL);
        
    return downloadURL;
      } catch (error) {
        lastError = error;
        console.error(`Upload attempt ${attempts + 1} failed:`, error);
        attempts++;
        
        // If we're still going to retry, add a delay
        if (attempts < maxAttempts) {
          const delay = 1000 * attempts; // Increasing delay for each retry
          console.log(`Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    // If all upload attempts fail, we'll try to use a data URL approach as fallback
    console.error('All upload attempts failed, falling back to data URL approach');
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        console.log('Created fallback data URL, length:', dataUrl.length);
        resolve(dataUrl);
      };
      reader.onerror = () => {
        reject(new Error(`Failed to upload image: ${getErrorMessage(lastError)}`));
      };
      reader.readAsDataURL(processedImage);
    });
  } catch (error) {
    console.error('Error uploading image:', error);
    throw new Error('Failed to upload image');
  }
};

// Function to extract error message safely
const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return String(error);
};

/**
 * Get the latest cached landmarks for a user
 * @param userId User ID to look up landmarks for
 * @returns The most recent landmark data or null if none exists
 */
export const getLatestCachedLandmarks = (userId: string): PoseLandmark[] | null => {
  // Find the most recent landmarks for this user
  const userLandmarkKeys = Object.keys(cachedLandmarks)
    .filter(key => key.startsWith(`user_${userId}_`))
    .sort((a, b) => {
      // Extract timestamps from keys
      const timeA = parseInt(a.split('_')[2]);
      const timeB = parseInt(b.split('_')[2]);
      return timeB - timeA; // Sort in descending order (newest first)
    });
  
  // Return the most recent landmarks or null if none exist
  if (userLandmarkKeys.length > 0) {
    return cachedLandmarks[userLandmarkKeys[0]];
  }
  
  return null;
};

export const deleteImage = async (imageUrl: string): Promise<{ success: boolean, error: string | null }> => {
  // In development mode, just return success
  if (isDev) {
    console.log("Development mode: simulating successful image deletion");
    // Also remove from localStorage if it's a data URL from simulation
    if (imageUrl.startsWith('data:')) {
      try {
        // Find the storage key for this data URL (if any)
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith('dev-storage-') && localStorage.getItem(key) === imageUrl) {
            localStorage.removeItem(key);
            break;
          }
        }
      } catch (e) {
        console.warn("Local storage cleanup failed:", e);
      }
    }
    return { success: true, error: null };
  }
  
  // For data URLs, just return success (no need to delete from storage)
  if (imageUrl.startsWith('data:')) {
    console.log("Data URL detected, no need to delete from storage");
    return { success: true, error: null };
  }
  
  try {
    // For Firebase Storage URLs, extract the path
    // The URL format is like: https://firebasestorage.googleapis.com/v0/b/BUCKET/o/PATH?token=TOKEN
    const url = new URL(imageUrl);
    const path = decodeURIComponent(url.pathname.split('/o/')[1]?.split('?')[0]);
    
    if (!path) {
      return { success: false, error: "Invalid storage URL format" };
    }
    
    // Create a reference and delete
    const storageRef = ref(storage, path);
    await deleteObject(storageRef);
    
    return { success: true, error: null };
  } catch (error: unknown) {
    const storageError = error as Error;
    console.error("Error in deleteImage:", storageError);
    return { success: false, error: storageError.message };
  }
};

// Function to simulate upload for development testing
export const simulateUpload = (file: File, userId: string): Promise<{ url: string | null, error: string | null }> => {
  return new Promise((resolve) => {
    console.log('Simulating upload with actual file data, file type:', file.type);
    
    // Convert file to data URL
    const reader = new FileReader();
    reader.onloadend = () => {
      // Get data URL result from FileReader
      const dataUrl = reader.result as string;
      console.log('Successfully converted file to data URL, length:', dataUrl.length);
      
      // Create a fake storage key for in-memory storage
      const storageKey = `dev-storage-${userId}-${Date.now()}`;
      
      // Store in memory
      devMemoryStorage[storageKey] = dataUrl;
        
      // Return the data URL as the "uploaded" image URL
        resolve({ url: dataUrl, error: null });
    };
    
    reader.onerror = (error) => {
      console.error("Error reading file during simulated upload:", error);
      resolve({ url: null, error: "Failed to read file" });
    };
    
    // Start reading the file as data URL
    reader.readAsDataURL(file);
  });
}; 