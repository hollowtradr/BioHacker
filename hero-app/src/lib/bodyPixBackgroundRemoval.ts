/**
 * Background removal using TensorFlow.js BodyPix model
 * Uses advanced pixel manipulation for optimal results
 */

import * as bodyPix from '@tensorflow-models/body-pix';
import * as tf from '@tensorflow/tfjs';
import { PoseLandmark } from './pose';

// Track model loading to avoid reloading
let bodyPixModel: bodyPix.BodyPix | null = null;
let modelLoadPromise: Promise<bodyPix.BodyPix> | null = null;

/**
 * Initialize and load the BodyPix model (lazy-loaded)
 */
const getBodyPixModel = async (): Promise<bodyPix.BodyPix> => {
  // Skip on server
  if (typeof window === 'undefined') {
    throw new Error('BodyPix cannot be used on the server');
  }
  
  // Return existing model if available
  if (bodyPixModel) {
    return bodyPixModel;
  }
  
  // Return existing promise if already loading
  if (modelLoadPromise) {
    return modelLoadPromise;
  }
  
  console.log('🧠 Loading BodyPix model...');
  
  // Create new load promise
  modelLoadPromise = (async () => {
    try {
      // Initialize TensorFlow.js backend
      await tf.ready();
      
      // Try to use WebGL backend first
      try {
        await tf.setBackend('webgl');
        console.log('Using WebGL backend for TensorFlow.js');
      } catch (webglError) {
        console.warn('WebGL backend failed, trying WASM:', webglError);
        try {
          await tf.setBackend('wasm');
          console.log('Using WASM backend for TensorFlow.js');
        } catch (wasmError) {
          console.warn('WASM backend failed, falling back to CPU:', wasmError);
          await tf.setBackend('cpu');
          console.log('Using CPU backend for TensorFlow.js');
        }
      }
      
      // Load the model with highest quality settings for better results
      const model = await bodyPix.load({
        architecture: 'ResNet50', // Use ResNet50 for higher quality
        outputStride: 16,
        quantBytes: 4, // Use full precision for better quality
        multiplier: 1.0 // Full multiplier for best accuracy
      });
      
      console.log('✅ BodyPix model loaded successfully with backend:', tf.getBackend());
      return model;
    } catch (error) {
      console.error('Failed to load BodyPix model:', error);
      modelLoadPromise = null;
      throw error;
    }
  })();
  
  try {
    bodyPixModel = await modelLoadPromise;
    return bodyPixModel;
  } catch (error) {
    console.error('Error initializing BodyPix model:', error);
    modelLoadPromise = null;
    throw error;
  }
};

/**
 * Removes background from an image using BodyPix
 * @param image Image element to process
 * @param backgroundColor Background color (defaults to black)
 * @returns Promise with Data URL of image with background removed
 */
