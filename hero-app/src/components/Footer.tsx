import React from 'react';
import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="bg-black text-gray-600 py-6 px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center">
        <div className="mb-4 md:mb-0">
          <Link href="/" className="text-xl font-bold tracking-tighter text-white">
            Hero
          </Link>
          <p className="text-xs mt-1">Reveal Your True Form.</p>
        </div>
        
        <div className="flex space-x-8">
          <div className="flex flex-col space-y-2">
            <h3 className="text-sm font-medium text-gray-400">About</h3>
            <Link href="/about" className="text-xs hover:text-white">Our Mission</Link>
            <Link href="/science" className="text-xs hover:text-white">Our Science</Link>
            <Link href="/team" className="text-xs hover:text-white">Our Team</Link>
          </div>
          
          <div className="flex flex-col space-y-2">
            <h3 className="text-sm font-medium text-gray-400">Legal</h3>
            <Link href="/terms" className="text-xs hover:text-white">Terms</Link>
            <Link href="/privacy" className="text-xs hover:text-white">Privacy</Link>
            <Link href="/cookies" className="text-xs hover:text-white">Cookies</Link>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-gray-900 text-center md:text-left">
        <p className="text-xs">
          &copy; {new Date().getFullYear()} Hero. All rights reserved.
        </p>
      </div>
    </footer>
  );
} 