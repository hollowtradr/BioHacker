/**
 * Simple background removal that doesn't rely on external libraries.
 * Used as fallback when MediaPipe fails to load.
 */

import { PoseLandmark } from './pose';

/**
 * Creates a black background with the original image
 */
export const createBlackBackground = (image: HTMLImageElement): string => {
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
 * Enhances the image contrast to help with creating a better silhouette
 */
const enhanceImageForSilhouette = (
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement
) => {
  // First pass: Apply high contrast to help separate foreground from background
  ctx.filter = 'contrast(1.5) brightness(1.2)';
  ctx.drawImage(image, 0, 0);
  ctx.filter = 'none';
}

/**
 * Creates a silhouette from pose landmarks
 */
export const createSilhouetteFromLandmarks = (
  image: HTMLImageElement,
  landmarks: PoseLandmark[]
): string => {
  // Create a canvas
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return createBlackBackground(image);
  }
  
  // Fill with black background
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // Draw the original image with enhanced contrast
  enhanceImageForSilhouette(ctx, image);
  
  // Use landmarks to create a mask
  if (landmarks && landmarks.length > 0) {
    // Find bounding box of all landmarks with extra padding
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    landmarks.forEach(landmark => {
      if (landmark.x < minX) minX = landmark.x;
      if (landmark.x > maxX) maxX = landmark.x;
      if (landmark.y < minY) minY = landmark.y;
      if (landmark.y > maxY) maxY = landmark.y;
    });
    
    // Add generous padding
    minX = Math.max(0, minX - 0.15);
    maxX = Math.min(1, maxX + 0.15);
    minY = Math.max(0, minY - 0.15);
    maxY = Math.min(1, maxY + 0.15);
    
    // Convert to canvas coordinates
    const canvasMinX = minX * canvas.width;
    const canvasMaxX = maxX * canvas.width;
    const canvasMinY = minY * canvas.height;
    const canvasMaxY = maxY * canvas.height;
    
    // Body width and height
    const bodyWidth = canvasMaxX - canvasMinX;
    const bodyHeight = canvasMaxY - canvasMinY;
    const centerX = (canvasMinX + canvasMaxX) / 2;
    const centerY = (canvasMinY + canvasMaxY) / 2;
    
    // Create a better mask path using a combination of ellipses
    ctx.globalCompositeOperation = 'destination-in';
    
    // First create a base ellipse for the torso
    ctx.beginPath();
    ctx.ellipse(
      centerX,
      centerY,
      bodyWidth / 1.8,  // Slightly wider than default
      bodyHeight / 1.7, // Slightly taller
      0, 0, Math.PI * 2
    );
    ctx.fill();
    
    // Now add an ellipse for the head area
    const headY = canvasMinY + bodyHeight * 0.15;
    ctx.beginPath();
    ctx.ellipse(
      centerX,
      headY,
      bodyWidth / 3.5, // Head width
      bodyHeight / 6,  // Head height
      0, 0, Math.PI * 2
    );
    ctx.fill();
    
    // Add ellipses for limbs if we can detect them
    // Try to identify shoulder landmarks (typically indices 11-12)
    const shoulderLandmarks = landmarks.filter((_, i) => i === 11 || i === 12);
    if (shoulderLandmarks.length > 0) {
      shoulderLandmarks.forEach(shoulder => {
        // Add ellipses for arms
        ctx.beginPath();
        ctx.ellipse(
          shoulder.x * canvas.width,
          shoulder.y * canvas.height,
          bodyWidth / 6,  // Arm width
          bodyHeight / 3, // Arm length
          Math.PI / 2, 0, Math.PI * 2
        );
        ctx.fill();
      });
    }
    
    // Try to identify hip landmarks (typically indices 23-24)
    const hipLandmarks = landmarks.filter((_, i) => i === 23 || i === 24);
    if (hipLandmarks.length > 0) {
      hipLandmarks.forEach(hip => {
        // Add ellipses for legs
        ctx.beginPath();
        ctx.ellipse(
          hip.x * canvas.width,
          hip.y * canvas.height + bodyHeight / 4,
          bodyWidth / 7,   // Leg width
          bodyHeight / 2,  // Leg length
          0, 0, Math.PI * 2
        );
        ctx.fill();
      });
    }
    
    // Reset composite operation
    ctx.globalCompositeOperation = 'source-over';
  } else {
    // If no landmarks, just use center area with a better shape
    ctx.globalCompositeOperation = 'destination-in';
    ctx.beginPath();
    
    // Create a more human-like silhouette
    const centerX = canvas.width / 2;
    const headY = canvas.height * 0.2;
    const torsoY = canvas.height * 0.5;
    const legsY = canvas.height * 0.8;
    
    // Head
    ctx.ellipse(
      centerX, 
      headY,
      canvas.width * 0.15,
      canvas.height * 0.1,
      0, 0, Math.PI * 2
    );
    ctx.fill();
    
    // Torso (wider on top for shoulders, narrower at waist)
    ctx.beginPath();
    ctx.ellipse(
      centerX, 
      torsoY,
      canvas.width * 0.25,
      canvas.height * 0.3,
      0, 0, Math.PI * 2
    );
    ctx.fill();
    
    // Legs
    ctx.beginPath();
    ctx.ellipse(
      centerX, 
      legsY,
      canvas.width * 0.2,
      canvas.height * 0.35,
      0, 0, Math.PI * 2
    );
    ctx.fill();
    
    ctx.globalCompositeOperation = 'source-over';
  }
  
  // Apply a subtle blur to the edges for a more natural look
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const tempCtx = tempCanvas.getContext('2d');
  
  if (tempCtx) {
    tempCtx.drawImage(canvas, 0, 0);
    
    // Apply a light blur to soften edges
    ctx.filter = 'blur(1px)';
    ctx.drawImage(tempCanvas, 0, 0);
    ctx.filter = 'none';
  }
  
  return canvas.toDataURL('image/png');
}

/**
 * Simple background removal as fallback
 */
export const removeBackgroundSimple = async (
  image: HTMLImageElement,
  landmarks?: PoseLandmark[]
): Promise<string> => {
  console.log('🔍 Using simple fallback background removal');
  
  try {
    if (landmarks && landmarks.length > 0) {
      return createSilhouetteFromLandmarks(image, landmarks);
    } else {
      return createBlackBackground(image);
    }
  } catch (error) {
    console.error('Error in simple background removal:', error);
    return createBlackBackground(image);
  }
}; 