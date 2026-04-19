/**
 * Background removal using MediaPipe SelfieSegmentation
 * A lightweight, client-side approach for the MVP
 */

// Import mediapipe only on client side
// MediaPipe uses a global variable pattern rather than ES modules
if (typeof window !== 'undefined') {
  import('@mediapipe/selfie_segmentation');
}

import { PoseLandmark } from './pose';
import { getSelfieSegmentationModel } from '@/utils/modelLoader';

// Define a type for SelfieSegmentation model
interface SegmentationModel {
  setOptions(options: { modelSelection: number }): void;
  initialize(): Promise<void>;
  onResults(callback: (results: SegmentationResults) => void): void;
  send(data: { image: HTMLImageElement }): void;
  close(): void;
}

// Define a type for SelfieSegmentation results
interface SegmentationResults {
  segmentationMask: ImageBitmap;
  image: ImageBitmap;
}

// Keep track of model initialization
let selfieSegmentationPromise: Promise<SegmentationModel> | null = null;

/**
 * Initialize the SelfieSegmentation model (lazy-loaded)
 */
const getSelfieSegmentation = async (): Promise<SegmentationModel> => {
  // Skip on server
  if (typeof window === 'undefined') {
    throw new Error('SelfieSegmentation cannot be used on the server');
  }
  
  try {
    // Try to get the model from the shared loader first
    return await getSelfieSegmentationModel();
  } catch (error) {
    console.error('Failed to get model from loader, creating a new instance:', error);
    
    // Fallback to creating a new instance if the loader fails
    if (!selfieSegmentationPromise) {
      console.log('🧠 Initializing MediaPipe SelfieSegmentation model...');
      
      selfieSegmentationPromise = new Promise((resolve, reject) => {
        try {
          // Safe access to global SelfieSegmentation
          // @ts-expect-error - TypeScript doesn't know about the global SelfieSegmentation
          const SelfieSegmentationClass = window.SelfieSegmentation;
          
          if (!SelfieSegmentationClass) {
            reject(new Error('SelfieSegmentation is not available. Make sure the script is loaded.'));
            return;
          }

          const segmentation = new SelfieSegmentationClass({
            locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
          }) as SegmentationModel;
          
          // Configure for higher quality
          segmentation.setOptions({
            modelSelection: 1, // Use the general landscape model (1) rather than default (0)
          });
          
          // Initialize once
          segmentation.initialize().then(() => {
            console.log('✅ MediaPipe SelfieSegmentation initialized');
            resolve(segmentation);
          }).catch((error: Error) => {
            console.error('Failed to initialize SelfieSegmentation:', error);
            reject(error);
          });
        } catch (error) {
          console.error('Error creating SelfieSegmentation instance:', error);
          reject(error);
        }
      });
    }
    
    return selfieSegmentationPromise;
  }
};

/**
 * Removes background from image using MediaPipe SelfieSegmentation
 * @param image The input image
 * @param backgroundColor Optional background color (default: black)
 * @returns Data URL of the image with background removed
 */
export const removeBackgroundWithSelfieSegmentation = async (
  image: HTMLImageElement,
  backgroundColor: string = '#000000'
): Promise<string> => {
  console.log('🔍 Starting MediaPipe SelfieSegmentation background removal');
  
  try {
    // Ensure image is a manageable size
    const processedImage = await ensureManageableImageSize(image);
    
    // Get or initialize the segmentation model
    const segmentation = await getSelfieSegmentation();
    
    // Process the image through MediaPipe
    return new Promise((resolve, reject) => {
      // Set up the callback for when results are ready
      segmentation.onResults((results: SegmentationResults) => {
        if (!results.segmentationMask) {
          console.error('No segmentation mask produced');
          reject(new Error('No segmentation mask produced'));
          return;
        }
        
        try {
          // Create a canvas for the output
          const canvas = document.createElement('canvas');
          canvas.width = processedImage.width;
          canvas.height = processedImage.height;
          const ctx = canvas.getContext('2d');
          
          if (!ctx) {
            reject(new Error('Could not get canvas context'));
            return;
          }
          
          // First, fill the canvas with the desired background color
          ctx.fillStyle = backgroundColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          // Draw the segmentation mask
          ctx.drawImage(results.segmentationMask, 0, 0, canvas.width, canvas.height);
          
          // Use 'source-in' composite operation so the person shows through the mask
          ctx.globalCompositeOperation = 'source-in';
          
          // Draw the original image, only showing through the mask
          ctx.drawImage(processedImage, 0, 0, canvas.width, canvas.height);
          
          // Reset composite operation
          ctx.globalCompositeOperation = 'source-over';
          
          // Convert to data URL and resolve
          const dataUrl = canvas.toDataURL('image/png');
          resolve(dataUrl);
        } catch (error) {
          console.error('Error processing segmentation results:', error);
          reject(error);
        }
      });
      
      // Process the image
      segmentation.send({ image: processedImage });
    });
  } catch (error) {
    console.error('Error with SelfieSegmentation:', error);
    return createBasicBlackBackground(image);
  }
};

/**
 * Ensures image is a manageable size to avoid memory issues
 */
