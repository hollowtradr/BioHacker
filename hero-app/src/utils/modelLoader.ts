/**
 * Model loader for MediaPipe SelfieSegmentation 
 */

// Import mediapipe only on client side
// MediaPipe uses a global variable pattern rather than ES modules
if (typeof window !== 'undefined') {
  import('@mediapipe/selfie_segmentation');
}

// Safe access to global SelfieSegmentation
const getSelfieSegmentationClass = () => {
  if (typeof window === 'undefined') {
    return null; // Not available on server
  }
  // @ts-expect-error - TypeScript doesn't know about the global SelfieSegmentation
  return window.SelfieSegmentation || null;
};

// Define types for SelfieSegmentation results
interface SegmentationResults {
  segmentationMask: ImageBitmap;
  image: ImageBitmap;
}

// Define types for SelfieSegmentation
interface SegmentationModel {
  setOptions(options: { modelSelection: number }): void;
  initialize(): Promise<void>;
  onResults(callback: (results: SegmentationResults) => void): void;
  send(data: { image: HTMLImageElement }): void;
  close(): void;
}

// Track model loading state
let modelLoaded = false;
let isLoading = false;
let modelLoadError: Error | null = null;
let selfieSegmentationModel: SegmentationModel | null = null;

/**
 * Preloads the SelfieSegmentation model for faster inference later
 * This can be called during app initialization or during idle time
 */
export const preloadSelfieSegmentationModel = async (): Promise<boolean> => {
  // Skip on server
  if (typeof window === 'undefined') {
    return false;
  }
  
  // Don't load if already loaded or loading
  if (modelLoaded || isLoading) {
    return modelLoaded;
  }
  
  isLoading = true;
  modelLoadError = null;
  
  try {
    console.log('🔄 PRE-LOADING SELFIE-SEGMENTATION MODEL: This will improve background removal performance');
    
    // Check if SelfieSegmentation class is available
    const SelfieSegmentation = getSelfieSegmentationClass();
    if (!SelfieSegmentation) {
      throw new Error('SelfieSegmentation is not available. Make sure the script is loaded.');
    }
    
    // Create a new SelfieSegmentation instance
    selfieSegmentationModel = new SelfieSegmentation({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
    }) as SegmentationModel;
    
    // Configure for higher quality
    selfieSegmentationModel.setOptions({
      modelSelection: 1, // Use the general landscape model (1) rather than default (0)
    });
    
    // Initialize the model
    await selfieSegmentationModel.initialize();
    
    modelLoaded = true;
    console.log('✅ SELFIE-SEGMENTATION MODEL PRE-LOADED SUCCESSFULLY');
    return true;
  } catch (error) {
    console.error('❌ ERROR PRE-LOADING SELFIE-SEGMENTATION MODEL:', error);
    modelLoadError = error as Error;
    return false;
  } finally {
    isLoading = false;
  }
};

/**
 * Gets the current SelfieSegmentation model or loads it if not already loaded
 */
export const getSelfieSegmentationModel = async (): Promise<SegmentationModel> => {
  // Skip on server
  if (typeof window === 'undefined') {
    throw new Error('SelfieSegmentation cannot be used on the server');
  }
  
  if (modelLoaded && selfieSegmentationModel) {
    return selfieSegmentationModel;
  }
  
  // Try to load the model
  const success = await preloadSelfieSegmentationModel();
  
  if (success && selfieSegmentationModel) {
    return selfieSegmentationModel;
  } else {
    throw new Error('Failed to load SelfieSegmentation model: ' + (modelLoadError?.message || 'Unknown error'));
  }
};

/**
 * Checks if the model is already loaded
 */
export const isSelfieSegmentationModelLoaded = (): boolean => {
  return modelLoaded;
};

/**
 * Unloads the model to free up memory
 */
export const unloadSelfieSegmentationModel = async (): Promise<void> => {
  if (selfieSegmentationModel) {
    try {
      selfieSegmentationModel.close();
    } catch (error) {
      console.warn('Error closing model:', error);
    }
    selfieSegmentationModel = null;
  }
  
  modelLoaded = false;
  console.log('✅ SELFIE-SEGMENTATION MODEL UNLOADED AND MEMORY FREED');
}; 