export const removeBackgroundWithBodyPix = async (
  image: HTMLImageElement,
  backgroundColor: string = '#000000'
): Promise<string> => {
  try {
    console.log('🎭 Starting BodyPix segmentation');
    
    // Resize image if it's too large to avoid WebGL context lost errors
    const processedImage = await resizeImageIfNeeded(image);
    
    // Load model if needed
    const model = await getBodyPixModel();
    
    // Create output canvas with same dimensions as input
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = processedImage.width;
    outputCanvas.height = processedImage.height;
    const ctx = outputCanvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not get canvas context');
    }
    
    // First create a temporary canvas for the segmentation visualization
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = processedImage.width;
    tempCanvas.height = processedImage.height;
    const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
    if (!tempCtx) {
      throw new Error('Could not get temporary canvas context');
    }
    
    // Draw original image to temp canvas for analysis
    tempCtx.drawImage(processedImage, 0, 0);
    
    // Parse background color
    const bgColor = backgroundColor.startsWith('#') ? 
      backgroundColor : '#000000';
    
    // Run person segmentation with carefully tuned parameters
    const segmentation = await model.segmentPerson(processedImage, {
      flipHorizontal: false,
      internalResolution: 'high',
      segmentationThreshold: 0.3, // Lower threshold to capture extremities better
      maxDetections: 1,
      scoreThreshold: 0.2 // Lower threshold to be more inclusive
    });
    
    // Create a specialized mask focusing on capturing the full person
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = processedImage.width;
    maskCanvas.height = processedImage.height;
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    
    if (!maskCtx) {
      throw new Error('Could not get mask canvas context');
    }
    
    // Create an alpha mask based on the segmentation
    const maskData = maskCtx.createImageData(maskCanvas.width, maskCanvas.height);
    const maskPixels = maskData.data;
    
    // Pre-compute a dilated version of the mask for edge treatment
    const dilatedMask = dilateSegmentationMask(segmentation.data, maskCanvas.width, maskCanvas.height, 3);
    
    // Apply additional dilation specifically to the lower part of the image (feet area)
    const footAreaMask = new Uint8Array(segmentation.data);
    const footAreaHeight = Math.floor(maskCanvas.height * 0.3); // Focus on bottom 30% for feet
    const footAreaStartY = maskCanvas.height - footAreaHeight;
    
    // Special dilation just for the foot area
    for (let iter = 0; iter < 4; iter++) { // Increased iterations for feet
      const copyMask = new Uint8Array(footAreaMask);
      
      for (let y = footAreaStartY; y < maskCanvas.height; y++) {
        for (let x = 0; x < maskCanvas.width; x++) {
          const idx = y * maskCanvas.width + x;
          
          // Check wider radius for feet - looking horizontally further
          let hasForegroundNeighbor = false;
          
          // Check wider horizontal range
          for (let dx = -7; dx <= 7; dx++) { // Wider range for feet
            for (let dy = -4; dy <= 4; dy++) { // Taller range for feet
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < maskCanvas.width && ny >= footAreaStartY && ny < maskCanvas.height) {
                const neighborIdx = ny * maskCanvas.width + nx;
                if (segmentation.data[neighborIdx] === 1) {
                  hasForegroundNeighbor = true;
                  break;
                }
              }
            }
            if (hasForegroundNeighbor) break;
          }
          
          if (hasForegroundNeighbor) {
            footAreaMask[idx] = 1;
          }
        }
      }
      
      // Update the mask for the next iteration
      for (let i = 0; i < footAreaMask.length; i++) {
        footAreaMask[i] = copyMask[i];
      }
    }
    
    // Additional special handling for hands/fingers (upper part of the image)
    const handAreaMask = new Uint8Array(segmentation.data);
    const handAreaHeight = Math.floor(maskCanvas.height * 0.4); // Focus on top 40% for hands
    const handAreaStartY = 0;
    const handAreaEndY = handAreaStartY + handAreaHeight;

    // Special dilation just for hand/finger areas
    for (let iter = 0; iter < 3; iter++) {
      const copyMask = new Uint8Array(handAreaMask);
      
      for (let y = handAreaStartY; y < handAreaEndY; y++) {
        for (let x = 0; x < maskCanvas.width; x++) {
          const idx = y * maskCanvas.width + x;
          
          // Check wider radius for fingers - looking horizontally further
          let hasForegroundNeighbor = false;
          
          // Check wider horizontal range for fingers
          for (let dx = -6; dx <= 6; dx++) {
            for (let dy = -3; dy <= 3; dy++) {
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < maskCanvas.width && ny >= handAreaStartY && ny < handAreaEndY) {
                const neighborIdx = ny * maskCanvas.width + nx;
                if (segmentation.data[neighborIdx] === 1) {
                  hasForegroundNeighbor = true;
                  break;
                }
              }
            }
            if (hasForegroundNeighbor) break;
          }
          
          if (hasForegroundNeighbor) {
            handAreaMask[idx] = 1;
          }
        }
      }
      
      // Update the mask for the next iteration
      for (let i = 0; i < handAreaMask.length; i++) {
        handAreaMask[i] = copyMask[i];
      }
    }

    // Merge the hand-specific dilation with the main dilation
    for (let i = 0; i < dilatedMask.length; i++) {
      if (handAreaMask[i] === 1) {
        dilatedMask[i] = 1;
      }
    }
    
    // Initialize all mask pixels as transparent
    for (let i = 0; i < maskPixels.length; i += 4) {
      maskPixels[i] = 0;     // R
      maskPixels[i + 1] = 0; // G
      maskPixels[i + 2] = 0; // B
      maskPixels[i + 3] = 0; // Alpha (fully transparent)
    }
    
    // Apply feathered edges to the alpha mask
    for (let y = 0; y < maskCanvas.height; y++) {
      for (let x = 0; x < maskCanvas.width; x++) {
        const idx = (y * maskCanvas.width + x);
        const pixelIdx = idx * 4;
        
        if (segmentation.data[idx] === 1) {
          // This is part of the person - make it fully opaque
          maskPixels[pixelIdx + 3] = 255; // Fully opaque
        } else if (dilatedMask[idx] === 1) {
          // This is in the dilated region but not in the original mask - apply feathering
          // Calculate distance from the edge (approximation)
          let edgeDistance = 0;
          
          // Search for the closest foreground pixel
          for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < maskCanvas.width && ny >= 0 && ny < maskCanvas.height) {
                const neighborIdx = ny * maskCanvas.width + nx;
                if (segmentation.data[neighborIdx] === 1) {
                  const distance = Math.sqrt(dx * dx + dy * dy);
                  if (edgeDistance === 0 || distance < edgeDistance) {
                    edgeDistance = distance;
                  }
                }
              }
            }
          }
          
          if (edgeDistance > 0) {
            // Apply feathering - softer at edges for a natural look
            const alpha = Math.max(0, 255 * (1 - edgeDistance / 4));
            maskPixels[pixelIdx + 3] = alpha;
          }
        }
      }
    }
    
    // Apply the mask to the maskCanvas
    maskCtx.putImageData(maskData, 0, 0);
    
    // Special treatment for concave areas (armpits, crotch)
    // Clean up these hard-to-segment regions
    const concaveCleanupCanvas = document.createElement('canvas');
    concaveCleanupCanvas.width = maskCanvas.width;
    concaveCleanupCanvas.height = maskCanvas.height;
    const concaveCtx = concaveCleanupCanvas.getContext('2d', { willReadFrequently: true });

    if (concaveCtx) {
      // Copy the current mask
      concaveCtx.drawImage(maskCanvas, 0, 0);
      const concaveData = concaveCtx.getImageData(0, 0, concaveCleanupCanvas.width, concaveCleanupCanvas.height);
      const concavePixels = concaveData.data;

      // Define the armpit regions (upper 30-50% of the image, 20-40% from center on both sides)
      const armpit1StartX = Math.floor(maskCanvas.width * 0.2);
      const armpit1EndX = Math.floor(maskCanvas.width * 0.4);
      const armpit2StartX = Math.floor(maskCanvas.width * 0.6);
      const armpit2EndX = Math.floor(maskCanvas.width * 0.8);
      const armpitStartY = Math.floor(maskCanvas.height * 0.3);
      const armpitEndY = Math.floor(maskCanvas.height * 0.5);

      // Define the crotch region (middle 60-70% of the image, 40-60% from top)
      const crotchStartX = Math.floor(maskCanvas.width * 0.4);
      const crotchEndX = Math.floor(maskCanvas.width * 0.6);
      const crotchStartY = Math.floor(maskCanvas.height * 0.6);
      const crotchEndY = Math.floor(maskCanvas.height * 0.7);

      // Process armpit regions - fill in gaps
      for (let y = armpitStartY; y < armpitEndY; y++) {
        for (let x = armpit1StartX; x < armpit1EndX; x++) {
          const idx = (y * maskCanvas.width + x) * 4;
          // Check if this is a gap (transparent pixel) with opaque pixels on opposite sides
          if (concavePixels[idx + 3] < 50) { 
            // Look for opaque pixels in horizontal directions
            let leftOpaque = false;
            let rightOpaque = false;
            
            // Check to the left
            for (let nx = x - 1; nx >= armpit1StartX; nx--) {
              const nidx = (y * maskCanvas.width + nx) * 4;
              if (concavePixels[nidx + 3] > 200) {
                leftOpaque = true;
                break;
              }
            }
            
            // Check to the right
            for (let nx = x + 1; nx < armpit1EndX; nx++) {
              const nidx = (y * maskCanvas.width + nx) * 4;
              if (concavePixels[nidx + 3] > 200) {
                rightOpaque = true;
                break;
              }
            }
            
            // If opaque pixels on both sides, fill in the gap
            if (leftOpaque && rightOpaque) {
              concavePixels[idx + 3] = 255; // Make opaque
            }
          }
        }
        
        // Process the second armpit region
        for (let x = armpit2StartX; x < armpit2EndX; x++) {
          const idx = (y * maskCanvas.width + x) * 4;
          if (concavePixels[idx + 3] < 50) {
            let leftOpaque = false;
            let rightOpaque = false;
            
            // Check to the left
            for (let nx = x - 1; nx >= armpit2StartX; nx--) {
              const nidx = (y * maskCanvas.width + nx) * 4;
              if (concavePixels[nidx + 3] > 200) {
                leftOpaque = true;
                break;
              }
            }
            
            // Check to the right
            for (let nx = x + 1; nx < armpit2EndX; nx++) {
              const nidx = (y * maskCanvas.width + nx) * 4;
              if (concavePixels[nidx + 3] > 200) {
                rightOpaque = true;
                break;
              }
            }
            
            if (leftOpaque && rightOpaque) {
              concavePixels[idx + 3] = 255;
            }
          }
        }
      }
      
      // Process crotch region - fill in gaps
      for (let y = crotchStartY; y < crotchEndY; y++) {
        for (let x = crotchStartX; x < crotchEndX; x++) {
          const idx = (y * maskCanvas.width + x) * 4;
          if (concavePixels[idx + 3] < 50) {
            let topOpaque = false;
            let bottomOpaque = false;
            
            // Check above
            for (let ny = y - 1; ny >= crotchStartY; ny--) {
              const nidx = (ny * maskCanvas.width + x) * 4;
              if (concavePixels[nidx + 3] > 200) {
                topOpaque = true;
                break;
              }
            }
            
            // Check below
            for (let ny = y + 1; ny < crotchEndY; ny++) {
              const nidx = (ny * maskCanvas.width + x) * 4;
              if (concavePixels[nidx + 3] > 200) {
                bottomOpaque = true;
                break;
              }
            }
            
            if (topOpaque && bottomOpaque) {
              concavePixels[idx + 3] = 255;
            }
          }
        }
      }
      
      // Apply the corrected concave areas
      concaveCtx.putImageData(concaveData, 0, 0);
      
      // Blend the concave corrections with the mask
      maskCtx.globalCompositeOperation = 'source-over';
      maskCtx.drawImage(concaveCleanupCanvas, 0, 0);
      maskCtx.globalCompositeOperation = 'source-over';
    }
    
    // Apply a slight blur for smoother edges
    maskCtx.filter = 'blur(1px)';
    maskCtx.drawImage(maskCanvas, 0, 0);
    maskCtx.filter = 'none';
    
    // Final image composition - apply the mask to the original image
    ctx.drawImage(processedImage, 0, 0);
    
    // Apply the mask (keeps only the person)
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(maskCanvas, 0, 0);
    
    // Get the masked person image
    const maskedPerson = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const maskedPixels = maskedPerson.data;
    
    // Clean up any halo effects and additional background
    for (let y = 0; y < outputCanvas.height; y++) {
      for (let x = 0; x < outputCanvas.width; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        const r = maskedPixels[idx];
        const g = maskedPixels[idx + 1];
        const b = maskedPixels[idx + 2];
        const a = maskedPixels[idx + 3];
        
        // If this is a semi-transparent pixel (possible halo or edge artifact)
        if (a > 0 && a < 245) {
          // Check if it's a white/bright halo
          const isWhitish = r > 200 && g > 200 && b > 200;
          
          // Check if it's orangish/yellowish (common halo artifacts)
          const isOrangeYellow = 
            r > 180 && // High red
            g > 100 && // Medium-high green
            b < r - 40; // Blue significantly lower than red
          
          // Check if it's background that looks like the floor or wall
          const isBackgroundColor = 
            // Beige/tan floor color
            (r > 180 && g > 160 && b > 120 && Math.abs(r-g) < 40) ||
            // Gray/blue wall color
            (r > 120 && r < 200 && g > 120 && g < 200 && b > 120 && b < 200 && Math.abs(r-g) < 30 && Math.abs(g-b) < 30);
          
          if (isWhitish || isOrangeYellow || isBackgroundColor) {
            // Reduce the alpha more aggressively for these unwanted colors
            maskedPixels[idx + 3] = Math.max(0, a - 200);
          }
        }
      }
    }
    
    // Additional border cleanup pass - completely remove the thin border
    // This works by detecting edges and aggressively removing background colors at the edges
    for (let y = 0; y < outputCanvas.height; y++) {
      for (let x = 0; x < outputCanvas.width; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        // Only process semi-transparent pixels that might be part of the border
        if (maskedPixels[idx + 3] > 0 && maskedPixels[idx + 3] < 250) {
          // Check if this is potentially an edge pixel by looking for nearby transparent pixels
          const isEdgePixel = isNearTransparency(maskedPixels, x, y, outputCanvas.width, outputCanvas.height);
          
          if (isEdgePixel) {
            // Get RGB values
            const r = maskedPixels[idx];
            const g = maskedPixels[idx + 1];
            const b = maskedPixels[idx + 2];
            
            // Calculate luminance to check if this is likely background versus person
            const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
            
            // More conservative check for background colors to avoid removing actual body parts
            const isLikelyBackground = 
              // Bright white areas (typical of door/wall highlight) using luminance
              (luminance > 210) ||
              // Wall colors (light gray-blue) - more specific now
              (r > 160 && g > 160 && b > 160 && Math.abs(r-g) < 15 && Math.abs(g-b) < 15 && Math.abs(r-b) < 15) ||
              // Floor colors (beige/tan) - more specific now
              (r > 180 && g > 150 && b > 100 && r > g && g > b && r-b > 50) ||
              // Door color (white)
              (r > 220 && g > 220 && b > 220);
            
            // Protect dark clothing colors from being removed
            const isDarkClothing = 
              // Navy blue/black shirt
              (r < 80 && g < 80 && b < 100 && b >= r && b >= g) ||
              // Dark blue shorts 
              (r < 100 && g < 100 && b > Math.max(r, g) && b < 150);
            
            // Enhanced skin tone detection to protect skin from removal
            const isSkinTone = 
              // Typical skin color ranges
              (r > 120 && g > 80 && b > 60 && // Lower bounds
               r > g && g > b && // Typical skin color pattern
               r-b > 15 && // Red-blue difference typical in skin
               r/g < 1.6); // Not too orange/red (prevents removing actual skin)
            
            // If edge pixel is likely background AND not clothing or skin, remove it
            if (isLikelyBackground && !isDarkClothing && !isSkinTone) {
              maskedPixels[idx + 3] = 0; // Make fully transparent
            }
            
            // Special case for very thin edge halos - more aggressive with any partly transparent edge
            const isVeryEdge = isVeryCloseToTransparency(maskedPixels, x, y, outputCanvas.width, outputCanvas.height);
            if (isVeryEdge && maskedPixels[idx + 3] < 220 && !isSkinTone && !isDarkClothing) {
              // Remove very edge pixels with partial transparency
              maskedPixels[idx + 3] = 0;
            }
          }
        }
      }
    }
    
    // Apply the special edge detection + halo cleanup
    for (let pass = 0; pass < 2; pass++) { // Run two passes for better results
      // Final cleanup pass - one more targeted edge clean
      // This final pass looks for single-pixel-wide outlines and removes them
      for (let y = 2; y < outputCanvas.height - 2; y++) {
        for (let x = 2; x < outputCanvas.width - 2; x++) {
          const idx = (y * outputCanvas.width + x) * 4;
          
          // Only process semi-transparent pixels at the very edge
          if (maskedPixels[idx + 3] > 0 && maskedPixels[idx + 3] < 230 && 
              isVeryCloseToTransparency(maskedPixels, x, y, outputCanvas.width, outputCanvas.height)) {
            
            // Get RGB values
            const r = maskedPixels[idx];
            const g = maskedPixels[idx + 1];
            const b = maskedPixels[idx + 2];
            
            // Calculate color distances from typical skin and clothing colors
            const skinDistance = Math.sqrt(
              Math.pow(r - 200, 2) + // Typical skin red value
              Math.pow(g - 150, 2) + // Typical skin green value
              Math.pow(b - 130, 2)   // Typical skin blue value
            );
            
            const shirtDistance = Math.sqrt(
              Math.pow(r - 50, 2) + // Typical dark shirt red value
              Math.pow(g - 50, 2) + // Typical dark shirt green value
              Math.pow(b - 70, 2)   // Typical dark shirt blue value
            );
            
            const shortsDistance = Math.sqrt(
              Math.pow(r - 60, 2) + // Typical shorts red value
              Math.pow(g - 60, 2) + // Typical shorts green value
              Math.pow(b - 100, 2)  // Typical shorts blue value
            );
            
            // If this pixel is far from body colors, it's likely background
            if (skinDistance > 80 && shirtDistance > 80 && shortsDistance > 80) {
              maskedPixels[idx + 3] = 0; // Make fully transparent
            }
          }
        }
      }
    }

    // Now restore any body pixels that might have been accidentally removed
    // This pass looks for isolated transparent pixels surrounded by body pixels
    for (let y = 1; y < outputCanvas.height - 1; y++) {
      for (let x = 1; x < outputCanvas.width - 1; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        
        // Only process transparent or nearly transparent pixels
        if (maskedPixels[idx + 3] < 50) {
          // Count opaque neighbors (body pixels)
          let opaqueNeighborCount = 0;
          let avgR = 0, avgG = 0, avgB = 0, avgA = 0;
          let neighborCount = 0;
          
          // Check in a 3x3 grid around the pixel
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue; // Skip the center
              
              const nx = x + dx;
              const ny = y + dy;
              
              if (nx >= 0 && nx < outputCanvas.width && ny >= 0 && ny < outputCanvas.height) {
                const neighborIdx = (ny * outputCanvas.width + nx) * 4;
                
                // If neighbor is significantly opaque
                if (maskedPixels[neighborIdx + 3] > 200) {
                  opaqueNeighborCount++;
                  avgR += maskedPixels[neighborIdx];
                  avgG += maskedPixels[neighborIdx + 1];
                  avgB += maskedPixels[neighborIdx + 2];
                  avgA += maskedPixels[neighborIdx + 3];
                  neighborCount++;
                }
              }
            }
          }
          
          // If surrounded by body pixels (at least 6 of 8 neighbors are opaque)
          // This is likely a body pixel that was mistakenly made transparent
          if (opaqueNeighborCount >= 6 && neighborCount > 0) {
            // Calculate average color of neighbors
            avgR = Math.round(avgR / neighborCount);
            avgG = Math.round(avgG / neighborCount);
            avgB = Math.round(avgB / neighborCount);
            avgA = Math.round(avgA / neighborCount);
            
            // Restore this pixel with average neighbor color
            maskedPixels[idx] = avgR;
            maskedPixels[idx + 1] = avgG;
            maskedPixels[idx + 2] = avgB;
            maskedPixels[idx + 3] = avgA;
          }
        }
      }
    }

    // One final edge smoothing pass to ensure natural-looking edges
    for (let y = 1; y < outputCanvas.height - 1; y++) {
      for (let x = 1; x < outputCanvas.width - 1; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        
        // Only process semi-transparent edge pixels
        if (maskedPixels[idx + 3] > 0 && maskedPixels[idx + 3] < 240 && 
            isVeryCloseToTransparency(maskedPixels, x, y, outputCanvas.width, outputCanvas.height)) {
          
          // Get the current color
          const r = maskedPixels[idx];
          const g = maskedPixels[idx + 1];
          const b = maskedPixels[idx + 2];
          
          // Check if this is likely a person edge by calculating color distances
          const skinDistance = Math.sqrt(
            Math.pow(r - 200, 2) + Math.pow(g - 150, 2) + Math.pow(b - 130, 2)
          );
          
          const clothingDistance = Math.min(
            Math.sqrt(Math.pow(r - 50, 2) + Math.pow(g - 50, 2) + Math.pow(b - 70, 2)), // Shirt
            Math.sqrt(Math.pow(r - 60, 2) + Math.pow(g - 60, 2) + Math.pow(b - 100, 2)) // Shorts
          );
          
          // If this is definitely not a person color
          if (skinDistance > 100 && clothingDistance > 100) {
            // It's likely a background edge artifact - remove it
            maskedPixels[idx + 3] = 0;
          } else if (maskedPixels[idx + 3] < 80) {
            // For very faint edges of actual body parts, boost opacity a bit for smoother appearance
            maskedPixels[idx + 3] = Math.min(80, maskedPixels[idx + 3] + 30);
          }
        }
      }
    }

    // Special targeted processing for between-legs/crotch area
    // This is a known problem area where background often remains
    const crotchAreaYStart = Math.floor(outputCanvas.height * 0.55); // Start a bit below middle
    const crotchAreaYEnd = Math.floor(outputCanvas.height * 0.75);   // End at about 3/4 down
    const crotchAreaXCenter = Math.floor(outputCanvas.width * 0.5);  // Center of image
    const crotchAreaXSpan = Math.floor(outputCanvas.width * 0.15);   // Width of area to check

    // Analyze the between-legs region to detect leg boundaries
    const leftLegX = crotchAreaXCenter - crotchAreaXSpan;
    const rightLegX = crotchAreaXCenter + crotchAreaXSpan;
    const legBoundaries = {
      leftMost: outputCanvas.width,
      rightMost: 0
    };

    // Find the inner edges of the legs
    for (let y = crotchAreaYStart; y < crotchAreaYEnd; y++) {
      // Look for left leg edge (scanning from center to left)
      let foundLeftLeg = false;
      for (let x = crotchAreaXCenter; x >= leftLegX; x--) {
        const idx = (y * outputCanvas.width + x) * 4;
        if (maskedPixels[idx + 3] > 200) { // Found opaque pixel
          if (!foundLeftLeg) {
            foundLeftLeg = true;
            legBoundaries.rightMost = Math.max(legBoundaries.rightMost, x);
          }
        } else if (foundLeftLeg) {
          break; // We've moved past the leg edge
        }
      }
      
      // Look for right leg edge (scanning from center to right)
      let foundRightLeg = false;
      for (let x = crotchAreaXCenter; x <= rightLegX; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        if (maskedPixels[idx + 3] > 200) { // Found opaque pixel
          if (!foundRightLeg) {
            foundRightLeg = true;
            legBoundaries.leftMost = Math.min(legBoundaries.leftMost, x);
          }
        } else if (foundRightLeg) {
          break; // We've moved past the leg edge
        }
      }
    }

    // With leg boundaries identified, clear everything between the legs
    for (let y = crotchAreaYStart; y < crotchAreaYEnd; y++) {
      // Search range with a small buffer to avoid cutting into the legs
      const searchLeftX = Math.min(legBoundaries.rightMost + 2, crotchAreaXCenter);
      const searchRightX = Math.max(legBoundaries.leftMost - 2, crotchAreaXCenter);
      
      // Clear everything between legs, especially near the upper thigh area
      for (let x = searchLeftX; x <= searchRightX; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        
        // Make all pixels in the between-legs area fully transparent
        // unless they are very clearly leg pixels (protection against over-removal)
        const r = maskedPixels[idx];
        const g = maskedPixels[idx + 1];
        const b = maskedPixels[idx + 2];
        
        // Check if this could be a dark background area or a shadow
        const isLikelyBackground = 
          (r < 130 && g < 130 && b < 130) || // Dark area
          (Math.abs(r - g) < 20 && Math.abs(g - b) < 20 && Math.abs(r - b) < 20); // Grayish
        
        // Only make transparent if it's likely background or already partly transparent
        if (isLikelyBackground || maskedPixels[idx + 3] < 220) {
          maskedPixels[idx + 3] = 0;
        }
      }
    }

    // Apply the cleaned-up image data
    ctx.putImageData(maskedPerson, 0, 0);
    
    // Now add the background color
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
    
    // ENHANCED EDGE CLEANUP: Remove any remaining background outline/halo
    // This final pass specifically targets the thin outline that often remains around the person
    ctx.globalCompositeOperation = 'source-over';
    const finalImage = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const finalPixels = finalImage.data;
    
    // First identify the person's silhouette edge pixels
    const edgePixels: {x: number, y: number}[] = [];
    for (let y = 0; y < outputCanvas.height; y++) {
      for (let x = 0; x < outputCanvas.width; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        
        // Look for pixels that have some opacity but are close to transparent areas
        if (finalPixels[idx + 3] > 20 && finalPixels[idx + 3] < 250) {
          // Check if this is an edge pixel by looking for adjacent transparent pixels
          let isEdge = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < outputCanvas.width && ny >= 0 && ny < outputCanvas.height) {
                const neighborIdx = (ny * outputCanvas.width + nx) * 4;
                // Check if neighbor is transparent or background
                if (finalPixels[neighborIdx + 3] < 10) {
                  isEdge = true;
                  break;
                }
              }
            }
            if (isEdge) break;
          }
          
          if (isEdge) {
            edgePixels.push({x, y});
          }
        }
      }
    }
    
    // Now process each edge pixel to determine if it's background outline or actual person
    for (const {x, y} of edgePixels) {
      const idx = (y * outputCanvas.width + x) * 4;
      const r = finalPixels[idx];
      const g = finalPixels[idx + 1];
      const b = finalPixels[idx + 2];
      const a = finalPixels[idx + 3];
      
      // Calculate luminance to check if this is likely background versus person
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
      
      // Calculate color distances from expected person colors
      // Skin tone distance
      const skinDistance = Math.sqrt(
        Math.pow(r - 210, 2) + // Typical light skin red value
        Math.pow(g - 170, 2) + // Typical light skin green value
        Math.pow(b - 140, 2)   // Typical light skin blue value
      );
      
      // Dark clothing distance (blue/black shirt and shorts)
      const darkClothingDistance = Math.sqrt(
        Math.pow(r - 50, 2) + 
        Math.pow(g - 50, 2) + 
        Math.pow(b - 80, 2)
      );
      
      // Find nearest fully opaque pixel to check if this pixel should be kept
      let nearestOpaqueColor = {r: 0, g: 0, b: 0, distance: 999};
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (dx === 0 && dy === 0) continue;
          
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < outputCanvas.width && ny >= 0 && ny < outputCanvas.height) {
            const neighborIdx = (ny * outputCanvas.width + nx) * 4;
            // Find fully opaque neighbors
            if (finalPixels[neighborIdx + 3] > 250) {
              const nr = finalPixels[neighborIdx];
              const ng = finalPixels[neighborIdx + 1];
              const nb = finalPixels[neighborIdx + 2];
              const distance = Math.sqrt(dx*dx + dy*dy);
              
              if (distance < nearestOpaqueColor.distance) {
                nearestOpaqueColor = {r: nr, g: ng, b: nb, distance};
              }
            }
          }
        }
      }
      
      // Check if this pixel matches wall/door/floor background colors
      const isBackgroundColor = 
        // Light wall/door colors
        (r > 200 && g > 200 && b > 200) || 
        // Gray wall colors
        (Math.abs(r - g) < 15 && Math.abs(g - b) < 15 && Math.abs(r - b) < 15 && luminance > 150) ||
        // Tan/beige floor colors
        (r > 180 && g > 160 && b > 120 && r > g && g > b && r - b > 40);
      
      // Detect thin halo effect - usually 1-2 pixels wide
      const isOutlinePixel = a < 220 && 
        ((skinDistance > 70 && darkClothingDistance > 70) || isBackgroundColor);
      
      // If it looks like background outline/halo and not actual person edge
      if (isOutlinePixel) {
        // Make fully transparent
        finalPixels[idx + 3] = 0;
      } 
      // If it's a fuzzy edge that should be kept but enhanced
      else if (a < 180 && (skinDistance < 100 || darkClothingDistance < 100)) {
        // For actual person edges, boost opacity and blend color with nearest opaque
        if (nearestOpaqueColor.distance < 10) {
          // Blend with nearest opaque color for smoother transition
          finalPixels[idx] = Math.round(0.7 * nearestOpaqueColor.r + 0.3 * r);
          finalPixels[idx + 1] = Math.round(0.7 * nearestOpaqueColor.g + 0.3 * g);
          finalPixels[idx + 2] = Math.round(0.7 * nearestOpaqueColor.b + 0.3 * b);
          finalPixels[idx + 3] = Math.min(220, a + 40); // Boost opacity for smoother edge
        }
      }
    }
    
    // Apply our enhanced edge cleanup
    ctx.putImageData(finalImage, 0, 0);
    
    // ADDITIONAL AGGRESSIVE EDGE CLEANUP PASS
    // This pass specifically targets remaining background pixels at edges
    const aggressiveFinalImage = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const aggressivePixels = aggressiveFinalImage.data;
    
    // Analyze wider edges to catch any remaining background
    for (let y = 0; y < outputCanvas.height; y++) {
      for (let x = 0; x < outputCanvas.width; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        
        // Only process pixels with some opacity (not already transparent)
        if (aggressivePixels[idx + 3] > 5) {
          // Check if this is an edge pixel (more aggressive - up to 4 pixels from edge)
          const isEdgePixel = isWithinDistanceOfTransparency(aggressivePixels, x, y, outputCanvas.width, outputCanvas.height, 4);
          
          if (isEdgePixel) {
            const r = aggressivePixels[idx];
            const g = aggressivePixels[idx + 1];
            const b = aggressivePixels[idx + 2];
            const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
            
            // Enhanced detection of floor and door frame colors
            const isFloorColor = 
              // Beige/tan floor with variations
              (r > 160 && g > 140 && b > 110 && 
               r >= g && g >= b && // Floor color pattern
               r - b > 30); // Red-blue difference in floor tiles
               
            const isDoorFrameColor = 
              // White/off-white door frame
              (r > 190 && g > 190 && b > 180 && 
               Math.abs(r - g) < 20) || // Door frame is usually white/off-white
              // Gray-blue door/wall color
              (r > 140 && r < 200 && 
               g > 140 && g < 200 && 
               b > 140 && b < 200 && 
               Math.abs(r - g) < 25 && Math.abs(g - b) < 25 && 
               luminance > 140); // Use luminance to help identify door/wall
            
            // Calculate distance from skin and clothing colors
            const skinDistScore = Math.sqrt(
              Math.pow(r - 210, 2) + 
              Math.pow(g - 170, 2) + 
              Math.pow(b - 140, 2)
            );
            
            const clothingDistScore = Math.sqrt(
              Math.pow(r - 60, 2) + 
              Math.pow(g - 60, 2) + 
              Math.pow(b - 80, 2)
            );
            
            // More aggressive removal of background colors at edges
            if ((isFloorColor || isDoorFrameColor || 
                (skinDistScore > 60 && clothingDistScore > 60)) &&
                aggressivePixels[idx + 3] < 240) {
              // Fully remove edges that match background colors
              aggressivePixels[idx + 3] = 0;
            }
            
            // Special handling for floor area (bottom 15% of image)
            if (y > outputCanvas.height * 0.85) {
              // More aggressive with the bottom area (feet/floor)
              // If not clearly foot skin color and partially transparent
              if (!(r > 180 && g > 130 && b > 110 && r > g && g > b) && 
                  aggressivePixels[idx + 3] < 240) {
                aggressivePixels[idx + 3] = 0;
              }
            }
          }
        }
      }
    }
    
    // Apply the aggressive edge cleanup
    ctx.putImageData(aggressiveFinalImage, 0, 0);
    
    // RADICAL BACKGROUND ELIMINATION 
    // This final approach ensures absolute removal of any background
    const radicalCleanupImage = ctx.getImageData(0, 0, outputCanvas.width, outputCanvas.height);
    const radicalPixels = radicalCleanupImage.data;
    
    // 1. Create a safe zone mask around detected body parts
    const bodyMask = new Uint8Array(outputCanvas.width * outputCanvas.height);
    
    // First mark pixels that are definitely the person (fully opaque)
    for (let y = 0; y < outputCanvas.height; y++) {
      for (let x = 0; x < outputCanvas.width; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        if (radicalPixels[idx + 3] > 240) { // Definitely person pixels (fully opaque)
          bodyMask[y * outputCanvas.width + x] = 1;
        }
      }
    }
    
    // Shrink the person mask slightly to ensure tight boundaries
    // This creates a slightly tighter silhouette
    const tightBodyMask = new Uint8Array(bodyMask);
    for (let y = 1; y < outputCanvas.height - 1; y++) {
      for (let x = 1; x < outputCanvas.width - 1; x++) {
        const idx = y * outputCanvas.width + x;
        if (bodyMask[idx] === 1) {
          // Check if this is an edge pixel by looking for non-body neighbors
          let isEdge = false;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < outputCanvas.width && ny >= 0 && ny < outputCanvas.height) {
                const neighborIdx = ny * outputCanvas.width + nx;
                if (bodyMask[neighborIdx] === 0) {
                  isEdge = true;
                  break;
                }
              }
            }
            if (isEdge) break;
          }
          
          // If it's an edge, shrink it (remove from tight mask)
          if (isEdge) {
            tightBodyMask[idx] = 0;
          }
        }
      }
    }
    
    // 2. Flood fill technique starting from all four edges of the image
    // This eliminates any isolated background sections
    const fillMask = new Uint8Array(outputCanvas.width * outputCanvas.height);
    
    // Queue for breadth-first flood fill
    const queue: [number, number][] = [];
    
    // Start with pixels at all four edges of the image
    // Top and bottom edges
    for (let x = 0; x < outputCanvas.width; x++) {
      queue.push([x, 0]); // Top edge
      queue.push([x, outputCanvas.height - 1]); // Bottom edge
      fillMask[0 * outputCanvas.width + x] = 1;
      fillMask[(outputCanvas.height - 1) * outputCanvas.width + x] = 1;
    }
    
    // Left and right edges
    for (let y = 0; y < outputCanvas.height; y++) {
      queue.push([0, y]); // Left edge
      queue.push([outputCanvas.width - 1, y]); // Right edge
      fillMask[y * outputCanvas.width + 0] = 1;
      fillMask[y * outputCanvas.width + (outputCanvas.width - 1)] = 1;
    }
    
    // Process the flood fill queue
    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      
      // Check all 4 neighboring pixels (up, right, down, left)
      const neighbors = [
        [x, y - 1], // up
        [x + 1, y], // right
        [x, y + 1], // down
        [x - 1, y]  // left
      ];
      
      for (const [nx, ny] of neighbors) {
        // Check if neighbor is within bounds
        if (nx >= 0 && nx < outputCanvas.width && ny >= 0 && ny < outputCanvas.height) {
          const nIdx = ny * outputCanvas.width + nx;
          
          // If not already filled and not in tight body mask
          if (fillMask[nIdx] === 0 && tightBodyMask[nIdx] === 0) {
            // Check if pixel is potentially background (partially transparent or matches floor/door)
            const pixelIdx = (ny * outputCanvas.width + nx) * 4;
            
            // Conditions to consider a pixel part of background:
            // 1. Already somewhat transparent
            const isPartiallyTransparent = radicalPixels[pixelIdx + 3] < 220;
            
            // 2. Matches floor/door colors even if not very transparent
            const r = radicalPixels[pixelIdx];
            const g = radicalPixels[pixelIdx + 1];
            const b = radicalPixels[pixelIdx + 2];
            
            const isFloorOrDoorColor = 
              // Floor colors
              (r > 150 && g > 130 && b > 100 && r >= g && g >= b) ||
              // Door/wall colors
              (r > 180 && g > 180 && b > 170 && Math.abs(r - g) < 20) ||
              // Gray wall
              (Math.abs(r - g) < 20 && Math.abs(g - b) < 20 && Math.abs(r - b) < 20 && r > 120);
            
            // If it's likely background or already somewhat transparent
            if (isPartiallyTransparent || isFloorOrDoorColor) {
              // Mark as filled (background)
              fillMask[nIdx] = 1;
              // Add to queue for further propagation
              queue.push([nx, ny]);
            }
          }
        }
      }
    }
    
    // 3. Apply the flood fill mask - make everything in the fill mask transparent
    for (let y = 0; y < outputCanvas.height; y++) {
      for (let x = 0; x < outputCanvas.width; x++) {
        const maskIdx = y * outputCanvas.width + x;
        const pixelIdx = maskIdx * 4;
        
        // If pixel is in fill mask (background) or not in body mask (outside person)
        if (fillMask[maskIdx] === 1 || tightBodyMask[maskIdx] === 0) {
          radicalPixels[pixelIdx + 3] = 0; // Make fully transparent
        }
      }
    }
    
    // 4. Final pass for any remaining isolated background
    // This checks if any remaining pixel should actually be transparent
    for (let y = 1; y < outputCanvas.height - 1; y++) {
      for (let x = 1; x < outputCanvas.width - 1; x++) {
        const idx = (y * outputCanvas.width + x) * 4;
        
        // Only process semi-transparent pixels
        if (radicalPixels[idx + 3] > 0 && radicalPixels[idx + 3] < 240) {
          const r = radicalPixels[idx];
          const g = radicalPixels[idx + 1];
          const b = radicalPixels[idx + 2];
          
          // Distance from skin and clothing colors
          const skinDistance = Math.sqrt(
            Math.pow(r - 210, 2) + 
            Math.pow(g - 170, 2) + 
            Math.pow(b - 140, 2)
          );
          
          const clothingDistance = Math.sqrt(
            Math.pow(r - 60, 2) + 
            Math.pow(g - 60, 2) + 
            Math.pow(b - 80, 2)
          );
          
          // If it's likely not skin or clothing, remove it
          if (skinDistance > 70 && clothingDistance > 70) {
            // Check if it matches floor or door colors
            if ((r > 150 && g > 130 && b > 100) ||       // Floor
                (r > 180 && g > 180 && b > 170) ||       // Door
                (Math.abs(r - g) < 15 && Math.abs(g - b) < 15)) {  // Wall
              radicalPixels[idx + 3] = 0;
            }
          }
        }
      }
    }
    
    // Apply the radical cleanup
    ctx.putImageData(radicalCleanupImage, 0, 0);
    
    // Reset composite operation
    ctx.globalCompositeOperation = 'source-over';
    
    // Convert to data URL and return
    const dataUrl = outputCanvas.toDataURL('image/png');
    console.log('✅ BodyPix segmentation complete');
    return dataUrl;
  } catch (error) {
    console.error('Error with BodyPix segmentation:', error);
    throw error;
  }
};

