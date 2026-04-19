'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import Link from 'next/link'
import { getUserProfile, getLatestHeroScore, updateUserVitals, saveApexScore } from '@/firebase/firestore'
import ImageUpload from '@/components/ImageUpload'
import { uploadUserImage } from '@/firebase/storage'
import { saveUserImageURL } from '@/firebase/firestore'
import { processUserImage } from '@/lib/optimizeImage'
import { analyzePose, calculateScoreFromLandmarks } from '@/lib/pose'
import { preloadSelfieSegmentationModel, isSelfieSegmentationModelLoaded } from '@/utils/modelLoader'

// Flow steps enum for clarity
enum FlowStep {
  INSTRUCTIONS = 'instructions',
  UPLOAD = 'upload',
  ANALYZING = 'analyzing',
  VITALS = 'vitals',
  COMPLETE = 'complete'
}

/**
 * Integrated Hero Form Reveal Page
 * Combines upload + analysis in a single-pane experience
 */
export default function RevealPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const mountedRef = useRef(false)
  
  // Step management
  const [currentStep, setCurrentStep] = useState<FlowStep>(FlowStep.INSTRUCTIONS)
  
  // Upload state
  const [file, setFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [processedImage, setProcessedImage] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  
  // Analysis state
  const [analysisProgress, setAnalysisProgress] = useState(0)
  const [photoDate, setPhotoDate] = useState<string | null>(null)
  
  // Vitals state
  const [isWearableConnected, setIsWearableConnected] = useState(false)
  const [wearableData, setWearableData] = useState<any>(null)
  const [manualVitals, setManualVitals] = useState<any>({})
  const [showManualInput, setShowManualInput] = useState(false)
  
  // Error handling
  const [error, setError] = useState<string | null>(null)
  
  // Redirect if not authenticated
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login?redirectTo=/reveal')
      return
    }
    
    // Check if user already has data and redirect if needed
    const checkExistingData = async () => {
      if (user) {
        try {
          // Check for update action in URL
          const params = new URLSearchParams(window.location.search)
          const isUpdateAction = params.get('action') === 'update'
          
          // Skip redirect if it's an intentional update
          if (isUpdateAction) {
            console.log('Update action detected, skipping redirect')
            return
          }
          
          // Get user profile to check for existing data
          const userProfile = await getUserProfile(user.uid)
          const latestScore = await getLatestHeroScore(user.uid)
          
          // If user has both a profile with uploaded image and a hero score, redirect to hero page
          if (userProfile?.lastUploadedImage && latestScore) {
            console.log('User already has data, redirecting to hero stats')
            router.push('/hero')
            return
          }
          
          // Otherwise, continue with reveal flow
          console.log('User needs to upload or complete analysis')
        } catch (error) {
          console.error('Error checking user data:', error)
          // Continue with reveal flow on error
        }
      }
    }
    
    checkExistingData()
    
    // Preload models as early as possible
    preloadSelfieSegmentationModel()
  }, [user, loading, router])
  
  // Set mounted flag on component mount
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])
  
  // Handle image upload progress from ImageUpload component
  const handleUploadProgress = (progress: number) => {
    setUploadProgress(progress)
  }
  
  // Handle upload success from ImageUpload component
  const handleUploadSuccess = () => {
    // Move to analyzing step
    setCurrentStep(FlowStep.ANALYZING)
    startAnalysis()
  }
  
  // Start analysis process after upload
  const startAnalysis = async () => {
    if (!user) return
    
    setAnalysisProgress(0)
    
    // Check for wearable connections
    checkWearableConnection()
    
    // Set photo date (current date by default)
    setPhotoDate(new Date().toISOString().split('T')[0])
    
    // Simulate analysis progress
    const interval = setInterval(() => {
      setAnalysisProgress((prevProgress) => {
        if (prevProgress >= 100) {
          clearInterval(interval)
          // Move to vitals step
          setCurrentStep(FlowStep.VITALS)
          return 100
        }
        return prevProgress + 5
      })
    }, 200)
    
    try {
      // Get user profile to get the last uploaded image URL
      const userProfile = await getUserProfile(user.uid)
      
      if (userProfile?.lastUploadedImage) {
        // In a real implementation, perform pose analysis here
        // For demo, we'll use mock scores
        const mockScores = {
          compositeScore: 87,
          aestheticScore: 83,
          performanceScore: 94,
          predictedFeats: {
            run5k: '21:29',
            deadlift: '1.9x BW',
            lifespanGain: '+7.0 years'
          },
          archetype: 'Warrior'
        }
        
        // Save the mock scores to the database
        await saveApexScore({
          userId: user.uid, 
          imageUrl: userProfile.lastUploadedImage,
          aestheticScore: mockScores.aestheticScore,
          performanceScore: mockScores.performanceScore,
          compositeScore: mockScores.compositeScore,
          predictedFeats: mockScores.predictedFeats
        })
      }
    } catch (error) {
      console.error('Error performing analysis:', error)
      // Continue to vitals collection anyway
    }
  }
  
  // Check for wearable connections
  const checkWearableConnection = async () => {
    // In a real app, we would check if the user has connected wearables
    setTimeout(() => {
      // Fake connection status - would come from user profile
      setIsWearableConnected(true)
      
      // If connected, we'd fetch the latest data
      if (true) { // simulate connected state
        // Fake wearable data - would be fetched from the wearable API
        setWearableData({
          rhr: '62',
          hrv: '70',
          sleep: '84',
          vo2Max: '46',
          lastUpdated: new Date().toISOString()
        })
      }
    }, 1000)
  }
  
  // Handle manual input changes
  const handleManualInputChange = (field: string, value: string) => {
    setManualVitals(prev => ({
      ...prev,
      [field]: value
    }))
  }
  
  // Handle vitals confirmation
  const handleVitalsConfirm = async () => {
    if (!user) return
    
    // Prepare the vitals data to save
    const vitalsToSave = showManualInput 
      ? {
          rhr: manualVitals.rhr || '',
          hrv: manualVitals.hrv || '',
          sleep: manualVitals.sleep || '',
          vo2Max: manualVitals.vo2Max || '',
          lastUpdated: new Date().toISOString()
        }
      : wearableData
    
    if (vitalsToSave) {
      try {
        // Save the vitals data
        await updateUserVitals(user.uid, {
          currentVitals: JSON.stringify(vitalsToSave),
          // Also store this vitals snapshot with the image
          imageVitals: JSON.stringify({
            imageId: 'current-analysis', // Would be a real image ID
            vitals: vitalsToSave,
            timestamp: new Date().toISOString()
          })
        })
        
        // Move to complete step
        setCurrentStep(FlowStep.COMPLETE)
        
        // Wait a moment and then redirect to the hero page
        setTimeout(() => {
          router.push('/hero')
        }, 1500)
        
      } catch (error) {
        console.error('Error saving vitals:', error)
        // Continue anyway to avoid blocking the user
        setCurrentStep(FlowStep.COMPLETE)
        
        // Wait a moment and then redirect to the hero page
        setTimeout(() => {
          router.push('/hero')
        }, 1500)
      }
    } else {
      // No vitals, just complete
      setCurrentStep(FlowStep.COMPLETE)
      
      // Wait a moment and then redirect to the hero page
      setTimeout(() => {
        router.push('/hero')
      }, 1500)
    }
  }
  
  // Skip vitals entry
  const handleSkipVitals = () => {
    setCurrentStep(FlowStep.COMPLETE)
    
    // Wait a moment and then redirect to the hero page
    setTimeout(() => {
      router.push('/hero')
    }, 1500)
  }
  
  // Move to the next step
  const handleProceedToUpload = () => {
    setCurrentStep(FlowStep.UPLOAD)
  }
  
  // Render loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full"></div>
      </div>
    )
  }
  
  // Empty state - initial upload
  if (currentStep === FlowStep.INSTRUCTIONS) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center text-white">
        <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 flex flex-col items-center">
          <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold mb-2">Initiate System Scan</h1>
          <p className="text-gray-400 mb-8 text-center">
            Upload a full-body photo to create your augmented visualization
          </p>
          
          <button
            onClick={handleProceedToUpload}
            className="w-full px-6 py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 flex items-center justify-center"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
            </svg>
            Start System Scan
          </button>
          
          <div className="mt-6 text-xs text-gray-500 text-center">
            For best results, use a photo with your full body visible, neutral pose, and clear background.
          </div>
        </div>
      </main>
    )
  }
  
  // Upload step
  if (currentStep === FlowStep.UPLOAD) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-4">
        <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
          <h1 className="text-2xl font-bold mb-2">Upload Photo</h1>
          <p className="text-gray-400 mb-6">
            Upload a full-body photo to analyze your system configuration
          </p>
          
          <ImageUpload
            user={user}
            onUploadStart={() => {
              // Clear any previous errors
              setError(null)
            }}
            onUploadProgress={handleUploadProgress}
            onUploadSuccess={handleUploadSuccess}
            onError={(errorMessage) => {
              setError(errorMessage)
            }}
            onImagePreview={(preview) => {
              setImagePreview(preview)
            }}
            onProcessedImage={(processedImageUrl) => {
              setProcessedImage(processedImageUrl)
            }}
            onSelectedFile={(selectedFile) => {
              setFile(selectedFile)
            }}
          />
          
          {error && (
            <div className="mt-4 p-3 bg-red-900/20 border border-red-800/30 rounded-lg">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}
          
          <div className="mt-6 text-xs text-gray-500">
            <div className="flex items-center mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-yellow-500 mr-1" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2h-1V9z" clipRule="evenodd" />
              </svg>
              <span>Your photo is only used for analysis and never shared with others</span>
            </div>
          </div>
        </div>
      </main>
    )
  }
  
  // Analyzing step
  if (currentStep === FlowStep.ANALYZING) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-4">
        <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 flex flex-col items-center">
          <h1 className="text-3xl font-bold mb-2">Scanning Your System</h1>
          <p className="text-gray-400 mb-8 text-center">
            Our AI is mapping your structure, analyzing alignment, and generating your augmented model.
          </p>
          
          {/* Progress bar */}
          <div className="w-full h-2 bg-gray-800 rounded-full mb-4 overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-full" 
              style={{ width: `${analysisProgress}%` }}
            />
          </div>
          
          {/* Stage indicator */}
          <div className="text-sm text-gray-400">
            {analysisProgress < 30 ? 'Analyzing structure components...' : 
             analysisProgress < 60 ? 'Mapping physical alignment...' : 
             analysisProgress < 90 ? 'Computing integration scores...' :
             'Finalizing system model...'}
          </div>
        </div>
      </main>
    )
  }
  
  // Vitals step
  if (currentStep === FlowStep.VITALS) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-4">
        <div className="max-w-lg w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800">
          <h1 className="text-2xl font-bold mb-2">Collect Biometric Data</h1>
          <p className="text-gray-400 mb-6">
            Adding biometric data increases the accuracy of your system analysis and performance metrics.
          </p>
          
          {isWearableConnected && wearableData && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-medium">
                  {photoDate && new Date(photoDate).toDateString() !== new Date().toDateString() 
                    ? `Biometrics from ${new Date(photoDate).toLocaleDateString()}`
                    : 'Latest Biometrics from Your Wearable'
                  }
                </h2>
                <button 
                  onClick={() => setShowManualInput(!showManualInput)} 
                  className="text-xs text-yellow-400 underline"
                >
                  {showManualInput ? 'Use wearable data' : 'Enter manually'}
                </button>
              </div>
              
              {!showManualInput ? (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="p-3 bg-gray-800/70 rounded-lg">
                    <div className="text-sm text-gray-400 mb-1">Resting Heart Rate</div>
                    <div className="text-xl">{wearableData.rhr} <span className="text-sm text-gray-500">BPM</span></div>
                  </div>
                  <div className="p-3 bg-gray-800/70 rounded-lg">
                    <div className="text-sm text-gray-400 mb-1">HRV</div>
                    <div className="text-xl">{wearableData.hrv} <span className="text-sm text-gray-500">ms</span></div>
                  </div>
                  <div className="p-3 bg-gray-800/70 rounded-lg">
                    <div className="text-sm text-gray-400 mb-1">Sleep Quality</div>
                    <div className="text-xl">{wearableData.sleep} <span className="text-sm text-gray-500">/100</span></div>
                  </div>
                  <div className="p-3 bg-gray-800/70 rounded-lg">
                    <div className="text-sm text-gray-400 mb-1">VO2 Max</div>
                    <div className="text-xl">{wearableData.vo2Max} <span className="text-sm text-gray-500">ml/kg/min</span></div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 mb-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="rhr" className="block text-sm text-gray-400 mb-1">
                        Resting Heart Rate
                      </label>
                      <input
                        id="rhr"
                        type="number"
                        placeholder="e.g. 60"
                        value={manualVitals.rhr || ''}
                        onChange={(e) => handleManualInputChange('rhr', e.target.value)}
                        className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="hrv" className="block text-sm text-gray-400 mb-1">
                        HRV
                      </label>
                      <input
                        id="hrv"
                        type="number"
                        placeholder="e.g. 65"
                        value={manualVitals.hrv || ''}
                        onChange={(e) => handleManualInputChange('hrv', e.target.value)}
                        className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="sleep" className="block text-sm text-gray-400 mb-1">
                        Sleep Quality
                      </label>
                      <input
                        id="sleep"
                        type="number"
                        placeholder="0-100"
                        value={manualVitals.sleep || ''}
                        onChange={(e) => handleManualInputChange('sleep', e.target.value)}
                        className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="vo2Max" className="block text-sm text-gray-400 mb-1">
                        VO2 Max
                      </label>
                      <input
                        id="vo2Max"
                        type="number"
                        placeholder="ml/kg/min"
                        value={manualVitals.vo2Max || ''}
                        onChange={(e) => handleManualInputChange('vo2Max', e.target.value)}
                        className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                      />
                    </div>
                  </div>
                </div>
              )}
              
              <div className="flex space-x-3 justify-center">
                <button
                  onClick={handleSkipVitals}
                  className="px-6 py-2.5 bg-gray-800 text-white rounded-md hover:bg-gray-700 transition-colors"
                >
                  Skip
                </button>
                <button
                  onClick={handleVitalsConfirm}
                  className="px-6 py-2.5 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 transition-colors"
                >
                  Confirm & Continue
                </button>
              </div>
            </div>
          )}
          
          {(!isWearableConnected || !wearableData) && (
            <div>
              <div className="mb-6 p-3 bg-gray-800/70 rounded-lg">
                <div className="flex items-center mb-3">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-400 mr-2" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2h-1V9z" clipRule="evenodd" />
                  </svg>
                  <h3 className="text-sm font-medium">No Wearable Connected</h3>
                </div>
                <p className="text-sm text-gray-400">
                  Connect a wearable device or enter your vitals manually to enhance your Hero Form accuracy.
                </p>
              </div>
              
              {/* Manual input fields */}
              <div className="space-y-4 mb-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="rhr" className="block text-sm text-gray-400 mb-1">
                      Resting Heart Rate
                    </label>
                    <input
                      id="rhr"
                      type="number"
                      placeholder="e.g. 60"
                      value={manualVitals.rhr || ''}
                      onChange={(e) => handleManualInputChange('rhr', e.target.value)}
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="hrv" className="block text-sm text-gray-400 mb-1">
                      HRV
                    </label>
                    <input
                      id="hrv"
                      type="number"
                      placeholder="e.g. 65"
                      value={manualVitals.hrv || ''}
                      onChange={(e) => handleManualInputChange('hrv', e.target.value)}
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="sleep" className="block text-sm text-gray-400 mb-1">
                      Sleep Quality
                    </label>
                    <input
                      id="sleep"
                      type="number"
                      placeholder="0-100"
                      value={manualVitals.sleep || ''}
                      onChange={(e) => handleManualInputChange('sleep', e.target.value)}
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="vo2Max" className="block text-sm text-gray-400 mb-1">
                      VO2 Max
                    </label>
                    <input
                      id="vo2Max"
                      type="number"
                      placeholder="ml/kg/min"
                      value={manualVitals.vo2Max || ''}
                      onChange={(e) => handleManualInputChange('vo2Max', e.target.value)}
                      className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-yellow-500 focus:border-yellow-500"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex space-x-3 justify-center">
                <button
                  onClick={handleSkipVitals}
                  className="px-6 py-2.5 bg-gray-800 text-white rounded-md hover:bg-gray-700 transition-colors"
                >
                  Skip
                </button>
                <button
                  onClick={handleVitalsConfirm}
                  className="px-6 py-2.5 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 transition-colors"
                >
                  Confirm & Continue
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    )
  }
  
  // Complete step
  if (currentStep === FlowStep.COMPLETE) {
    return (
      <main className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-4">
        <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 flex flex-col items-center">
          <div className="w-20 h-20 bg-green-900/30 rounded-full flex items-center justify-center mb-6">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold mb-2">Analysis Complete</h1>
          <p className="text-gray-400 mb-6 text-center">
            Your system configuration is ready to view
          </p>
          <div className="animate-pulse text-gray-500 text-sm">
            Redirecting to your Augmentation Suite...
          </div>
        </div>
      </main>
    )
  }
  
  // Fallback for any other state
  return (
    <main className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-4">
      <div className="animate-spin w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full"></div>
    </main>
  )
} 