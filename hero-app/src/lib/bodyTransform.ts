/**
 * Advanced body transformation utilities
 * Uses canvas-based mesh warping for realistic body proportions adjustment
 */

import { PoseLandmark } from './pose';

/**
 * Transform body proportions to match ideal measurements
 */
export const transformBodyImage = async (
  originalImage: HTMLImageElement,
  landmarks: PoseLandmark[],
  currentRatio: number,
  targetRatio: number
): Promise<string> => {
  console.log('🔄 Transforming body image to ideal proportions:', 
    { currentRatio, targetRatio });
  
  // Create a canvas to perform the transformation
  const canvas = document.createElement('canvas');
  const width = originalImage.width;
  const height = originalImage.height;
  canvas.width = width;
  canvas.height = height;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not get canvas context');
  }
  
  // Draw the original image first
  ctx.drawImage(originalImage, 0, 0, width, height);
  
  // Extract key landmarks
  const leftShoulder = landmarks.find((_, i) => i === 11);
  const rightShoulder = landmarks.find((_, i) => i === 12);
  const leftHip = landmarks.find((_, i) => i === 23);
  const rightHip = landmarks.find((_, i) => i === 24);
  
  if (!leftShoulder || !rightShoulder || !leftHip || !rightHip) {
    console.warn('Missing key landmarks for transformation, using simplified approach');
    return applySimplifiedTransform(canvas, currentRatio, targetRatio);
  }
  
  // Convert normalized coordinates to pixel values
  const pixelLandmarks = {
    leftShoulder: { x: leftShoulder.x * width, y: leftShoulder.y * height },
    rightShoulder: { x: rightShoulder.x * width, y: rightShoulder.y * height },
    leftHip: { x: leftHip.x * width, y: leftHip.y * height },
    rightHip: { x: rightHip.x * width, y: rightHip.y * height }
  };
  
  // Calculate current shoulder and hip widths in pixels
  const shoulderWidth = Math.abs(pixelLandmarks.rightShoulder.x - pixelLandmarks.leftShoulder.x);
  const hipWidth = Math.abs(pixelLandmarks.rightHip.x - pixelLandmarks.leftHip.x);
  
  // Calculate how much to adjust to reach target ratio
  const targetShoulderWidth = hipWidth * targetRatio;
  const shoulderAdjustment = (targetShoulderWidth - shoulderWidth) / 2;
  
  // Only warp if the adjustment is significant
  if (Math.abs(shoulderAdjustment) > 5) {
    // Create a new canvas for the transformed image
    const transformedCanvas = document.createElement('canvas');
    transformedCanvas.width = width;
    transformedCanvas.height = height;
    const transformedCtx = transformedCanvas.getContext('2d');
    
    if (!transformedCtx) {
      throw new Error('Could not get transformed canvas context');
    }
    
    // Get the original image data
    const imageData = ctx.getImageData(0, 0, width, height);
    
    // Apply mesh warp transformation (shoulder widening/narrowing)
    const transformedImageData = meshWarpTransform(
      imageData, 
      width, 
      height, 
      pixelLandmarks,
      shoulderAdjustment
    );
    
    // Put the transformed data back
    transformedCtx.putImageData(transformedImageData, 0, 0);
    
    // Apply subtle enhancements
    transformedCtx.filter = 'contrast(1.05) brightness(1.02) saturate(1.05)';
    transformedCtx.drawImage(transformedCanvas, 0, 0);
    transformedCtx.filter = 'none';
    
    return transformedCanvas.toDataURL('image/jpeg', 0.9);
  } else {
    // If the adjustment is minimal, just apply visual enhancements
    ctx.filter = 'contrast(1.05) brightness(1.02) saturate(1.05)';
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = 'none';
    
    return canvas.toDataURL('image/jpeg', 0.9);
  }
};

/**
 * Create a simplified transformation when landmarks aren't available
 */
const applySimplifiedTransform = (
  canvas: HTMLCanvasElement,
  currentRatio: number,
  targetRatio: number
): string => {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not get canvas context');
  }
  
  const width = canvas.width;
  const height = canvas.height;
  
  // Estimate the shoulder and waist position based on typical human proportions
  const estimatedShoulderY = height * 0.3;
  const estimatedShoulderWidth = width * 0.7;
  const estimatedWaistY = height * 0.5; 
  const estimatedWaistWidth = estimatedShoulderWidth / currentRatio;
  
  // Calculate target shoulder width
  const targetShoulderWidth = estimatedWaistWidth * targetRatio;
  const shoulderAdjustment = (targetShoulderWidth - estimatedShoulderWidth) / 2;
  
  // Create a temporary canvas for the transformed image
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = width;
  tempCanvas.height = height;
  const tempCtx = tempCanvas.getContext('2d');
  
  if (!tempCtx) {
    throw new Error('Could not get temp canvas context');
  }
  
  // Draw the original image
  tempCtx.drawImage(canvas, 0, 0);
  
  // Clear the original canvas
  ctx.clearRect(0, 0, width, height);
  
  // If the shoulders need to be wider
  if (shoulderAdjustment > 0 && targetRatio > currentRatio) {
    // Apply a horizontal stretch to the upper body
    // Upper body (above waist)
    const upperBodyHeight = estimatedWaistY;
    
    // Scale factor for the shoulders
    const shoulderScaleFactor = targetShoulderWidth / estimatedShoulderWidth;
    
    // Draw the lower body as is
    ctx.drawImage(
      tempCanvas,
      0, estimatedWaistY, width, height - estimatedWaistY,
      0, estimatedWaistY, width, height - estimatedWaistY
    );
    
    // Draw the upper body with horizontal scaling
    // Use a transform matrix to scale horizontally while keeping vertical scale the same
    ctx.save();
    ctx.translate(width / 2, 0);
    ctx.scale(shoulderScaleFactor, 1);
    ctx.translate(-width / 2, 0);
    ctx.drawImage(
      tempCanvas,
      0, 0, width, upperBodyHeight,
      0, 0, width, upperBodyHeight
    );
    ctx.restore();
  } else {
    // If the adjustment is minimal or waist needs to be narrower
    // Just draw the original and add visual enhancements
    ctx.drawImage(tempCanvas, 0, 0);
  }
  
  // Apply subtle enhancements
  ctx.filter = 'contrast(1.05) brightness(1.02) saturate(1.05)';
  ctx.drawImage(canvas, 0, 0);
  ctx.filter = 'none';
  
  return canvas.toDataURL('image/jpeg', 0.9);
};

