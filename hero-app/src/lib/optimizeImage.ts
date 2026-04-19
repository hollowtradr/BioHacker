/**
 * Compresses and resizes an image before upload or processing
 */
export const optimizeImage = async (
  file: File,
  maxWidth = 1080,
  maxHeight = 1920,
  quality = 0.85
): Promise<File> => {
  // Skip on server
  if (typeof window === 'undefined') {
    return file;
  }
  
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (event) => {
      const img = new Image();
      
      img.onload = () => {
        // Calculate new dimensions while maintaining aspect ratio
        let width = img.width;
        let height = img.height;
        
        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }
        
        // Create canvas and resize image
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not get canvas context'));
          return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        
        // Convert canvas to blob
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Canvas to Blob conversion failed'));
              return;
            }
            
            // Create new file from blob
            const optimizedFile = new File(
              [blob],
              file.name,
              { type: 'image/jpeg', lastModified: Date.now() }
            );
            
            resolve(optimizedFile);
          },
          'image/jpeg',
          quality
        );
      };
      
      img.onerror = () => {
        reject(new Error('Image loading error'));
      };
      
      // Set image source to FileReader result
      img.src = event.target?.result as string;
    };
    
    reader.onerror = () => {
      reject(new Error('FileReader error'));
    };
    
    reader.readAsDataURL(file);
  });
};

/**
 * Applies a subtle enhancement to the image (better posture, etc.)
 * This is a placeholder for MVP - would be replaced with actual enhancement logic
 */
export const enhanceImage = (
  imageElement: HTMLImageElement,
  canvas: HTMLCanvasElement
): Promise<string> => {
  // Skip on server
  if (typeof window === 'undefined') {
    return Promise.resolve(imageElement.src);
  }
  
  return new Promise((resolve) => {
    // For MVP just apply subtle filters
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      // Fallback to original image if we can't get context
      resolve(imageElement.src);
      return;
    }
    
    // Set canvas dimensions to match image
    canvas.width = imageElement.width;
    canvas.height = imageElement.height;
    
    // Draw the original image
    ctx.drawImage(imageElement, 0, 0);
    
    // Apply subtle enhancements
    // This would be replaced with actual enhancement algorithms in a real implementation
    
    // Slight contrast boost
    ctx.filter = 'contrast(1.1) brightness(1.05) saturate(1.1)';
    ctx.drawImage(imageElement, 0, 0);
    
    // Reset filter
    ctx.filter = 'none';
    
    // Return the enhanced image URL
    resolve(canvas.toDataURL('image/jpeg', 0.9));
  });
};

/**
 * Image optimization utilities for Hero
 * Handles background removal and other image enhancements
 */
import { PoseLandmark } from './pose';
// Import background removal methods - using dynamic imports to avoid SSR issues
import { removeBackgroundSimple } from './simpleBackgroundRemoval';

// Function to safely import MediaPipe background removal
const getMediaPipeRemover = async () => {
  if (typeof window === 'undefined') {
    throw new Error('Cannot import MediaPipe on server');
  }
  
  const importedModule = await import('./selfieSegmentationBackgroundRemoval');
  return importedModule.removeBackground;
};

// Function to safely import BodyPix background removal
const getBodyPixRemover = async () => {
  if (typeof window === 'undefined') {
    throw new Error('Cannot import BodyPix on server');
  }
  
  const importedModule = await import('./bodyPixBackgroundRemoval');
  return importedModule.removeBackgroundBodyPix;
};

/**
 * Pre-processes an image to improve segmentation results
 * Adjusts contrast and brightness to help with dark clothing
 */
const preprocessImageForSegmentation = async (
  imageSource: HTMLImageElement
): Promise<HTMLImageElement> => {
  // Skip on server
  if (typeof window === 'undefined') {
    return imageSource;
  }
  
  return new Promise((resolve) => {
    // Create a canvas to process the image
    const canvas = document.createElement('canvas');
    canvas.width = imageSource.width;
    canvas.height = imageSource.height;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      // If we can't get a context, return the original image
      resolve(imageSource);
      return;
    }
    
    // Draw the original image
    ctx.drawImage(imageSource, 0, 0);
    
    // Apply preprocessing to help with segmentation of dark clothing
    // Stronger boost to brightness, contrast and saturation
    ctx.filter = 'brightness(1.3) contrast(1.4) saturate(1.2)';
    ctx.drawImage(imageSource, 0, 0);
    ctx.filter = 'none';
    
    // Create a new image with the preprocessed data
    const processedImage = new Image();
    processedImage.onload = () => resolve(processedImage);
    processedImage.onerror = () => resolve(imageSource); // Fallback to original
    processedImage.src = canvas.toDataURL('image/jpeg', 0.95);
  });
};

/**
 * Process the uploaded image - removes background and applies optimizations
 * @param imageSource Original image from user
 * @param landmarks Body landmarks if available
 * @returns Promise with Data URL of processed image
 */
