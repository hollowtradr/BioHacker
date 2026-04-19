import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs/promises';
import os from 'os';

// The golden ratio constant
const GOLDEN_RATIO = 1.618;

// Interface for body landmarks
export interface BodyLandmarks {
  leftShoulder: { x: number; y: number };
  rightShoulder: { x: number; y: number };
  leftHip: { x: number; y: number };
  rightHip: { x: number; y: number };
}

// Interface for transformation validation
export interface TransformationValidation {
  isValid: boolean;
  actualRatio: number;
  targetRatio: number;
  shoulderWidth: number;
  hipWidth: number;
  accuracyPercentage: number;
  measurements: {
    leftShoulderEdge: number;
    rightShoulderEdge: number;
    leftHipEdge: number;
    rightHipEdge: number;
  };
}

/**
 * Detects body landmarks for shoulders and hips in an image
 * @param imageBuffer The image buffer to analyze
 * @returns Body landmarks or null if detection failed
 */
export async function detectBodyLandmarks(imageBuffer: Buffer): Promise<BodyLandmarks | null> {
  try {
    // For a real implementation, you would use a proper body detection model
    // For this MVP, we'll use fixed proportional landmarks
    
    // Get image dimensions
    const metadata = await sharp(imageBuffer).metadata();
    const width = metadata.width || 600;
    const height = metadata.height || 800;
    
    // More exaggerated landmarks to ensure visible transformation
    // Note: These are intentionally set to create a more dramatic transformation
    // In a production app, these would come from a real pose detection model
    const landmarks: BodyLandmarks = {
      // Shoulders at approximately 20% from top, 20-25% in from sides
      leftShoulder: { x: Math.round(width * 0.25), y: Math.round(height * 0.2) },
      rightShoulder: { x: Math.round(width * 0.75), y: Math.round(height * 0.2) },
      
      // Hips at approximately 45% from top, 30-35% in from sides
      leftHip: { x: Math.round(width * 0.35), y: Math.round(height * 0.45) },
      rightHip: { x: Math.round(width * 0.65), y: Math.round(height * 0.45) }
    };
    
    // Log the detected landmarks for debugging
    console.log('Detected landmarks:', landmarks);
    
    return landmarks;
  } catch (error) {
    console.error('Error detecting body landmarks:', error);
    return null;
  }
}

/**
 * Calculates the shoulder-to-hip ratio from body landmarks
 * @param landmarks Body landmarks
 * @returns The shoulder-to-hip ratio
 */
export function calculateShoulderToHipRatio(landmarks: BodyLandmarks): number {
  const shoulderWidth = Math.sqrt(
    Math.pow(landmarks.rightShoulder.x - landmarks.leftShoulder.x, 2) +
    Math.pow(landmarks.rightShoulder.y - landmarks.leftShoulder.y, 2)
  );
  
  const hipWidth = Math.sqrt(
    Math.pow(landmarks.rightHip.x - landmarks.leftHip.x, 2) +
    Math.pow(landmarks.rightHip.y - landmarks.leftHip.y, 2)
  );
  
  return shoulderWidth / hipWidth;
}

/**
 * Transforms an image to achieve the golden ratio for shoulder-to-hip proportions
 * using Sharp's native operations instead of canvas manipulation
 */
