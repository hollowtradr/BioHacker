'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { auth } from '@/firebase/config'
import { useRouter, useSearchParams } from 'next/navigation'
import { createUserProfile } from '@/firebase/firestore'

export default function SignupPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    
    try {
      if (!auth) {
        throw new Error('Auth not initialized')
      }
      
      const { user } = await createUserWithEmailAndPassword(auth, email, password)
      
      // Create user profile in Firestore
      try {
        // Create basic user profile
        await createUserProfile({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || ''
        })
      
      // Get the redirect path from URL params if it exists
      const redirectTo = searchParams.get('redirectTo')
      router.push(redirectTo || '/upload')
      } catch (profileError) {
        console.error('Error creating user profile:', profileError)
        setError('Account created but profile setup failed. Please try logging in.')
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message)
      } else {
        setError('An unknown error occurred')
      }
    }
  }

  // Clear error on unmount
  useEffect(() => {
    return () => setError('')
  }, [])

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md p-8 space-y-8 bg-gray-900/40 backdrop-blur-md rounded-xl border border-gray-800 shadow-2xl">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Create Your Hero Account</h1>
          <p className="mt-2 text-gray-400">Create your account to unlock your Form and track your legacy</p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleSignup}>
          {error && (
            <div className="p-3 text-sm text-red-500 bg-red-950/50 border border-red-900/50 rounded-md">
              {error}
            </div>
          )}
          
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-300">Email Address</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              className="mt-1 block w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-300">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              className="mt-1 block w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          
          <button
            type="submit"
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-black bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 transition-all duration-200"
          >
            Create Account
          </button>
        </form>
        
        <div className="text-center text-sm">
          <p className="text-gray-400">
            Already have an account?{' '}
            <Link href="/login" className="text-yellow-400 hover:text-yellow-300">
              Log in
            </Link>
          </p>
        </div>
        
        <div className="mt-6 pt-6 border-t border-gray-800">
          <p className="text-xs text-gray-500 text-center">
            By signing up, you agree to our{' '}
            <Link href="/terms" className="text-gray-400 hover:text-white">Terms of Service</Link>{' '}
            and{' '}
            <Link href="/privacy" className="text-gray-400 hover:text-white">Privacy Policy</Link>.
          </p>
        </div>
      </div>
    </main>
  )
} 