export const processUserImage = async (
  imageSource: HTMLImageElement,
  landmarks?: PoseLandmark[]
): Promise<string> => {
  // Skip on server
  if (typeof window === 'undefined') {
    return imageSource.src;
  }
  
  try {
    console.log('🖼️ Processing user image with optimizations');
    
    // Preprocess the image to improve segmentation results
    const preprocessedImage = await preprocessImageForSegmentation(imageSource);
    
    // First try BodyPix for background removal
    try {
      console.log('🧠 Trying BodyPix for background removal');
      const removeBackgroundBodyPix = await getBodyPixRemover();
      const imageWithoutBackground = await removeBackgroundBodyPix(preprocessedImage, landmarks);
      
      // Verify the result quality
      const resultImage = new Image();
      await new Promise<void>((resolve, reject) => {
        resultImage.onload = () => resolve();
        resultImage.onerror = reject;
        resultImage.src = imageWithoutBackground;
      });
      
      // Apply final cleanup to ensure solid background and fix any remaining artifacts
      return await ensureSolidBackground(resultImage);
    } catch (bodyPixError) {
      console.warn('BodyPix background removal failed, trying MediaPipe:', bodyPixError);
      
      // Try MediaPipe SelfieSegmentation if BodyPix fails
      try {
        console.log('🧠 Trying MediaPipe SelfieSegmentation for background removal');
        // Check if MediaPipe is available globally
        if (typeof window !== 'undefined' && 'SelfieSegmentation' in window) {
          console.log('✅ MediaPipe is available, using it for background removal');
          const removeBackground = await getMediaPipeRemover();
          const imageWithoutBackground = await removeBackground(preprocessedImage, landmarks);
          
          // Verify the result quality
          const resultImage = new Image();
          await new Promise<void>((resolve, reject) => {
            resultImage.onload = () => resolve();
            resultImage.onerror = reject;
            resultImage.src = imageWithoutBackground;
          });
          
          // Apply final cleanup
          return await ensureSolidBackground(resultImage);
        } else {
          throw new Error('MediaPipe SelfieSegmentation not available');
        }
      } catch (mediaPipeError) {
        // Both methods failed, use simple fallback
        console.warn('MediaPipe background removal failed, using simple fallback:', mediaPipeError);
        const imageWithoutBackground = await removeBackgroundSimple(preprocessedImage, landmarks);
        
        // Verify the result quality
        const resultImage = new Image();
        await new Promise<void>((resolve, reject) => {
          resultImage.onload = () => resolve();
          resultImage.onerror = reject;
          resultImage.src = imageWithoutBackground;
        });
        
        return await ensureSolidBackground(resultImage);
      }
    }
  } catch (error) {
    console.error('Failed to process image:', error);
    // If all processing fails, return the original image
    return imageSource.src;
  }
};

/**
 * Final cleanup to ensure solid black background and remove any residual artifacts
 */
const ensureSolidBackground = async (
  image: HTMLImageElement
): Promise<string> => {
  // Skip on server
  if (typeof window === 'undefined') {
    return image.src;
  }
  
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      // If we can't get a context, return the original image
      resolve(image.src);
      return;
    }
    
    // Fill with solid black background
    ctx.fillStyle = 'rgb(0, 0, 0)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw the processed image on top
    ctx.drawImage(image, 0, 0);
    
    // Get the image data for one final cleaning pass
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    // First pass: identify potential extremities to preserve
    // We'll look for clusters of pixels at the edges that might be extremities
    const potentialExtremities = new Set<number>();
    const width = canvas.width;
    
    // Check for clusters of similar pixels that may be hands, feet, hair
    for (let i = 0; i < data.length; i += 4) {
      const pixelIndex = i / 4;
      const x = pixelIndex % width;
      const y = Math.floor(pixelIndex / width);
      
      // If pixel has some opacity and is near the edge of the canvas
      if (data[i + 3] > 20 && (x < width * 0.1 || x > width * 0.9 || y < canvas.height * 0.05 || y > canvas.height * 0.9)) {
        // Check neighbors for similarity
        let similarNeighbors = 0;
        
        // Define relative positions of 8 neighbors
        const neighbors = [
          [-1, -1], [0, -1], [1, -1],
          [-1, 0],           [1, 0],
          [-1, 1],  [0, 1],  [1, 1]
        ];
        
        for (const [dx, dy] of neighbors) {
          const nx = x + dx;
          const ny = y + dy;
          
          // Skip if out of bounds
          if (nx < 0 || nx >= width || ny < 0 || ny >= canvas.height) continue;
          
          const neighborIndex = (ny * width + nx) * 4;
          
          // Check if neighbor has similar color and some opacity
          if (data[neighborIndex + 3] > 20) {
            const colorDiff = 
              Math.abs(data[i] - data[neighborIndex]) +
              Math.abs(data[i + 1] - data[neighborIndex + 1]) +
              Math.abs(data[i + 2] - data[neighborIndex + 2]);
            
            // If colors are similar
            if (colorDiff < 100) {
              similarNeighbors++;
            }
          }
        }
        
        // If pixel has at least 2 similar neighbors, consider it part of an extremity
        if (similarNeighbors >= 2) {
          potentialExtremities.add(pixelIndex);
        }
      }
    }
    
    // Second pass: clean up pixels while preserving extremities
    for (let i = 0; i < data.length; i += 4) {
      const pixelIndex = i / 4;
      
      // If pixel is part of an identified extremity, preserve it
      if (potentialExtremities.has(pixelIndex)) {
        // Ensure it's fully opaque
        data[i + 3] = 255;
        continue;
      }
      
      // For other semi-transparent pixels, make fully transparent or opaque
      if (data[i + 3] > 0 && data[i + 3] < 240) {
        // Use a higher threshold to preserve more of the person
        if (data[i + 3] > 100) {
          data[i + 3] = 255; // Make fully opaque
        } else {
          data[i + 3] = 0; // Make fully transparent
        }
      }
    }
    
    // Put the cleaned data back
    ctx.putImageData(imageData, 0, 0);
    
    // Apply a very subtle blur to smooth edges
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    
    if (tempCtx) {
      // Draw the current state
      tempCtx.drawImage(canvas, 0, 0);
      
      // Apply a subtle blur just to smooth edges
      ctx.filter = 'blur(0.3px)';
      ctx.drawImage(tempCanvas, 0, 0);
      ctx.filter = 'none';
    }
    
    // Return the final image
    resolve(canvas.toDataURL('image/png'));
  });
}; 