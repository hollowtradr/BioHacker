"use client";

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';

/**
 * Hero App Landing Page
 * Based on the Hero wireframes and brand guidelines
 */
export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  
  // Handle CTA button click - go to upload if logged in, or signup if not
  const handleGetStarted = () => {
    if (user) {
      router.push('/reveal');
    } else {
      router.push('/signup');
    }
  };
  
  return (
    <main className="min-h-screen bg-black text-white flex flex-col">
      {/* Main Hero Section */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 py-16 md:py-24">
        <div className="w-full max-w-5xl mx-auto text-center">
          {/* Hero Title */}
          <h1 className="text-5xl md:text-7xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-yellow-300 mb-6">
            See Your Hero Form.
            </h1>
          
          {/* Subtext */}
            <p className="text-xl md:text-2xl text-gray-300 mb-12 max-w-3xl mx-auto">
            Visualize your optimized self. <span className="text-yellow-400">Project your potential. Begin your ascent.</span>
            </p>
            
            {/* Primary CTA Button */}
            <button
              onClick={handleGetStarted}
              disabled={loading}
            className="px-8 py-4 text-lg font-bold bg-gradient-to-r from-yellow-500 to-yellow-600 text-black rounded-md hover:from-yellow-400 hover:to-yellow-500 shadow-lg shadow-yellow-600/20 transition-all duration-200 transform hover:scale-105 disabled:opacity-70 disabled:cursor-not-allowed"
            >
            {loading ? 'Loading...' : 'Reveal My Hero Form'}
            </button>
          </div>
          
        {/* Hero Image/Visualization */}
        <div className="mt-16 w-full max-w-5xl">
          <div className="relative aspect-[4/3] md:aspect-[16/9]">
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent rounded-lg z-10"></div>
            
            {/* Background Image */}
            <div className="absolute inset-0 rounded-lg overflow-hidden">
              <div className="w-full h-full bg-gradient-to-br from-gray-900 to-black flex items-center justify-center">
                {/* This would ideally be replaced with an actual hero image showing "Before/After" transformation */}
                <div className="grid grid-cols-2 w-full h-full">
                  <div className="border-r border-yellow-900/30 flex items-center justify-center">
                    <span className="text-gray-700 text-xl font-bold">BEFORE</span>
                  </div>
                  <div className="flex items-center justify-center">
                    <span className="text-yellow-700 text-xl font-bold">HERO FORM</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Hero Form Explanation */}
            <div className="absolute bottom-0 left-0 right-0 p-6 z-20">
              <div className="flex justify-between items-end">
                <div className="text-left">
                  <span className="text-xs text-yellow-500 font-semibold uppercase tracking-wider">Premium Experience</span>
                  <h3 className="text-xl font-bold text-white">Optimize Your Body. Earn Your Title.</h3>
                </div>
                <div className="hidden md:block">
                  <span className="text-sm text-gray-400">From Potential to Archetype.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Bottom Section / Call to Action */}
      <div className="w-full py-12 bg-gradient-to-t from-gray-950 to-transparent">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-white">Your legacy starts with your Form.</h2>
              <p className="mt-2 text-gray-400">Don't just become better. Begin your transformation today.</p>
            </div>
            <div>
              <button
                onClick={handleGetStarted}
                className="px-6 py-3 bg-black border border-yellow-500 text-white rounded-md hover:bg-yellow-500 hover:text-black transition-all duration-200"
              >
                Start Now
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* Footer */}
      <footer className="w-full py-6 border-t border-gray-900">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center">
          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} Hero. All rights reserved.
          </p>
          <div className="flex space-x-4 mt-4 md:mt-0">
            <Link href="/terms" className="text-xs text-gray-500 hover:text-white">Terms</Link>
            <Link href="/privacy" className="text-xs text-gray-500 hover:text-white">Privacy</Link>
            <Link href="#" className="text-xs text-gray-500 hover:text-white">What Is a Hero Form?</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
