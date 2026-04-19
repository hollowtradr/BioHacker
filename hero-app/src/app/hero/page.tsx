'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import Link from 'next/link'
import { getUserProfile, getLatestHeroScore, updateUserVitals, saveApexScore } from '@/firebase/firestore'
import HeroScoreCard from '@/components/HeroScoreCard'
import ArchetypeMatch from '@/components/ArchetypeMatch'
import CapabilitiesCard from '@/components/CapabilitiesCard'
import PremiumModal from '@/components/PremiumModal'
import HeroCard from '@/components/HeroCard'
import { analyzePose, calculateScoreFromLandmarks, ScoreResult } from '@/lib/pose'
import { isSelfieSegmentationModelLoaded, preloadSelfieSegmentationModel } from '@/utils/modelLoader'

// Helper function to convert image URL to Data URL (for CORS issues)
const convertToDataUrl = async (url: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/jpeg', 0.7)); // Lower quality for better performance
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load image for conversion'));
    // Add a random cache param to help with CORS caching
    img.src = `${url}?cache=${Date.now()}`;
  });
};

// Function to perform the actual pose analysis on an image
const performPoseAnalysis = async (imageUrl: string): Promise<ScoreResult> => {
  console.log('📸 STARTING POSE ANALYSIS: Attempting to analyze user image');
  
  // Ensure model is loaded before proceeding
  if (!isSelfieSegmentationModelLoaded()) {
    console.log('🔄 ML MODEL NOT LOADED: Attempting to load now...');
    await preloadSelfieSegmentationModel();
  }
  
  return new Promise(async (resolve, reject) => {
    // Try to use the direct URL first
    try {
      const img = new Image();
      
      // For CORS
      img.crossOrigin = "anonymous";
      
      img.onload = async () => {
        try {
          console.log('📥 IMAGE LOADED: Successfully loaded image with dimensions:', img.width, 'x', img.height);
  
          // Wait a bit to ensure the image is fully loaded
          await new Promise(r => setTimeout(r, 200));
          
          // Run pose detection
          console.log('🔍 STARTING POSE DETECTION: Analyzing actual image landmarks...');
          const landmarks = await analyzePose(img);
          console.log('✅ POSE DETECTION COMPLETE: Found', landmarks.length, 'body landmarks');
          
          // Calculate scores from landmarks
          const scores = calculateScoreFromLandmarks(landmarks);
          console.log('✅ SCORE CALCULATION COMPLETE: Real analysis finished successfully');
          
          resolve(scores);
        } catch (error) {
          console.error('❌ ERROR DURING REAL IMAGE ANALYSIS:', error);
          reject(error);
        }
      };
      
      img.onerror = async (err) => {
        console.error('❌ IMAGE LOADING ERROR: Could not load image directly:', err);
        
        // If direct loading fails, try converting to data URL
        try {
          // Only try conversion for non-data URLs
          if (!imageUrl.startsWith('data:')) {
            console.log('🔄 ATTEMPTING DATA URL CONVERSION as fallback...');
            const dataUrl = await convertToDataUrl(imageUrl);
            console.log('✅ CONVERSION SUCCESSFUL: Retrying with data URL');
            
            // Try again with the data URL
            const dataImg = new Image();
            dataImg.onload = async () => {
              try {
                console.log('📥 DATA URL IMAGE LOADED: Dimensions:', dataImg.width, 'x', dataImg.height);
                const landmarks = await analyzePose(dataImg);
                const scores = calculateScoreFromLandmarks(landmarks);
                console.log('✅ SCORE CALCULATION COMPLETE (via data URL conversion)');
                resolve(scores);
              } catch (analysisError) {
                console.error('❌ ANALYSIS FAILED WITH DATA URL:', analysisError);
                reject(analysisError);
              }
            };
            dataImg.onerror = (convErr) => {
              console.error('❌ FAILED TO LOAD CONVERTED DATA URL:', convErr);
              reject(new Error('All image loading methods failed'));
            };
            dataImg.src = dataUrl;
          } else {
            reject(new Error('Failed to load data URL image'));
          }
        } catch (conversionErr) {
          console.error('❌ DATA URL CONVERSION FAILED:', conversionErr);
          reject(conversionErr);
        }
      };
      
      // Set the source to trigger loading
      if (imageUrl.startsWith('data:')) {
        console.log('🔄 LOADING IMAGE FROM DATA URL');
        // For data URLs, we can use them directly
        img.src = imageUrl;
      } else {
        // For Firebase Storage URLs, add a cache-busting parameter
        // This can help with CORS issues in some cases
        const cacheBuster = `?t=${Date.now()}`;
        console.log('🔄 LOADING IMAGE FROM URL:', imageUrl.substring(0, 50) + '...');
        img.src = imageUrl + cacheBuster;
        
        // If using Firebase Storage, we might need extra CORS headers
        console.log('⚠️ USING FIREBASE STORAGE URL: CORS might be an issue');
      }
    } catch (error) {
      console.error('❌ OVERALL IMAGE LOADING ERROR:', error);
      reject(error);
    }
  });
};

