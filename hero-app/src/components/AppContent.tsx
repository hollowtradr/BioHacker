'use client';

import React from 'react';
import Navbar from './Navbar';
import { useAuth } from '@/context/AuthContext';
import { isBrowser } from '@/utils/clientUtils';

/**
 * AppContent component handles the main content area and Navbar
 * This is a client component to avoid hydration issues
 */
export default function AppContent({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  
  // Simple loading indicator for very initial state
  if (loading && isBrowser()) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-t-2 border-yellow-500 border-solid rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-white text-sm">Loading...</p>
        </div>
      </div>
    );
  }
  
  return (
    <>
      <Navbar />
      <div className="w-full max-w-screen-2xl mx-auto relative">
        {children}
      </div>
      
      {/* Disclaimer Footer */}
      <footer className="w-full bg-black/50 backdrop-blur-md border-t border-gray-800 mt-16">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <p className="text-xs text-gray-500 text-center">
            Hero Form is a modeled visualization based on your input data. Metrics shown are projections and estimates, not verified medical or biometric measurements. Results may vary.
          </p>
          <div className="flex justify-center items-center gap-3 mt-2">
            <a href="/terms" className="text-xs text-gray-400 hover:text-white">Terms of Service</a>
            <span className="text-gray-600">•</span>
            <a href="/privacy" className="text-xs text-gray-400 hover:text-white">Privacy Policy</a>
          </div>
        </div>
      </footer>
    </>
  );
} 