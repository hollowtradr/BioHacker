'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { preloadSelfieSegmentationModel } from '@/utils/modelLoader';
import MediaPipeLoader from './MediaPipeLoader';
import { useAuth } from '@/context/AuthContext';
import { isBrowser, safeWindowAccess } from '@/utils/clientUtils';
import * as tf from '@tensorflow/tfjs';

// Import BodyPix dynamically to avoid SSR issues
let bodyPixPromise: Promise<typeof import('@tensorflow-models/body-pix')> | null = null;

// Track BodyPix model loading state
let bodyPixModelLoaded = false;
let bodyPixModelLoading = false;

/**
 * Dynamically import BodyPix to avoid SSR issues
 */
const getBodyPixModule = async () => {
  if (!bodyPixPromise) {
    bodyPixPromise = import('@tensorflow-models/body-pix');
  }
  return bodyPixPromise;
};

/**
 * Preloads the BodyPix model in the background
 */
const preloadBodyPixModel = async (): Promise<boolean> => {
  // Skip if already loaded or loading
  if (bodyPixModelLoaded || bodyPixModelLoading) {
    return bodyPixModelLoaded;
  }
  
  // Skip on server
  if (typeof window === 'undefined') {
    return false;
  }
  
  bodyPixModelLoading = true;
  
  try {
    console.log('🔄 Initializing TensorFlow.js...');
    
    // Initialize TensorFlow.js
    await tf.ready();
    
    // Try to use WebGL backend with CPU fallback
    try {
      await tf.setBackend('webgl');
      console.log('Using WebGL backend for TensorFlow.js');
    } catch (error) {
      console.warn('WebGL backend failed, trying CPU:', error);
      await tf.setBackend('cpu');
      console.log('Using CPU backend for TensorFlow.js');
    }
    
    console.log('🔄 TensorFlow.js initialized with backend:', tf.getBackend());
    console.log('🔄 Preloading BodyPix model...');
    
    // Dynamically import BodyPix
    const bodyPix = await getBodyPixModule();
    
    // Load the model with mobile-optimized settings
    await bodyPix.load({
      architecture: 'MobileNetV1',
      outputStride: 16,
      multiplier: 0.75,
      quantBytes: 2
    });
    
    bodyPixModelLoaded = true;
    console.log('✅ BodyPix model preloaded successfully');
    return true;
  } catch (error) {
    console.error('❌ Failed to preload BodyPix model:', error);
    return false;
  } finally {
    bodyPixModelLoading = false;
  }
};

/**
 * Client component to handle all browser-only initializations
 * This keeps them out of server components to avoid hydration issues
 */
export default function ClientInitializer() {
  const pathname = usePathname();
  const { loading: authLoading } = useAuth();
  const [showLoading, setShowLoading] = useState(false);
  
  // Show loading state after a short delay to prevent flash
  useEffect(() => {
    if (!authLoading || !isBrowser()) return;
    
    const timer = setTimeout(() => {
      setShowLoading(true);
    }, 300);
    
    return () => clearTimeout(timer);
  }, [authLoading]);
  
  // Preload ML models in the background after initial page load
  useEffect(() => {
    if (!isBrowser()) return;
    
    // Only preload on pages that might need background removal
    if (pathname === '/upload' || pathname === '/analyzing' || pathname === '/apex') {
      // Use requestIdleCallback to load models during browser idle time
      const requestIdleCallback = safeWindowAccess(
        () => window.requestIdleCallback || ((cb) => setTimeout(cb, 1000)),
        (cb) => setTimeout(cb, 1000)
      );
      
      const idleCallbackId = requestIdleCallback(async () => {
        try {
          console.log('🔄 Preloading ML models during browser idle time...');
          
          // Preload models in sequence, not parallel
          // First try to preload BodyPix as our primary segmentation model
          const bodyPixSuccess = await preloadBodyPixModel();
          
          // If BodyPix fails, try MediaPipe as fallback
          if (!bodyPixSuccess) {
            console.log('BodyPix failed to load, trying MediaPipe instead');
            await preloadSelfieSegmentationModel();
          } else {
            // If BodyPix succeeds, still preload MediaPipe as a backup
            try {
              await preloadSelfieSegmentationModel();
            } catch (mediaPipeError) {
              console.warn('MediaPipe preloading failed, but BodyPix is available:', mediaPipeError);
            }
          }
        } catch (error) {
          console.warn('Model preloading failed, will try again when needed:', error);
        }
      });
      
      return () => {
        // Safe cleanup
        if (isBrowser()) {
          if (window.cancelIdleCallback) {
            window.cancelIdleCallback(idleCallbackId);
          } else if (typeof idleCallbackId === 'number') {
            clearTimeout(idleCallbackId);
          }
        }
      };
    }
  }, [pathname]);

  // Only render loading overlay on client
  const loadingOverlay = isBrowser() && showLoading && authLoading ? (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-t-4 border-yellow-500 border-solid rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-white text-lg">Initializing app...</p>
      </div>
    </div>
  ) : null;

  return (
    <>
      <MediaPipeLoader />
      {loadingOverlay}
    </>
  );
} 