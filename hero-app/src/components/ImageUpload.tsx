'use client'

import { useState, useRef, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import { uploadUserImage } from '@/firebase/storage'
import { saveUserImageURL } from '@/firebase/firestore'
import { processUserImage } from '@/lib/optimizeImage'
import { analyzePose } from '@/lib/pose'

interface ImageUploadProps {
  onUploadProgress?: (progress: number) => void
  onUploadSuccess?: () => void
}

export default function ImageUpload({ 
  onUploadProgress = () => {}, 
  onUploadSuccess = () => {} 
}: ImageUploadProps) {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mountedRef = useRef(false)
  
  const [file, setFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [processedImage, setProcessedImage] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  
  // Update external progress whenever internal progress changes
  useEffect(() => {
    onUploadProgress(progress)
  }, [progress, onUploadProgress])
  
  // Set mounted flag on first render to avoid hydration issues
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  
  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (!selected) return
      
    // Reset states
    setError(null)
    setProcessedImage(null)
    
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
    reader.onloadend = () => {
      if (mountedRef.current) {
        setImagePreview(reader.result as string)
      }
    }
    reader.readAsDataURL(selected)
  }
  
  // Process the image when imagePreview is available
  useEffect(() => {
    if (!imagePreview || !mountedRef.current) return
    
    const processImage = async () => {
      try {
        setProcessing(true)
        
        // Load the image
        const image = new Image()
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve()
          image.onerror = reject
          image.src = imagePreview
        })
      
      // Analyze pose to get landmarks
        console.log('Analyzing pose...')
        const poseLandmarks = await analyzePose(image)
        
        // Process the image (background removal)
        console.log('Removing background...')
        const processed = await processUserImage(image, poseLandmarks)
        
        if (mountedRef.current) {
          setProcessedImage(processed)
        }
      } catch (err) {
        console.error('Error processing image:', err)
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : 'Failed to process image')
        }
    } finally {
        if (mountedRef.current) {
          setProcessing(false)
        }
      }
    }
    
    processImage()
  }, [imagePreview])
  
  const handleUpload = async () => {
    if (!file || !user) {
      setError('Please select an image and ensure you are logged in')
      return
    }
    
    // Use processed image if available, otherwise use original
    const imageToUpload = processedImage || imagePreview
    
    if (!imageToUpload) {
      setError('Image processing failed. Please try again.')
      return
    }
    
    try {
      setUploading(true)
      setError(null)
      setProgress(10) // Initial progress
      
      // Convert data URL to File for upload
      const uploadFile = await dataURLtoFile(imageToUpload, file.name)
      
      // 1. Upload image to Firebase Storage
      console.log('Starting image upload for user:', user.uid)
      
      // Simulate upload progress
      const progressInterval = setInterval(() => {
        if (mountedRef.current) {
          setProgress(prev => {
            const next = prev + (Math.random() * 6)
            return next < 70 ? next : 70
          })
        }
      }, 400)
      
      const downloadURL = await uploadUserImage(user.uid, uploadFile)
      console.log('Image uploaded successfully, URL:', downloadURL)
      
      clearInterval(progressInterval)
      setProgress(80)

      // 2. Save download URL to Firestore
      console.log('Saving image URL to user profile')
      const result = await saveUserImageURL(user.uid, downloadURL)
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to save image reference')
      }
      
      setProgress(100)
      console.log('Image URL saved successfully')

      // 3. Trigger success callback
      setTimeout(() => {
        onUploadSuccess()
      }, 500)
      
    } catch (err) {
      console.error('Upload error:', err)
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'An unknown error occurred')
        setUploading(false)
        setProgress(0)
      }
    }
  }
  
  // Helper function to convert data URL to File
  const dataURLtoFile = async (dataUrl: string, filename: string): Promise<File> => {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    return new File([blob], filename, { type: blob.type })
  }
  
  return (
    <div className="flex flex-col">
      {!imagePreview ? (
        // Image selection UI
        <label 
          htmlFor="image-upload"
          className={`block w-full p-6 border-2 border-dashed border-gray-600 rounded-lg cursor-pointer hover:border-yellow-500 transition-colors text-center ${
            processing || uploading ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <div className="flex flex-col items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-3 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-sm text-gray-300">Click to select a photo or take a new one</span>
          </div>
      <input
        ref={fileInputRef}
            id="image-upload"
        type="file"
        accept="image/*"
        capture="user"
            onChange={handleImageChange}
        className="hidden"
            disabled={processing || uploading}
          />
        </label>
      ) : (
        // Image preview with processing UI
        <div>
          {error && (
            <div className="mb-4 p-3 bg-red-900/50 text-red-300 rounded-md">
              {error}
            </div>
          )}
          
          {processing ? (
            <div className="p-4 bg-gray-900/50 rounded-lg text-center">
              <div className="animate-spin w-8 h-8 border-4 border-yellow-500 border-t-transparent rounded-full mx-auto mb-3"></div>
              <p className="text-gray-300">Processing image...</p>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                {processedImage && (
                  // Original image preview (only if processed image exists)
                  <div className="flex flex-col items-center">
                    <p className="text-xs text-gray-400 mb-1">Original</p>
                    <div className="aspect-[3/4] w-full bg-gray-800 rounded-lg overflow-hidden relative">
                      <img 
                        src={imagePreview} 
                        alt="Original" 
                        className="w-full h-full object-cover opacity-60"
                      />
                    </div>
                  </div>
                )}
                
                {/* Current image (processed or original) */}
                <div className="flex flex-col items-center">
                  <p className="text-xs text-gray-400 mb-1">
                    {processedImage ? 'Processed' : 'Preview'}
                  </p>
                  <div className="aspect-[3/4] w-full bg-gray-800 rounded-lg overflow-hidden relative">
                    <img 
                      src={processedImage || imagePreview} 
                      alt="Preview" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2 mt-4">
      <button
                  onClick={() => {
                    setFile(null)
                    setImagePreview(null)
                    setProcessedImage(null)
                    setError(null)
                    if (fileInputRef.current) {
                      fileInputRef.current.value = ''
                    }
                  }}
                  className="flex-1 py-2 px-4 bg-gray-800 text-gray-300 rounded-md hover:bg-gray-700 transition-colors"
                  disabled={uploading}
                >
                  Start Over
      </button>
      
                <button
                  onClick={handleUpload}
                  className={`flex-1 py-2 px-4 font-medium rounded-md transition-colors ${
                    uploading
                      ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-black hover:from-yellow-400 hover:to-yellow-500'
                  }`}
                  disabled={uploading}
                >
                  {uploading ? 'Uploading...' : 'Analyze Photo'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
} 