'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { getCurrentUser } from '@/firebase/auth'
import { uploadUserImage } from '@/firebase/storage'
import { saveUserImageURL } from '@/firebase/firestore'
import Spinner from '@/components/Spinner'
import PageNavigation from '@/components/PageNavigation'

export default function UploaderPage() {
  const [file, setFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const [user, setUser] = useState<ReturnType<typeof getCurrentUser> extends Promise<infer U> ? U : null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const currentUser = await getCurrentUser();
        if (!currentUser) {
          router.push('/');
          return;
        }
        setUser(currentUser);
        setLoading(false);
      } catch (err) {
        console.error('Auth error:', err);
        setError('Authentication error. Please try again.');
        setLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) {
      // Reset error state
      setError(null)
      
      // Validate file type
      if (!selected.type.includes('image/')) {
        setError('Please select an image file')
        return
      }
      
      // Validate file size (max 10MB)
      if (selected.size > 10 * 1024 * 1024) {
        setError('Image size should be less than 10MB')
        return
      }
      
      setFile(selected)
      
      // Create preview
      const reader = new FileReader()
      reader.onloadend = () => setImagePreview(reader.result as string)
      reader.readAsDataURL(selected)
    }
  }

  const handleContinue = async () => {
    if (!file || !user) {
      setError('Please select an image and ensure you are logged in')
      return
    }
    
    try {
      setUploading(true)
      setError(null)
      
      // 1. Upload image to Firebase Storage
      const downloadURL = await uploadUserImage(user.uid, file)

      // 2. Save download URL to Firestore
      const result = await saveUserImageURL(user.uid, downloadURL)
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to save image reference')
      }

      // 3. Navigate directly to trainer page
      router.push('/trainer')
    } catch (err) {
      console.error('Upload error:', err)
      setError(err instanceof Error ? err.message : 'An unknown error occurred')
      setUploading(false)
    }
  }

  if (loading) {
    return (
      <>
        <PageNavigation />
        <div className="flex flex-col items-center justify-center min-h-screen">
          <Spinner size="lg" />
          <p className="mt-4 text-gray-400">Loading...</p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageNavigation />
      <main className="flex flex-col items-center justify-center min-h-screen text-center px-4 py-20 bg-black">
        <h1 className="text-3xl md:text-5xl font-bold mb-6">Upload Your Full-Body Photo</h1>

        <p className="text-gray-400 mb-10 max-w-md">
          Stand upright with arms relaxed at your sides. Use a clear, well-lit background.
        </p>

        <div className="mb-8 w-full max-w-md">
          <label 
            htmlFor="image-upload"
            className="block w-full p-6 border-2 border-dashed border-gray-600 rounded-lg cursor-pointer hover:border-white transition-colors text-center"
          >
            <div className="flex flex-col items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm text-gray-300">Click to select a photo or take a new one</span>
            </div>
            <input
              id="image-upload"
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleImageChange}
              className="hidden"
            />
          </label>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-red-900/50 text-red-300 rounded-md w-full max-w-md">
            {error}
          </div>
        )}

        {imagePreview && (
          <div className="mb-8 w-full max-w-md flex justify-center">
            <img src={imagePreview} alt="Preview" className="max-h-80 max-w-full rounded-lg shadow-md" />
          </div>
        )}

        <button
          onClick={handleContinue}
          disabled={!imagePreview || uploading}
          className={`
            px-8 py-3 rounded-full font-semibold transition
            ${!imagePreview || uploading
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : 'bg-white text-black hover:bg-gray-300'
            }
          `}
        >
          {uploading ? (
            <span className="flex items-center">
              <Spinner size="sm" />
              <span className="ml-2">Uploading...</span>
            </span>
          ) : (
            'Continue to Analysis'
          )}
        </button>
      </main>
    </>
  )
} 