/**
 * Dilates the segmentation mask to create smoother edges
 */
const dilateSegmentationMask = (
  mask: Uint8Array,
  width: number,
  height: number,
  iterations: number = 1
): Uint8Array => {
  // Create a copy of the mask to work with
  const dilatedMask = new Uint8Array(mask);
  
  // Apply dilation for the specified number of iterations
  for (let iter = 0; iter < iterations; iter++) {
    const tempMask = new Uint8Array(dilatedMask);
    
    // For each pixel, check its neighbors
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        
        // If any of the 8 neighbors is part of the foreground, make this pixel foreground too
        if (
          tempMask[idx - width - 1] === 1 || // top-left
          tempMask[idx - width] === 1 ||     // top
          tempMask[idx - width + 1] === 1 || // top-right
          tempMask[idx - 1] === 1 ||         // left
          tempMask[idx + 1] === 1 ||         // right
          tempMask[idx + width - 1] === 1 || // bottom-left
          tempMask[idx + width] === 1 ||     // bottom
          tempMask[idx + width + 1] === 1    // bottom-right
        ) {
          dilatedMask[idx] = 1;
        }
      }
    }
  }
  
  return dilatedMask;
};

/**
 * Resize image if it's too large to avoid WebGL memory issues
 */
const resizeImageIfNeeded = async (
  image: HTMLImageElement
): Promise<HTMLImageElement> => {
  const MAX_SIZE = 600; // Reduce max size for better compatibility
  
  if (image.width <= MAX_SIZE && image.height <= MAX_SIZE) {
    return image; // Image is already small enough
  }
  
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    let width = image.width;
    let height = image.height;
    
    // Calculate new dimensions while maintaining aspect ratio
    if (width > height) {
      height = Math.floor((height * MAX_SIZE) / width);
      width = MAX_SIZE;
    } else {
      width = Math.floor((width * MAX_SIZE) / height);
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
    resizedImage.onload = () => {
      console.log(`Resized image from ${image.width}x${image.height} to ${width}x${height}`);
      resolve(resizedImage);
    };
    resizedImage.onerror = () => resolve(image); // Fall back to original on error
    resizedImage.src = canvas.toDataURL('image/jpeg', 0.9);
  });
};

