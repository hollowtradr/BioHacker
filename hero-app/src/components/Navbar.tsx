'use client'

import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import { isBrowser } from '@/utils/clientUtils'

export default function Navbar() {
  const { user, loading, signOut } = useAuth()
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  
  // Add scroll listener for glass effect
  useEffect(() => {
    // Skip during server-side rendering
    if (!isBrowser()) return;
    
    const handleScroll = () => {
      setScrolled(window.scrollY > 10)
    }
    
    window.addEventListener('scroll', handleScroll)
    handleScroll(); // Check initial scroll position
    
    return () => window.removeEventListener('scroll', handleScroll)
  }, [pathname]);
  
  // Don't show anything while loading auth
  if (loading || !isBrowser()) return null;
  
  // Special styling for homepage
  const isHomePage = pathname === '/';
  const navbarClass = `fixed top-0 left-0 right-0 z-50 transition-all duration-300 ease-in-out 
    ${scrolled 
      ? 'bg-black/80 backdrop-blur-lg border-b border-white/10 py-3' 
      : isHomePage 
        ? 'bg-transparent py-5' 
        : 'bg-black/50 backdrop-blur-sm py-4'}`;
  
  return (
    <header className={navbarClass}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center group">
            <div className="w-8 h-8 mr-2 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg shadow-yellow-600/20">
              <span className="font-extrabold text-black">H</span>
            </div>
            <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400 group-hover:from-yellow-400 group-hover:to-yellow-600 transition-all duration-300">
              HERO
            </span>
          </Link>
        
          <div>
            {user ? (
              <div className="flex items-center gap-6">
                <div className="hidden md:flex space-x-6">
                  <Link 
                    href="/hero" 
                    className={`text-sm font-medium transition-colors hover:text-yellow-400 ${pathname === '/hero' ? 'text-yellow-400' : 'text-gray-300'}`}
                  >
                    Hero Lab
                  </Link>
                  <Link 
                    href="/reveal?action=update" 
                    className={`text-sm font-medium transition-colors hover:text-yellow-400 ${pathname === '/reveal' ? 'text-yellow-400' : 'text-gray-300'}`}
                  >
                    Form Analysis
                  </Link>
                  <Link 
                    href="/capabilities" 
                    className={`text-sm font-medium transition-colors hover:text-yellow-400 ${pathname === '/capabilities' ? 'text-yellow-400' : 'text-gray-300'}`}
                  >
                    Capabilities
                  </Link>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="h-6 w-px bg-gray-700 hidden md:block"></div>
                  <div className="hidden md:block">
                    {user.displayName && (
                      <span className="text-xs text-yellow-400 mr-2">
                        {user.displayName.includes('The ') ? user.displayName : ''}
                      </span>
                    )}
                    <span className="text-sm text-white">
                      {user.displayName ? 
                        (!user.displayName.includes('The ') ? user.displayName : user.email) : 
                        user.email}
                    </span>
                  </div>
                  <button
                    onClick={signOut}
                    className="px-4 py-2 text-sm bg-black border border-gray-700 text-white rounded-md hover:bg-gray-900 hover:border-yellow-500 transition-all duration-200 shadow-md"
                  >
                    Log Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm text-gray-300 hover:text-white transition-colors"
                >
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className={`px-4 py-2 text-sm ${isHomePage ? 'bg-black text-white border border-yellow-500' : 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-black'} font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 shadow-lg shadow-yellow-600/20 transition-all duration-200`}
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
} 