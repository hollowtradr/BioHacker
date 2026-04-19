'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import ImageUpload from '@/components/ImageUpload'

/**
 * Upload Page - Step 2 in the Hero flow
 * Follows the wireframes with clean instructions and visual guidance
 */
export default function UploadPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const [uploadProgress, setUploadProgress] = useState(0)
  
  // Redirect if not authenticated
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login?redirectTo=/upload')
    }
  }, [user, loading, router])
  
  // Handle successful upload
  const handleUploadSuccess = () => {
    router.push('/analyzing')
  }
  
  if (loading) {
    return <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="animate-spin w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full"></div>
    </div>
  }
  
  return (
    <main className="min-h-screen bg-black text-white pt-24 pb-16">
      <div className="max-w-4xl mx-auto px-4">
        <div className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-bold mb-4">Frame Your Full Body</h1>
          <p className="text-lg text-gray-300 max-w-2xl mx-auto">
            For the most accurate Hero Form analysis, please follow these guidelines.
          </p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
            <h2 className="text-xl font-semibold mb-4 text-yellow-400">Instructions</h2>
            <ul className="space-y-4">
              <li className="flex items-start">
                <div className="bg-yellow-500 text-black rounded-full w-6 h-6 flex items-center justify-center mr-3 mt-0.5 flex-shrink-0">1</div>
                <p>Stand upright with your <span className="text-yellow-400">full body visible</span>, including feet.</p>
              </li>
              <li className="flex items-start">
                <div className="bg-yellow-500 text-black rounded-full w-6 h-6 flex items-center justify-center mr-3 mt-0.5 flex-shrink-0">2</div>
                <p>Maintain <span className="text-yellow-400">neutral posture</span> - arms at sides, facing forward.</p>
              </li>
              <li className="flex items-start">
                <div className="bg-yellow-500 text-black rounded-full w-6 h-6 flex items-center justify-center mr-3 mt-0.5 flex-shrink-0">3</div>
                <p>Use a <span className="text-yellow-400">clean background</span> with good lighting.</p>
              </li>
              <li className="flex items-start">
                <div className="bg-yellow-500 text-black rounded-full w-6 h-6 flex items-center justify-center mr-3 mt-0.5 flex-shrink-0">4</div>
                <p>Wear <span className="text-yellow-400">fitted clothing</span> that shows your body's natural form.</p>
              </li>
            </ul>
          </div>
          
          <div>
            <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800 mb-6">
              <h2 className="text-xl font-semibold mb-4">Upload Your Photo</h2>
              <ImageUpload 
                onUploadProgress={setUploadProgress}
                onUploadSuccess={handleUploadSuccess}
              />
            </div>
            
            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="mt-4">
                <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-yellow-500 to-yellow-400 transition-all duration-300" 
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-400 mt-2 text-center">Uploading: {uploadProgress}%</p>
              </div>
            )}
          </div>
        </div>
        
        <div className="mt-12 bg-gray-900/20 backdrop-blur-sm p-6 rounded-xl border border-gray-800">
          <div className="flex flex-col md:flex-row items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-yellow-400">Your data is secure and private</h3>
              <p className="text-sm text-gray-400 mt-1">
                Your images are encrypted and never shared without your permission.
              </p>
            </div>
            <button
              onClick={() => router.push('/privacy')}
              className="mt-4 md:mt-0 px-4 py-2 text-sm text-gray-300 hover:text-white transition-colors"
            >
              Learn about our privacy policy
            </button>
          </div>
        </div>
      </div>
    </main>
  )
} 