/**
 * Main export function for background removal using BodyPix
 * @param image Image to process
 * @param landmarks Optional pose landmarks (not used by BodyPix but kept for API compatibility)
 * @returns Data URL of processed image
 */
export const removeBackgroundBodyPix = async (
  image: HTMLImageElement,
  landmarks?: PoseLandmark[]
): Promise<string> => {
  try {
    // Log if landmarks are provided (not used by BodyPix but useful for debugging)
    if (landmarks && landmarks.length > 0) {
      console.log(`BodyPix segmentation with ${landmarks.length} landmarks available (supplementary)`);
    }
    
    return await removeBackgroundWithBodyPix(image);
  } catch (error) {
    console.error('BodyPix segmentation failed:', error);
    throw error;
  }
};

/**
 * Checks if a pixel is near any transparent pixels (within 2 pixel radius)
 * Used to identify edge pixels for more aggressive cleaning
 */
const isNearTransparency = (
  pixels: Uint8ClampedArray,
  x: number, 
  y: number,
  width: number,
  height: number,
  radius: number = 2
): boolean => {
  // Check in square pattern around the pixel
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      // Skip the center pixel
      if (dx === 0 && dy === 0) continue;
      
      const nx = x + dx;
      const ny = y + dy;
      
      // Check bounds
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const neighborIdx = (ny * width + nx) * 4;
        
        // If neighbor is fully transparent or nearly transparent
        if (pixels[neighborIdx + 3] < 10) {
          return true;
        }
      }
    }
  }
  
  return false;
};