// Hero Vitals data type
interface VitalsData {
  rhr: string;
  hrv: string;
  sleep: string;
  vo2Max: string;
  lastUpdated: string;
  [key: string]: string; // Add index signature
}

// Extended user profile type that includes our custom fields
interface ExtendedUserProfile {
  id?: string;
  name?: string;
  email?: string;
  photoURL?: string;
  lastUploadedImage?: string;
  verifiedCapabilities?: string | Record<string, unknown>;
  currentVitals?: string | Record<string, unknown>;
  [key: string]: unknown; // Allow for any other properties
}

/**
 * Hero Lab Page - Shows hero assessment, vitals capture, and optimization tracking
 * Now combines analysis functionality when no existing data is available
 */
export default function HeroPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const [profile, setProfile] = useState<ExtendedUserProfile | null>(null)
  const [heroScore, setHeroScore] = useState<Record<string, unknown> | null>(null)
  const [showPremiumModal, setShowPremiumModal] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [activeTab, setActiveTab] = useState<'form' | 'card' | 'goals'>('form') 
  const [isPremium, setIsPremium] = useState(false) // Placeholder for premium status - would come from user profile
  const [verifiedCapabilities, setVerifiedCapabilities] = useState<Record<string, unknown>>({})
  const [currentVitals, setCurrentVitals] = useState<VitalsData | null>(null)
  
  // Analyzing state variables
  const [analysisState, setAnalysisState] = useState<'idle' | 'analyzing' | 'heroVitals' | 'complete'>('idle')
  const [progress, setProgress] = useState(0)
  const [isWearableConnected, setIsWearableConnected] = useState(false)
  const [wearableData, setWearableData] = useState<VitalsData | null>(null)
  const [showManualInput, setShowManualInput] = useState(false)
  const [manualVitals, setManualVitals] = useState<Partial<VitalsData>>({})
  const [photoDate, setPhotoDate] = useState<string | null>(null)
  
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
  const handleManualInputChange = (field: keyof VitalsData, value: string) => {
    setManualVitals(prev => ({
      ...prev,
      [field]: value
    }))
  }
  
  // Handle hero vitals confirmation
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
        
        // Set current vitals in state
        setCurrentVitals(vitalsToSave as VitalsData)
        
        // Complete analysis
        setAnalysisState('complete')
        
      } catch (error) {
        console.error('Error saving hero vitals:', error)
      }
    } else {
      // No hero vitals, just complete
      setAnalysisState('complete')
    }
  }
  
  // Skip hero vitals entry
  const handleSkipVitals = () => {
    setAnalysisState('complete')
  }
  
  // Start analysis process
  const startAnalysis = async () => {
    if (!profile || !profile.lastUploadedImage) {
      return
    }
    
    setAnalysisState('analyzing')
    setProgress(0)
    
    // Check for wearable data
    checkWearableConnection()
    
    // Set photo date (current date by default)
    setPhotoDate(new Date().toISOString().split('T')[0])
    
    // Simulate analysis progress
    const interval = setInterval(() => {
      setProgress((prevProgress) => {
        if (prevProgress >= 100) {
          clearInterval(interval)
          setAnalysisState('heroVitals')
          return 100
        }
        return prevProgress + 5
      })
    }, 200)
    
    // In a real implementation, you would:
    // 1. Perform actual pose analysis
    // 2. Calculate scores
    // 3. Save results to user profile
    // 4. Then move to vitals stage
    try {
      if (profile.lastUploadedImage) {
        // Placeholder for real analysis results
        // const analysisResults = await performPoseAnalysis(profile.lastUploadedImage)
        
        // Generate mock scores for demo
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
        
        // In a real app, save scores to database
        // await saveApexScore({
        //   userId: user.uid, 
        //   imageUrl: profile.lastUploadedImage,
        //   aestheticScore: mockScores.aestheticScore,
        //   performanceScore: mockScores.performanceScore,
        //   compositeScore: mockScores.compositeScore,
        //   predictedFeats: mockScores.predictedFeats
        // })
      }
    } catch (error) {
      console.error('Error performing analysis:', error)
      // Continue to vitals collection anyway
    }
  }
  
  // Load user data function to be reused
  const loadUserData = async () => {
    if (!user) return
    
    try {
      setLoadingData(true)
      const userProfile = await getUserProfile(user.uid)
      setProfile(userProfile as ExtendedUserProfile)
      
      const latestScore = await getLatestHeroScore(user.uid)
      setHeroScore(latestScore)
      
      // In a real app, premium status would come from user profile or subscription service
      setIsPremium(false)
      
      // Load verified capabilities
      if (userProfile && (userProfile as ExtendedUserProfile).verifiedCapabilities) {
        try {
          const verified = typeof (userProfile as ExtendedUserProfile).verifiedCapabilities === 'string'
            ? JSON.parse((userProfile as ExtendedUserProfile).verifiedCapabilities as string)
            : (userProfile as ExtendedUserProfile).verifiedCapabilities
            
          setVerifiedCapabilities(verified as Record<string, unknown>)
        } catch (e) {
          console.error('Error parsing verified capabilities:', e)
        }
      }
      
      // Load current vitals
      if (userProfile && (userProfile as ExtendedUserProfile).currentVitals) {
        try {
          const vitals = typeof (userProfile as ExtendedUserProfile).currentVitals === 'string'
            ? JSON.parse((userProfile as ExtendedUserProfile).currentVitals as string)
            : (userProfile as ExtendedUserProfile).currentVitals
            
          setCurrentVitals(vitals as VitalsData)
        } catch (e) {
          console.error('Error parsing current vitals:', e)
        }
      }
      
      setAnalysisState('idle')
    } catch (error) {
      console.error('Error loading user data:', error)
    } finally {
      setLoadingData(false)
    }
  }
  
  // Redirect if not authenticated
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login?redirectTo=/hero')
      return
    }
    
    if (user) {
      loadUserData()
    }
  }, [user, loading, router])
  
  // Handle upgrade CTA
  const handleUpgradeClick = () => {
    setShowPremiumModal(true)
  }
  
  // Handle upload photo button
  const handleUploadPhoto = () => {
    router.push('/upload')
  }
  
  // Loading state
  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full"></div>
      </div>
    )
  }
  
  // If we are in analyzing/vitals/complete state, show that UI
  if (analysisState === 'analyzing' || analysisState === 'heroVitals' || analysisState === 'complete') {
    return (
      <main className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4">
        {analysisState === 'analyzing' && (
          <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 flex flex-col items-center">
            <h1 className="text-3xl font-bold mb-2">Analyzing Your Form</h1>
            <p className="text-gray-400 mb-8 text-center">
              Our AI is mapping your proportions, analyzing posture, and creating your Hero Form.
            </p>
            
            {/* Progress bar */}
            <div className="w-full h-2 bg-gray-800 rounded-full mb-4 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-yellow-500 to-yellow-600 rounded-full" 
                style={{ width: `${progress}%` }}
              />
            </div>
            
            {/* Stage indicator */}
            <div className="text-sm text-gray-400">
              {progress < 30 ? 'Analyzing body composition...' : 
               progress < 60 ? 'Mapping posture and alignment...' : 
               progress < 90 ? 'Generating aesthetic score...' :
               'Finalizing Hero Form...'}
            </div>
          </div>
        )}
        
        {analysisState === 'heroVitals' && (
          <div className="max-w-lg w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800">
            <h1 className="text-2xl font-bold mb-2">Capture Hero Vitals</h1>
            <p className="text-gray-400 mb-6">
              Adding hero vitals data increases the accuracy of your Hero Form and performance metrics.
            </p>
            
            {isWearableConnected && wearableData && (
              <div className="mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-medium">
                    {photoDate && new Date(photoDate).toDateString() !== new Date().toDateString() 
                      ? `Vitals from ${new Date(photoDate).toLocaleDateString()}`
                      : 'Latest Vitals from Your Wearable'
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
                
                {/* Manual input fields - same as in wearable connected case */}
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
                
                <div className="mt-6 pt-4 border-t border-gray-800">
                  <button className="text-yellow-400 text-sm flex items-center mx-auto">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    Connect a Wearable Device
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
        
        {analysisState === 'complete' && (
          <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 flex flex-col items-center">
            <div className="w-20 h-20 bg-green-900/30 rounded-full flex items-center justify-center mb-6">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold mb-2">Analysis Complete</h1>
            <p className="text-gray-400 mb-6 text-center">
              Your Hero Form is ready to view
            </p>
            <div className="animate-pulse text-gray-500 text-sm">
              Finalizing your results...
            </div>
          </div>
        )}
      </main>
    )
  }
  
  // Empty state - no Hero Form data yet, but we have a profile
  if (profile && (!heroScore || !profile.lastUploadedImage)) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white p-6">
        <div className="max-w-md w-full bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 flex flex-col items-center">
          <h1 className="text-2xl font-bold mb-4">Create Your Hero Form</h1>
          <p className="text-gray-400 mb-6 text-center">
            We need a photo to analyze and create your personalized Hero Form.
          </p>
          
          <div className="space-y-4 w-full">
            <button 
              onClick={() => router.push('/reveal')}
              className="w-full px-6 py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 flex items-center justify-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.121-1.121A2 2 0 0011.172 3H8.828a2 2 0 00-1.414.586L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
              </svg>
              Create Your Hero Form
            </button>
            
            {profile && profile.lastUploadedImage && !heroScore && (
              <button 
                onClick={() => startAnalysis()}
                className="w-full px-6 py-3 bg-yellow-900/30 text-yellow-400 font-medium rounded-md hover:bg-yellow-900/50 flex items-center justify-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                </svg>
                Analyze Existing Photo
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }
  
  // Default state - we have heroScore data
  return (
    <main className="min-h-screen bg-black text-white pt-24 pb-16">
      <div className="max-w-5xl mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-center mb-10">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold">Hero Lab</h1>
            <p className="text-gray-400 mt-2">
              Your assessment, optimization, and verification center
            </p>
          </div>
          
          <button
            onClick={handleUpgradeClick}
            className="mt-4 md:mt-0 px-6 py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 shadow-lg shadow-yellow-600/20 transition-all duration-200"
          >
            Upgrade to Pro
          </button>
        </div>
        
        {/* Tab Navigation */}
        <div className="mb-8 border-b border-gray-800">
          <div className="flex space-x-1">
            <button
              onClick={() => setActiveTab('form')}
              className={`px-4 py-3 text-sm font-medium ${
                activeTab === 'form'
                  ? 'text-yellow-400 border-b-2 border-yellow-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Hero Assessment
            </button>
            <button
              onClick={() => setActiveTab('card')}
              className={`px-4 py-3 text-sm font-medium ${
                activeTab === 'card'
                  ? 'text-yellow-400 border-b-2 border-yellow-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Hero Identity
            </button>
            <button
              onClick={() => setActiveTab('goals')}
              className={`px-4 py-3 text-sm font-medium ${
                activeTab === 'goals'
                  ? 'text-yellow-400 border-b-2 border-yellow-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Optimization Path
            </button>
          </div>
        </div>
        
        {/* Hero Assessment Tab */}
        {activeTab === 'form' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Hero Form Visualization - 5/12 width */}
            <div className="lg:col-span-5 space-y-6">
              {/* Hero Form Display */}
              <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">Hero Form</h2>
                  <span className="text-sm text-gray-400">
                    Tier {Math.floor(heroScore.compositeScore / 10)}
                  </span>
                </div>
                
                <div className="aspect-[3/4] bg-gray-800 rounded-lg overflow-hidden relative">
                  {profile?.lastUploadedImage ? (
                    <img
                      src={profile.lastUploadedImage}
                      alt="Your Hero Form"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500">
                      No image available
                    </div>
                  )}
                  
                  {/* Elegant overlay */}
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/60">
                    <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                      <div className="px-3 py-1 bg-yellow-500/90 text-black text-xs font-semibold rounded-full">
                        TIER {Math.floor(heroScore.compositeScore / 10)}
                      </div>
                      <div className="px-3 py-1 bg-black/60 text-white text-xs font-semibold rounded-full backdrop-blur-sm">
                        {heroScore.archetype || 'Base Form'}
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Optimization Progress */}
                <div className="mt-4">
                  <div className="flex justify-between items-center mb-1 text-xs">
                    <span className="text-gray-400">Optimization Level</span>
                    <span className="text-yellow-400">{heroScore.compositeScore}%</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-yellow-600 to-yellow-400" 
                      style={{ width: `${heroScore.compositeScore}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between mt-1 text-xs text-gray-500">
                    <span>Tier {Math.floor(heroScore.compositeScore / 10)}</span>
                    <span>Tier {Math.floor(heroScore.compositeScore / 10) + 1}</span>
                  </div>
                </div>
                
                {/* Action buttons */}
                <div className="mt-4 flex space-x-2">
                  <Link 
                    href="/reveal?action=update"
                    className="flex-1 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm rounded text-center"
                  >
                    New Assessment
                  </Link>
                  <button
                    onClick={handleUpgradeClick}
                    className="flex-1 px-3 py-2 bg-yellow-900/30 hover:bg-yellow-900/50 text-yellow-400 text-sm rounded"
                  >
                    Enhanced Analysis
                  </button>
                </div>
              </div>
              
              {/* Archetype Classification */}
              <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
                <h2 className="text-xl font-semibold mb-4">Archetype Classification</h2>
                <div className="flex items-center space-x-4 mb-4">
                  <div className="w-16 h-16 rounded-full bg-yellow-900/30 flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-yellow-400">{heroScore.archetype || 'Standard'}</h3>
                    <p className="text-sm text-gray-400">
                      {getArchetypeDescription(heroScore.archetype || 'Standard')}
                    </p>
                  </div>
                </div>
                
                {/* Archetype progression */}
                <div>
                  <div className="flex justify-between items-center mb-1 text-xs">
                    <span className="text-gray-400">Archetype Mastery</span>
                    <span className="text-yellow-400">{Math.round(heroScore.compositeScore * 0.9)}%</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-yellow-600 to-yellow-400" 
                      style={{ width: `${Math.round(heroScore.compositeScore * 0.9)}%` }}
                    ></div>
                  </div>
                  <div className="mt-3 text-xs text-gray-400">
                    <div className="flex justify-between mb-1">
                      <span>Next Archetype:</span>
                      <span className="text-white">{getNextArchetypeTier(heroScore.archetype || 'Standard')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Requirements:</span>
                      <span className="text-yellow-400">85% Mastery</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Metrics and Capabilities - 7/12 width */}
            <div className="lg:col-span-7 space-y-6">
              {/* Core Metrics */}
              <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
                <h2 className="text-xl font-semibold mb-4">Hero Metrics</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  {/* Main Composite Score */}
                  <div className="bg-gray-800/60 p-4 rounded-lg text-center">
                    <div className="text-xs uppercase tracking-wider text-gray-400 mb-1">Hero Score</div>
                    <div className="text-3xl font-bold text-yellow-400">{heroScore.compositeScore}</div>
                    <div className="text-xs text-gray-500 mt-1">Overall Rating</div>
                  </div>
                  
                  {/* Aesthetic Score */}
                  <div className="bg-gray-800/60 p-4 rounded-lg text-center">
                    <div className="text-xs uppercase tracking-wider text-gray-400 mb-1">Aesthetic</div>
                    <div className="text-3xl font-bold text-blue-400">{heroScore.aestheticScore}</div>
                    <div className="text-xs text-gray-500 mt-1">Form & Symmetry</div>
                  </div>
                  
                  {/* Performance Score */}
                  <div className="bg-gray-800/60 p-4 rounded-lg text-center">
                    <div className="text-xs uppercase tracking-wider text-gray-400 mb-1">Performance</div>
                    <div className="text-3xl font-bold text-green-400">{heroScore.performanceScore}</div>
                    <div className="text-xs text-gray-500 mt-1">Physical Capability</div>
                  </div>
                </div>
                
                {/* Refined attribute display */}
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm">Physical Strength</span>
                      <span className="text-sm text-yellow-400">{getAttributeValue('strength', heroScore)}</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-red-500" 
                        style={{ width: `${getAttributePercent('strength', heroScore)}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm">Cardiovascular Health</span>
                      <span className="text-sm text-yellow-400">{getAttributeValue('endurance', heroScore)}</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-green-500" 
                        style={{ width: `${getAttributePercent('endurance', heroScore)}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm">Vitality Index</span>
                      <span className="text-sm text-yellow-400">{getAttributeValue('vitality', heroScore)}</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-500" 
                        style={{ width: `${getAttributePercent('vitality', heroScore)}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm">Aesthetic Score</span>
                      <span className="text-sm text-yellow-400">{getAttributeValue('aesthetics', heroScore)}</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-purple-500" 
                        style={{ width: `${getAttributePercent('aesthetics', heroScore)}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Capability Projections */}
              <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
                <div className="flex justify-between items-center mb-5">
                  <h2 className="text-xl font-semibold">Capability Projections</h2>
                  <Link
                    href="/capabilities"
                    className="text-sm text-yellow-400 hover:text-yellow-300 transition-colors"
                  >
                    Verify Capabilities →
                  </Link>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Enhanced capability cards */}
                  {heroScore.predictedFeats && Object.entries(heroScore.predictedFeats).map(([key, value]) => {
                    const verified = verifiedCapabilities && verifiedCapabilities[key];
                    const icon = getCapabilityIcon(key);
                    const name = getCapabilityName(key);
                    
                    return (
                      <div key={key} className={`p-3 ${verified ? 'bg-green-900/20 border border-green-800/40' : 'bg-gray-800/40'} rounded-lg`}>
                        <div className="flex items-center space-x-3">
                          <div className={`w-10 h-10 rounded-lg ${verified ? 'bg-green-800/30' : 'bg-gray-700/60'} flex items-center justify-center flex-shrink-0`}>
                            {icon}
                          </div>
                          <div>
                            <div className="text-sm font-medium flex items-center">
                              {name}
                              {verified && (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-400 ml-1" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              )}
                            </div>
                            <div className="flex items-baseline space-x-1">
                              <span className={`text-base ${verified ? 'text-green-400' : 'text-yellow-400'}`}>{value}</span>
                              <span className="text-xs text-gray-400">{getCapabilityUnit(key)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                
                {isPremium ? (
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-yellow-900/20 border border-yellow-800/40 p-3 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-yellow-800/30 flex items-center justify-center flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                          </svg>
                        </div>
                        <div>
                          <div className="text-sm font-medium">Optimization Blueprint</div>
                          <div className="text-xs text-gray-400">
                            Personalized path to your next tier
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-yellow-900/20 border border-yellow-800/40 p-3 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-yellow-800/30 flex items-center justify-center flex-shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <div className="text-sm font-medium">Verified Status</div>
                          <div className="text-xs text-gray-400">
                            Professional verification of achievements
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button 
                    onClick={handleUpgradeClick}
                    className="mt-4 w-full p-3 bg-yellow-900/30 hover:bg-yellow-900/50 text-yellow-400 font-medium rounded-lg transition-colors flex items-center justify-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                    </svg>
                    Unlock Premium Features
                  </button>
                )}
              </div>
              
              {/* Hero Vitals Summary - If available */}
              {currentVitals && (
                <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold">Hero Vitals</h2>
                    <span className="text-sm text-gray-400">
                      Last Updated: {new Date(currentVitals.lastUpdated).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {currentVitals.rhr && (
                      <div className="p-3 bg-gray-800/50 rounded-lg text-center">
                        <div className="text-sm text-gray-400 mb-1">RHR</div>
                        <div className="text-xl font-medium">{currentVitals.rhr}</div>
                        <div className="text-xs text-gray-500">BPM</div>
                      </div>
                    )}
                    
                    {currentVitals.hrv && (
                      <div className="p-3 bg-gray-800/50 rounded-lg text-center">
                        <div className="text-sm text-gray-400 mb-1">HRV</div>
                        <div className="text-xl font-medium">{currentVitals.hrv}</div>
                        <div className="text-xs text-gray-500">ms</div>
                      </div>
                    )}
                    
                    {currentVitals.sleep && (
                      <div className="p-3 bg-gray-800/50 rounded-lg text-center">
                        <div className="text-sm text-gray-400 mb-1">Sleep Quality</div>
                        <div className="text-xl font-medium">{currentVitals.sleep}</div>
                        <div className="text-xs text-gray-500">/100</div>
                      </div>
                    )}
                    
                    {currentVitals.vo2Max && (
                      <div className="p-3 bg-gray-800/50 rounded-lg text-center">
                        <div className="text-sm text-gray-400 mb-1">VO2 Max</div>
                        <div className="text-xl font-medium">{currentVitals.vo2Max}</div>
                        <div className="text-xs text-gray-500">ml/kg/min</div>
                      </div>
                    )}
                  </div>
                  
                  <div className="mt-4">
                    <Link
                      href="/reveal?action=update"
                      className="text-sm text-yellow-400 hover:underline flex items-center"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                      </svg>
                      Update Vitals
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Hero Card Tab */}
        {activeTab === 'card' && (
          <div className="grid grid-cols-1 gap-6">
            <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold">Your Hero Identity</h2>
                <button
                  onClick={handleUpgradeClick}
                  className="text-sm text-yellow-400 px-4 py-2 border border-yellow-500/30 rounded-md hover:bg-yellow-500/10 transition-colors"
                >
                  Upgrade to Pro
                </button>
              </div>
              
              <HeroCard 
                profileImage={profile?.lastUploadedImage || ''}
                heroScore={heroScore}
                isPremium={isPremium}
                verifiedCapabilities={verifiedCapabilities}
                currentVitals={currentVitals}
                onUnlock={handleUpgradeClick}
              />
              
              <div className="mt-6 p-4 bg-gray-900/60 rounded-lg">
                <h3 className="text-sm font-medium text-yellow-400 mb-2">About Hero Identity Cards</h3>
                <p className="text-sm text-gray-300">
                  Your Hero Identity Card is a shareable snapshot of your hero form and capabilities. 
                  Upgrade to Pro to download high-resolution cards and share your progress with friends and coaches.
                </p>
                
                <div className="mt-4 flex items-center text-sm">
                  <div className="flex items-center mr-4">
                    <span className="inline-block w-2 h-2 bg-yellow-400 rounded-full mr-1"></span>
                    <span className="text-gray-400">Projected data</span>
                  </div>
                  <div className="flex items-center">
                    <span className="inline-block w-2 h-2 bg-green-400 rounded-full mr-1"></span>
                    <span className="text-gray-400">Verified capability (✓)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Optimization Path Tab */}
        {activeTab === 'goals' && (
          <div className="bg-gray-900/40 backdrop-blur-md p-8 rounded-xl border border-gray-800 text-center">
            <div className="w-16 h-16 mx-auto bg-yellow-500/20 rounded-full flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold mb-2">Optimization Blueprints Coming Soon</h2>
            <p className="text-gray-400 max-w-lg mx-auto mb-6">
              Set targets, track your progress, and receive personalized optimization plans to reach your next archetype tier.
            </p>
            <button
              onClick={handleUpgradeClick}
              className="px-6 py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 shadow-lg shadow-yellow-600/20 transition-all duration-200"
            >
              Get Early Access
            </button>
          </div>
        )}
      </div>
      
      {/* Premium upgrade modal */}
      {showPremiumModal && (
        <PremiumModal onClose={() => setShowPremiumModal(false)} />
      )}
    </main>
  )
}

// Helper functions for enhancement lab
function getArchetypeDescription(archetype: string): string {
  const descriptions: Record<string, string> = {
    'Standard': 'Balanced foundation with core optimization metrics established.',
    'Oracle': 'Enhanced longevity focus with superior biometric efficiency.',
    'Icon': 'Exceptional aesthetic mastery with perfect symmetry ratios.',
    'Divine': 'Harmonious balance of beauty, strength, and wellness.',
    'Paragon': 'Elite physical performance with superior athletic capability.',
    'Sculptress': 'Masterful body composition with optimal proportions.',
    'Guardian': 'Enhanced durability with exceptional endurance capacity.',
    'Mystic': 'Advanced biometric control with peak wellness indicators.'
  };
  
  return descriptions[archetype as keyof typeof descriptions] || 'Foundation level with unlimited potential for growth.';
}

function getNextArchetypeTier(archetype: string): string {
  const tiers: Record<string, string> = {
    'Standard': 'Enhanced System',
    'Oracle': 'Advanced Oracle',
    'Icon': 'Elite Icon',
    'Divine': 'Prime Divine',
    'Paragon': 'Ultimate Paragon',
    'Sculptress': 'Master Sculptress',
    'Guardian': 'Prime Guardian',
    'Mystic': 'Evolved Mystic'
  };
  
  return tiers[archetype as keyof typeof tiers] || 'Enhanced System';
}

function getAttributeValue(attribute: string, heroScore: { 
  performanceScore: number; 
  aestheticScore: number; 
  compositeScore: number; 
}): string {
  switch(attribute) {
    case 'strength':
      return Math.round(heroScore.performanceScore * 0.7).toString();
    case 'endurance':
      return Math.round(heroScore.performanceScore * 0.8).toString();
    case 'vitality':
      return Math.round((heroScore.performanceScore + heroScore.compositeScore) / 2).toString();
    case 'aesthetics':
      return heroScore.aestheticScore.toString();
    default:
      return '0';
  }
}

function getAttributePercent(attribute: string, heroScore: { 
  performanceScore: number; 
  aestheticScore: number; 
  compositeScore: number; 
}): number {
  // Convert attribute values to percentages for the progress bars
  switch(attribute) {
    case 'strength':
      return Math.min(100, Math.round(heroScore.performanceScore * 0.7));
    case 'endurance':
      return Math.min(100, Math.round(heroScore.performanceScore * 0.8));
    case 'vitality':
      return Math.min(100, Math.round((heroScore.performanceScore + heroScore.compositeScore) / 2));
    case 'aesthetics':
      return Math.min(100, heroScore.aestheticScore);
    default:
      return 0;
  }
}

function getCapabilityIcon(key: string) {
  // Return SVG icon based on capability type
  switch(key) {
    case 'run5k':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      );
    case 'deadlift':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      );
    case 'lifespanGain':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      );
    default:
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      );
  }
}

function getCapabilityName(key: string): string {
  const names: Record<string, string> = {
    'run5k': '5K Run',
    'deadlift': 'Deadlift',
    'lifespanGain': 'Longevity',
    'pullups': 'Pull-ups',
    'pushups': 'Push-ups',
    'flexibility': 'Flexibility'
  };
  
  return names[key as keyof typeof names] || key;
}

function getCapabilityUnit(key: string): string {
  const units: Record<string, string> = {
    'run5k': 'time',
    'deadlift': 'BW ratio',
    'lifespanGain': 'years',
    'pullups': 'reps',
    'pushups': 'reps',
    'flexibility': 'score'
  };
  
  return units[key as keyof typeof units] || '';
} 