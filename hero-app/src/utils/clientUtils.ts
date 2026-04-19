/**
 * Utility functions for safely handling client-side operations
 */

import React from 'react';

/**
 * Check if code is running in a browser environment
 */
export const isBrowser = (): boolean => {
  return typeof window !== 'undefined';
};

/**
 * Check if localStorage is available
 */
export const isLocalStorageAvailable = (): boolean => {
  if (!isBrowser()) return false;
  
  try {
    const testKey = '__storage_test__';
    localStorage.setItem(testKey, testKey);
    localStorage.removeItem(testKey);
    return true;
  } catch (_) {
    return false;
  }
};

/**
 * Safe localStorage operations with fallbacks
 */
export const safeStorage = {
  get: <T>(key: string, defaultValue: T): T => {
    if (!isLocalStorageAvailable()) return defaultValue;
    
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
      console.warn(`Error getting item ${key} from localStorage:`, error);
      return defaultValue;
    }
  },
  
  set: <T>(key: string, value: T): boolean => {
    if (!isLocalStorageAvailable()) return false;
    
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn(`Error setting item ${key} in localStorage:`, error);
      return false;
    }
  },
  
  remove: (key: string): boolean => {
    if (!isLocalStorageAvailable()) return false;
    
    try {
      localStorage.removeItem(key);
      return true;
    } catch (error) {
      console.warn(`Error removing item ${key} from localStorage:`, error);
      return false;
    }
  }
};

/**
 * Safely access window APIs with a fallback value
 */
export const safeWindowAccess = <T>(accessor: () => T, fallback: T): T => {
  if (!isBrowser()) return fallback;
  
  try {
    return accessor();
  } catch (error) {
    console.warn('Error accessing window property:', error);
    return fallback;
  }
};

/**
 * Utility to delay rendering until client side
 */
export const useClientOnly = (renderFallback: () => React.ReactNode | null = () => null) => {
  if (!isBrowser()) {
    return { isClient: false, render: renderFallback };
  }
  
  return { 
    isClient: true, 
    render: (renderer: () => React.ReactNode | null) => renderer() 
  };
}; 