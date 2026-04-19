'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';
import { isBrowser } from '@/utils/clientUtils';

/**
 * Component to properly load MediaPipe scripts with SSR support
 */
export default function MediaPipeLoader() {
  const [loaded, setLoaded] = useState(false);
  const [scriptError, setScriptError] = useState<Error | null>(null);

  useEffect(() => {
    // Check if MediaPipe has already been loaded
    if (isBrowser() && 'SelfieSegmentation' in window) {
      setLoaded(true);
      console.log('MediaPipe SelfieSegmentation already loaded');
    }
  }, []);

  // Don't render anything during SSR
  if (!isBrowser()) {
    return null;
  }

  return (
    <>
      <Script
        src="https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js"
        strategy="afterInteractive"
        onLoad={() => {
          console.log('MediaPipe SelfieSegmentation loaded');
          setLoaded(true);
        }}
        onError={(e) => {
          console.error('Error loading MediaPipe:', e);
          setScriptError(e as Error);
        }}
      />
      {!loaded && scriptError && (
        <div className="hidden">
          {/* Hidden warning about MediaPipe load error */}
          MediaPipe failed to load: {scriptError.message}
        </div>
      )}
    </>
  );
} 