/**
 * Apply mesh warping transformation to image data
 * This creates a more natural looking transformation by smoothly
 * adjusting the image based on a mesh deformation
 */
const meshWarpTransform = (
  imageData: ImageData,
  width: number,
  height: number,
  landmarks: {
    leftShoulder: { x: number, y: number },
    rightShoulder: { x: number, y: number },
    leftHip: { x: number, y: number },
    rightHip: { x: number, y: number }
  },
  shoulderAdjustment: number
): ImageData => {
  // Create new image data for the result
  const result = new ImageData(width, height);
  const data = imageData.data;
  const resultData = result.data;
  
  // Influence radius - how far from the shoulders the transformation affects
  const influenceRadius = height * 0.2;
  
  // Shoulder region bounding boxes
  const leftShoulderRegion = {
    x: landmarks.leftShoulder.x - influenceRadius,
    y: landmarks.leftShoulder.y - influenceRadius,
    width: influenceRadius * 2,
    height: influenceRadius * 2
  };
  
  const rightShoulderRegion = {
    x: landmarks.rightShoulder.x - influenceRadius,
    y: landmarks.rightShoulder.y - influenceRadius,
    width: influenceRadius * 2,
    height: influenceRadius * 2
  };
  
  // Direction to move shoulders (negative = inward, positive = outward)
  const leftShoulderDx = -shoulderAdjustment;  // Left shoulder moves left
  const rightShoulderDx = shoulderAdjustment;  // Right shoulder moves right
  
  // Process each pixel
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Calculate the pixel index
      const idx = (y * width + x) * 4;
      
      // Default source coordinates (no transformation)
      let srcX = x;
      let srcY = y;
      
      // Check if pixel is in left shoulder influence region
      const distToLeftShoulder = distance(
        x, y, 
        landmarks.leftShoulder.x, 
        landmarks.leftShoulder.y
      );
      
      if (distToLeftShoulder < influenceRadius) {
        // Calculate influence (1 at shoulder center, 0 at radius edge)
        const influence = 1 - (distToLeftShoulder / influenceRadius);
        // Apply weighted transformation
        srcX = x - leftShoulderDx * influence;
      }
      
      // Check if pixel is in right shoulder influence region
      const distToRightShoulder = distance(
        x, y, 
        landmarks.rightShoulder.x, 
        landmarks.rightShoulder.y
      );
      
      if (distToRightShoulder < influenceRadius) {
        // Calculate influence (1 at shoulder center, 0 at radius edge)
        const influence = 1 - (distToRightShoulder / influenceRadius);
        // Apply weighted transformation
        srcX = x - rightShoulderDx * influence;
      }
      
      // Bilinear sampling from source image
      if (srcX >= 0 && srcX < width-1 && srcY >= 0 && srcY < height-1) {
        // Bilinear interpolation for smoother results
        const x1 = Math.floor(srcX);
        const y1 = Math.floor(srcY);
        const x2 = Math.ceil(srcX);
        const y2 = Math.ceil(srcY);
        
        const xWeight = srcX - x1;
        const yWeight = srcY - y1;
        
        const idx11 = (y1 * width + x1) * 4;
        const idx12 = (y1 * width + x2) * 4;
        const idx21 = (y2 * width + x1) * 4;
        const idx22 = (y2 * width + x2) * 4;
        
        // Interpolate RGBA channels
        for (let i = 0; i < 4; i++) {
          const val11 = data[idx11 + i];
          const val12 = data[idx12 + i];
          const val21 = data[idx21 + i];
          const val22 = data[idx22 + i];
          
          // Bilinear interpolation formula
          const interpolated = 
            val11 * (1 - xWeight) * (1 - yWeight) +
            val12 * xWeight * (1 - yWeight) +
            val21 * (1 - xWeight) * yWeight +
            val22 * xWeight * yWeight;
          
          resultData[idx + i] = interpolated;
        }
      } else {
        // Out of bounds, use black or original pixel
        resultData[idx] = 0;
        resultData[idx + 1] = 0;
        resultData[idx + 2] = 0;
        resultData[idx + 3] = 255;
      }
    }
  }
  
  return result;
};

/**
 * Calculate distance between two points
 */
const distance = (x1: number, y1: number, x2: number, y2: number): number => {
  return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}; 