const ensureManageableImageSize = async (image: HTMLImageElement): Promise<HTMLImageElement> => {
  // If image is too large, resize it to avoid memory issues
  const MAX_SIZE = 800; // Max dimension in pixels
  
  if (image.width <= MAX_SIZE && image.height <= MAX_SIZE) {
    return image; // Image is already small enough
  }
  
  // Resize the image
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    let width = image.width;
    let height = image.height;
    
    // Calculate new dimensions while maintaining aspect ratio
    if (width > height) {
      height = (height * MAX_SIZE) / width;
      width = MAX_SIZE;
    } else {
      width = (width * MAX_SIZE) / height;
      height = MAX_SIZE;
    }
    
    canvas.width = width;
    canvas.height = height;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(image); // Fall back to original if can't get context
      return;
    }
    
    // Draw resized image
    ctx.drawImage(image, 0, 0, width, height);
    
    // Create new image from canvas
    const resizedImage = new Image();
    resizedImage.onload = () => resolve(resizedImage);
    resizedImage.onerror = () => resolve(image); // Fall back to original on error
    resizedImage.src = canvas.toDataURL('image/jpeg', 0.9);
  });
};

/**
 * Creates a basic black background fallback
 */
function createBasicBlackBackground(image: HTMLImageElement): string {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return image.src;
  }
  
  // Fill with solid black
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // Draw the original image
  ctx.drawImage(image, 0, 0);
  
  return canvas.toDataURL('image/png');
}

/**
 * Alternative approach using direct pixel manipulation
 * This can be more precise but also slower
 */
export const removeBackgroundWithPixelManipulation = async (
  image: HTMLImageElement,
  backgroundColor: string = '#000000'
): Promise<string> => {
  console.log('🔍 Starting MediaPipe SelfieSegmentation with pixel manipulation');
  
  try {
    // Ensure image is a manageable size
    const processedImage = await ensureManageableImageSize(image);
    
    // Get or initialize the segmentation model
    const segmentation = await getSelfieSegmentation();
    
    // Process the image through MediaPipe with pixel-level control
    return new Promise((resolve, reject) => {
      // Set up the callback for when results are ready
      segmentation.onResults((results: SegmentationResults) => {
        if (!results.segmentationMask) {
          console.error('No segmentation mask produced');
          reject(new Error('No segmentation mask produced'));
          return;
        }
        
        try {
          // Create a canvas for the mask
          const maskCanvas = document.createElement('canvas');
          maskCanvas.width = processedImage.width;
          maskCanvas.height = processedImage.height;
          const maskCtx = maskCanvas.getContext('2d');
          
          // Create a canvas for the output
          const outputCanvas = document.createElement('canvas');
          outputCanvas.width = processedImage.width;
          outputCanvas.height = processedImage.height;
          const outputCtx = outputCanvas.getContext('2d');
          
          if (!maskCtx || !outputCtx) {
            reject(new Error('Could not get canvas context'));
            return;
          }
          
          // Draw the segmentation mask to the mask canvas
          maskCtx.drawImage(results.segmentationMask, 0, 0, maskCanvas.width, maskCanvas.height);
          
          // Get pixel data from the mask
          const maskData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
          
          // Draw the original image to the output canvas
          outputCtx.drawImage(processedImage, 0, 0, outputCanvas.width, outputCanvas.height);
          
          // Get pixel data from the output
          const outputData = outputCtx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
          
          // Parse the background color
          const bgColor = backgroundColor.startsWith('#') ? 
            backgroundColor : '#000000';
          const r = parseInt(bgColor.slice(1, 3), 16);
          const g = parseInt(bgColor.slice(3, 5), 16);
          const b = parseInt(bgColor.slice(5, 7), 16);
          
          // Apply the mask with a threshold
          for (let i = 0; i < maskData.data.length; i += 4) {
            // The mask is grayscale - just check the red channel
            const maskValue = maskData.data[i];
            
            // If below threshold, replace with background color
            if (maskValue < 128) {
              outputData.data[i] = r;
              outputData.data[i + 1] = g;
              outputData.data[i + 2] = b;
              outputData.data[i + 3] = 255; // Fully opaque
            }
          }
          
          // Put the modified pixels back
          outputCtx.putImageData(outputData, 0, 0);
          
          // Convert to data URL and resolve
          const dataUrl = outputCanvas.toDataURL('image/png');
          resolve(dataUrl);
        } catch (error) {
          console.error('Error processing segmentation results:', error);
          reject(error);
        }
      });
      
      // Process the image
      segmentation.send({ image: processedImage });
    });
  } catch (error) {
    console.error('Error with pixel manipulation:', error);
    return createBasicBlackBackground(image);
  }
};

/**
 * Main export function for background removal
 * Uses MediaPipe SelfieSegmentation with fallbacks
 */
export const removeBackground = async (
  image: HTMLImageElement,
  landmarks?: PoseLandmark[]
): Promise<string> => {
  try {
    // Log if landmarks are provided (useful for debugging)
    if (landmarks && landmarks.length > 0) {
      console.log(`Using segmentation with ${landmarks.length} pose landmarks available`);
      // Note: We don't actually use the landmarks directly with MediaPipe SelfieSegmentation
      // but we keep the parameter for API compatibility and potential future enhancements
    }
    
    // The standard approach is usually faster
    return await removeBackgroundWithSelfieSegmentation(image);
  } catch (error) {
    console.error('Standard segmentation failed, trying pixel manipulation:', error);
    try {
      // Try the alternative pixel manipulation approach
      return await removeBackgroundWithPixelManipulation(image);
    } catch (fallbackError) {
      console.error('All segmentation approaches failed:', fallbackError);
      // Last resort fallback
      return createBasicBlackBackground(image);
    }
  }
}; 