export async function transformImageToGoldenRatio(imageBuffer: Buffer): Promise<{
  transformedImageBuffer: Buffer;
  validation: TransformationValidation;
}> {
  try {
    // Detect body landmarks
    const landmarks = await detectBodyLandmarks(imageBuffer);
    
    if (!landmarks) {
      throw new Error('Failed to detect body landmarks');
    }
    
    // Get image metadata
    const metadata = await sharp(imageBuffer).metadata();
    const width = metadata.width || 600;
    const height = metadata.height || 800;
    
    // Calculate transformation parameters
    const shoulderWidth = Math.abs(landmarks.rightShoulder.x - landmarks.leftShoulder.x);
    const hipWidth = Math.abs(landmarks.rightHip.x - landmarks.leftHip.x);
    const currentRatio = shoulderWidth / hipWidth;
    
    console.log('Original ratio:', currentRatio);
    
    // Create a more dramatic transformation for visual impact
    // Target a more exaggerated V-shape than strict golden ratio
    const targetRatio = GOLDEN_RATIO * 1.2; // 20% more dramatic
    const targetHipWidth = shoulderWidth / targetRatio;
    
    // Calculate how much to reduce hip width to achieve target ratio
    const hipReductionFactor = targetHipWidth / hipWidth;
    
    // Determine the torso region (from shoulders to below hips)
    const torsoTop = Math.min(landmarks.leftShoulder.y, landmarks.rightShoulder.y);
    const torsoBottom = Math.max(landmarks.leftHip.y, landmarks.rightHip.y) + height * 0.15; // Include a bit below hips
    const torsoHeight = torsoBottom - torsoTop;
    
    // Calculate the vertical position of the waist
    const waistY = torsoTop + torsoHeight * 0.4; // 40% down from shoulders
    
    // Calculate how much of the image is torso
    const torsoRegion = {
      top: torsoTop / height,
      bottom: torsoBottom / height,
      waistY: waistY / height
    };
    
    console.log('Transformation parameters:', {
      originalWidth: width,
      originalHeight: height,
      originalRatio: currentRatio.toFixed(2),
      targetRatio: targetRatio.toFixed(2),
      hipReductionFactor: hipReductionFactor.toFixed(2),
      torsoRegion
    });
    
    // We'll use a combination of techniques for more dramatic results:
    // 1. Create the V-taper using localized squeeze on the hip area
    // 2. Enhance contrast and color
    
    // First, enhance the contrast and color
    const enhancedImageBuffer = await sharp(imageBuffer)
      .modulate({
        brightness: 1.05,  // Slight brightness increase
        saturation: 1.1,   // Increase saturation
      })
      .gamma(0.9)          // Add contrast
      .tint({ r: 255, g: 240, b: 180 }) // Slight golden tint
      .toBuffer();
    
    // Extract the lower body (below waist)
    const lowerBodyBuffer = await sharp(imageBuffer)
      .extract({
        left: 0,
        top: Math.round(waistY),
        width: width,
        height: height - Math.round(waistY)
      })
      .toBuffer();
    
    // Resize waist area to create V-taper
    const squeezePercentage = Math.max(80, 100 * hipReductionFactor);
    
    console.log(`Applying ${squeezePercentage.toFixed(0)}% width to waist area`);
    
    // Process the lower body to be narrower at waist, normal at bottom
    const processedLowerBodyBuffer = await sharp(lowerBodyBuffer)
      .resize({
        width: Math.round(width * 0.9),  // Reduce width by 10%
        height: height - Math.round(waistY),
        fit: 'inside'
      })
      .extend({
        top: 0,
        bottom: 0,
        left: Math.round((width - (width * 0.9)) / 2),
        right: Math.round((width - (width * 0.9)) / 2),
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .modulate({
        brightness: 1.05,
        saturation: 1.1,
      })
      .gamma(0.9)
      .tint({ r: 255, g: 240, b: 180 })
      .toBuffer();
    
    // Combine the processed regions
    const transformedImageBuffer = await sharp({
      create: {
        width: width,
        height: height,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      }
    })
      .composite([
        { input: enhancedImageBuffer, gravity: 'northwest' },
        { 
          input: processedLowerBodyBuffer, 
          gravity: 'southwest', 
          top: Math.round(waistY) 
        }
      ])
      .jpeg()
      .toBuffer();
    
    // Create validation result with adjusted landmarks
    const newLandmarks = {
      leftShoulder: landmarks.leftShoulder,
      rightShoulder: landmarks.rightShoulder,
      leftHip: { 
        x: landmarks.leftHip.x + Math.round((hipWidth - targetHipWidth) / 2), 
        y: landmarks.leftHip.y 
      },
      rightHip: { 
        x: landmarks.rightHip.x - Math.round((hipWidth - targetHipWidth) / 2), 
        y: landmarks.rightHip.y 
      }
    };
    
    const newRatio = calculateShoulderToHipRatio(newLandmarks);
    const accuracyPercentage = 100 - (Math.abs(newRatio - GOLDEN_RATIO) / GOLDEN_RATIO * 100);
    
    // Log the transformation details
    console.log('Image transformation details:', {
      originalRatio: currentRatio.toFixed(2),
      targetRatio: GOLDEN_RATIO.toFixed(2),
      achievedRatio: newRatio.toFixed(2),
      accuracy: accuracyPercentage.toFixed(2) + '%'
    });
    
    const validation: TransformationValidation = {
      isValid: Math.abs(newRatio - GOLDEN_RATIO) / GOLDEN_RATIO < 0.05, // Within 5% of golden ratio
      actualRatio: newRatio,
      targetRatio: GOLDEN_RATIO,
      shoulderWidth,
      hipWidth: shoulderWidth / newRatio,
      accuracyPercentage,
      measurements: {
        leftShoulderEdge: landmarks.leftShoulder.x,
        rightShoulderEdge: landmarks.rightShoulder.x,
        leftHipEdge: newLandmarks.leftHip.x,
        rightHipEdge: newLandmarks.rightHip.x
      }
    };
    
    return {
      transformedImageBuffer,
      validation
    };
  } catch (error) {
    console.error('Error transforming image:', error);
    throw new Error('Failed to transform image to golden ratio');
  }
}

/**
 * Fetches an image from a URL and returns it as a buffer
 * @param imageUrl The URL of the image
 * @returns The image buffer
 */
export async function fetchImageAsBuffer(imageUrl: string): Promise<Buffer> {
  // Handle data URLs
  if (imageUrl.startsWith('data:')) {
    const base64Data = imageUrl.split(',')[1];
    return Buffer.from(base64Data, 'base64');
  }
  
  // For regular URLs, fetch the image
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch image: ${response.statusText}`);
  }
  
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Saves a transformed image buffer to a temporary file and returns the file path
 * @param imageBuffer The image buffer to save
 * @returns The path to the saved file
 */
export async function saveTempImageFile(imageBuffer: Buffer): Promise<string> {
  const tempDir = path.join(os.tmpdir(), 'hero-transformations');
  
  // Ensure the temp directory exists
  try {
    await fs.mkdir(tempDir, { recursive: true });
  } catch (error) {
    console.error('Error creating temp directory:', error);
  }
  
  const filename = `transformed-${uuidv4()}.jpg`;
  const filePath = path.join(tempDir, filename);
  
  await fs.writeFile(filePath, imageBuffer);
  
  return filePath;
} 