/**
 * Checks if a pixel is immediately adjacent to fully transparent pixels
 * Used for identifying the very edge pixels of the person
 */
const isVeryCloseToTransparency = (
  pixels: Uint8ClampedArray,
  x: number, 
  y: number,
  width: number,
  height: number
): boolean => {
  // Check only immediate neighbors (1 pixel away)
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      // Skip the center pixel
      if (dx === 0 && dy === 0) continue;
      
      const nx = x + dx;
      const ny = y + dy;
      
      // Check bounds
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const neighborIdx = (ny * width + nx) * 4;
        
        // If neighbor is fully transparent
        if (pixels[neighborIdx + 3] === 0) {
          return true;
        }
      }
    }
  }
  
  return false;
};

/**
 * Checks if a pixel is within the specified distance of any transparent pixels
 * Used for more aggressive edge detection
 */
const isWithinDistanceOfTransparency = (
  pixels: Uint8ClampedArray,
  x: number, 
  y: number,
  width: number,
  height: number,
  maxDistance: number = 4
): boolean => {
  // Check in square pattern around the pixel
  for (let dy = -maxDistance; dy <= maxDistance; dy++) {
    for (let dx = -maxDistance; dx <= maxDistance; dx++) {
      // Skip the center pixel
      if (dx === 0 && dy === 0) continue;
      
      // Calculate actual distance
      const distance = Math.sqrt(dx*dx + dy*dy);
      
      // Only check pixels within the maxDistance
      if (distance <= maxDistance) {
        const nx = x + dx;
        const ny = y + dy;
        
        // Check bounds
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const neighborIdx = (ny * width + nx) * 4;
          
          // If neighbor is fully transparent or nearly transparent
          if (pixels[neighborIdx + 3] < 5) {
            return true;
          }
        }
      }
    }
  }
  
  return false;
}; 