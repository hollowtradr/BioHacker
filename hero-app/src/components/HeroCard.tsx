'use client'

import { useState, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'
import html2canvas from 'html2canvas'

interface VerifiedCapability {
  value: string;
  date: string;
  verified: boolean;
}

interface HeroCardProps {
  profileImage: string
  heroScore: {
    compositeScore: number
    aestheticScore: number
    performanceScore: number
    archetype?: string
    predictedFeats?: {
      run5k?: string
      deadlift?: string
      lifespanGain?: string
      [key: string]: string | undefined
    }
  }
  isPremium: boolean
  verifiedCapabilities?: Record<string, VerifiedCapability>
  currentVitals?: {
    rhr?: string;
    hrv?: string;
    sleep?: string;
    vo2Max?: string;
  }
  onUnlock?: () => void
}

export default function HeroCard({
  profileImage,
  heroScore,
  isPremium,
  verifiedCapabilities,
  currentVitals,
  onUnlock
}: HeroCardProps) {
  const { user } = useAuth()
  const cardRef = useRef<HTMLDivElement>(null)
  const [isDownloading, setIsDownloading] = useState(false)
  const [showWatermark, setShowWatermark] = useState(!isPremium)
  const [cardType, setCardType] = useState<CardType>('standard')
  
  // Get the rank percentile from the composite score (based on a normal distribution)
  const calculatePercentile = (score: number): number => {
    // Simple mapping formula - transform score to percentile
    // 100 = top 1%, 90 = top 5%, 80 = top 15%, etc.
    if (score >= 95) return 1
    if (score >= 90) return 2
    if (score >= 85) return 5
    if (score >= 80) return 10
    if (score >= 75) return 15
    if (score >= 70) return 25
    if (score >= 65) return 35
    return 50
  }
  
  const percentile = calculatePercentile(heroScore.compositeScore)
  
  // Format capabilities for display - prefer verified ones over predicted
  const getCapabilityDisplay = () => {
    const display: string[] = []
    
    // Add 5K Run time
    if (verifiedCapabilities?.run5k?.verified) {
      display.push(`5K: ${verifiedCapabilities.run5k.value} ✓`)
    } else if (heroScore.predictedFeats?.run5k) {
      display.push(`5K: ${heroScore.predictedFeats.run5k}`)
    }
    
    // Add Deadlift
    if (verifiedCapabilities?.deadlift?.verified) {
      display.push(`DL: ${verifiedCapabilities.deadlift.value} ✓`)
    } else if (heroScore.predictedFeats?.deadlift) {
      display.push(`DL: ${heroScore.predictedFeats.deadlift}`)
    }
    
    // Add Lifespan Gain
    if (heroScore.predictedFeats?.lifespanGain) {
      display.push(`Longevity: ${heroScore.predictedFeats.lifespanGain}`)
    }
    
    // If we have verified VO2Max, add it
    if (verifiedCapabilities?.vo2Max?.verified) {
      display.push(`VO2: ${verifiedCapabilities.vo2Max.value} ✓`)
    } else if (currentVitals?.vo2Max) {
      display.push(`VO2: ${currentVitals.vo2Max}`)
    }
    
    return display
  }
  
  // Format vital metrics for display
  const getVitalsDisplay = () => {
    if (!currentVitals) return null
    
    const vitals: string[] = []
    
    if (currentVitals.rhr) vitals.push(`RHR: ${currentVitals.rhr}`)
    if (currentVitals.hrv) vitals.push(`HRV: ${currentVitals.hrv}`)
    
    return vitals.length > 0 ? vitals : null
  }
  
  // Get verification badge status
  const getVerificationStatus = () => {
    if (!verifiedCapabilities) return 'projected'
    
    // Check if we have at least one verified capability
    const hasVerified = Object.values(verifiedCapabilities).some(cap => cap.verified)
    
    return hasVerified ? 'verified' : 'projected'
  }
  
  // Download the card as an image
  const downloadCard = async () => {
    if (!cardRef.current || !isPremium) {
      if (onUnlock) onUnlock()
      return
    }
    
    try {
      setIsDownloading(true)
      
      // Use html2canvas to take a screenshot of the card
      const canvas = await html2canvas(cardRef.current, {
        scale: 2, // Higher resolution
        backgroundColor: '#000000', 
        logging: false
      })
      
      // Convert to data URL and create download link
      const dataUrl = canvas.toDataURL('image/png')
      const link = document.createElement('a')
      link.download = `${user?.displayName || 'Hero'}-Card.png`
      link.href = dataUrl
      link.click()
    } catch (error) {
      console.error('Error downloading card:', error)
    } finally {
      setIsDownloading(false)
    }
  }
  
  // Handle social sharing
  const shareCard = async () => {
    if (!isPremium) {
      if (onUnlock) onUnlock()
      return
    }
    
    try {
      // If Web Share API is supported
      if (navigator.share) {
        await navigator.share({
          title: 'My Hero Card',
          text: `Check out my Hero Form! Hero Score: ${heroScore.compositeScore}`,
          // In a real app, this would be a URL to a sharable version of the card
          url: 'https://hero-app.example.com/share'
        })
      } else {
        // Fallback for browsers that don't support Web Share API
        alert('Sharing not supported in this browser. Download the image instead.')
      }
    } catch (error) {
      console.error('Error sharing card:', error)
    }
  }
  
  // If no score data is available yet
  if (!heroScore) {
    return (
      <div className="relative overflow-hidden bg-black border border-gray-800 rounded-lg shadow-xl">
        <div className="p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-4 bg-gray-800 rounded-full flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-white">No Configuration Yet</h3>
          <p className="mt-2 text-sm text-gray-400">Upload a photo to generate your Augmentation Profile</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3 mx-auto max-w-xs">
        <button
          onClick={() => setCardType('standard')}
          className={`flex-1 p-2 text-xs font-medium rounded-md 
            ${cardType === 'standard' 
              ? 'bg-yellow-500 text-black' 
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}
        >
          Standard
        </button>
        <button
          onClick={() => setCardType('minimal')}
          className={`flex-1 p-2 text-xs font-medium rounded-md 
            ${cardType === 'minimal' 
              ? 'bg-yellow-500 text-black' 
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}
        >
          Minimal
        </button>
        <button
          onClick={() => setCardType('stats')}
          className={`flex-1 p-2 text-xs font-medium rounded-md 
            ${cardType === 'stats' 
              ? 'bg-yellow-500 text-black' 
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`}
        >
          Metrics
        </button>
      </div>
      
      {/* Standard Card */}
      {cardType === 'standard' && (
        <div 
          ref={cardRef}
          className={`relative overflow-hidden bg-black border border-gray-800 rounded-lg shadow-xl mx-auto max-w-xs ${isPremium ? '' : 'hero-card-blur'}`}
        >
          {/* Background glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/10 via-transparent to-yellow-500/5"></div>
          
          {/* Header */}
          <div className="relative z-10 p-4 border-b border-gray-800 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg shadow-yellow-600/20">
                <span className="font-extrabold text-black text-xs">H</span>
              </div>
              <h3 className="text-sm font-bold text-white">AUGMENTATION PROFILE</h3>
            </div>
            <div className="text-xs text-gray-400">ID: {Math.floor(Math.random() * 10000).toString().padStart(4, '0')}</div>
          </div>
          
          {/* Content */}
          <div className="relative z-10 p-4 space-y-4">
            {/* Image and score */}
            <div className="flex gap-3">
              {/* User image */}
              <div className="w-24 h-32 bg-gray-900 overflow-hidden rounded-md relative border border-gray-800 flex-shrink-0">
                {profileImage ? (
                  <img 
                    src={profileImage} 
                    alt="User profile" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-500">
                    No image
                  </div>
                )}
                
                {/* Overlay status */}
                <div className="absolute bottom-0 left-0 right-0 bg-black/70 py-1 px-2 text-center">
                  <div className="text-xs text-yellow-400 font-medium">MARK {Math.floor(heroScore.compositeScore / 10)}</div>
                </div>
              </div>
              
              {/* Score and stats */}
              <div className="flex-1">
                <div className="mb-2">
                  <div className="text-xs text-gray-400">APEX SCORE</div>
                  <div className="text-3xl font-bold text-yellow-400">{heroScore.compositeScore}</div>
                </div>
                
                <div className="space-y-1">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-gray-400">AESTHETICS</span>
                      <span className="text-xs text-blue-400">{heroScore.aestheticScore}</span>
                    </div>
                    <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-500" 
                        style={{ width: `${heroScore.aestheticScore}%` }}
                      ></div>
                    </div>
                  </div>
                  
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-gray-400">PERFORMANCE</span>
                      <span className="text-xs text-green-400">{heroScore.performanceScore}</span>
                    </div>
                    <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-green-500" 
                        style={{ width: `${heroScore.performanceScore}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Classification */}
            <div className="pb-3 border-b border-gray-800">
              <div className="text-xs text-gray-400 mb-1">SYSTEM CLASSIFICATION</div>
              <div className="flex items-center gap-2">
                <div className="bg-yellow-500/10 h-5 w-5 rounded-full flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="text-sm font-bold text-white">{heroScore.archetype || 'Standard'}</div>
              </div>
            </div>
            
            {/* Capabilities */}
            <div>
              <div className="text-xs text-gray-400 mb-2">PROJECTED CAPABILITIES</div>
              <div className="grid grid-cols-2 gap-2">
                {heroScore.predictedFeats && Object.entries(heroScore.predictedFeats).map(([key, value], idx) => {
                  const verified = verifiedCapabilities && verifiedCapabilities[key];
                  
                  return idx < 4 ? (
                    <div key={key} className="flex items-center gap-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${verified ? 'bg-green-400' : 'bg-yellow-400'}`}></div>
                      <div className="text-xs">
                        <span className="text-gray-400">{getCapabilityName(key)}:</span> 
                        <span className={`ml-1 ${verified ? 'text-green-400' : 'text-white'}`}>
                          {value}
                          {verified && '✓'}
                        </span>
                      </div>
                    </div>
                  ) : null;
                })}
              </div>
            </div>
            
            {/* Bionic Metrics - If available */}
            {currentVitals && (
              <div className="pt-2 border-t border-gray-800">
                <div className="text-xs text-gray-400 mb-2">BIONIC METRICS</div>
                <div className="grid grid-cols-2 gap-2">
                  {currentVitals.rhr && (
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div>
                      <div className="text-xs">
                        <span className="text-gray-400">RHR:</span> 
                        <span className="ml-1 text-white">{currentVitals.rhr}</span>
                      </div>
                    </div>
                  )}
                  
                  {currentVitals.hrv && (
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-purple-400"></div>
                      <div className="text-xs">
                        <span className="text-gray-400">HRV:</span> 
                        <span className="ml-1 text-white">{currentVitals.hrv}</span>
                      </div>
                    </div>
                  )}
                  
                  {currentVitals.vo2Max && (
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-400"></div>
                      <div className="text-xs">
                        <span className="text-gray-400">VO2:</span> 
                        <span className="ml-1 text-white">{currentVitals.vo2Max}</span>
                      </div>
                    </div>
                  )}
                  
                  {currentVitals.sleep && (
                    <div className="flex items-center gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-yellow-400"></div>
                      <div className="text-xs">
                        <span className="text-gray-400">Sleep:</span> 
                        <span className="ml-1 text-white">{currentVitals.sleep}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          
          {/* Footer */}
          <div className="relative z-10 p-3 pt-2 bg-black/60 border-t border-gray-800/60 flex justify-between items-center">
            <div className="text-xs text-gray-500">
              {new Date().toISOString().split('T')[0]}
            </div>
            <div className="text-xs text-gray-500">HERO</div>
          </div>
          
          {/* Pro upgrade overlay */}
          {!isPremium && (
            <div className="absolute inset-0 z-20 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-4">
              <div className="w-12 h-12 mb-3 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg shadow-yellow-600/20">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-black" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Unlock HD Profiles</h3>
              <p className="text-gray-400 text-sm text-center mb-4">
                Upgrade to Pro to download high-resolution profiles and unlock all metrics.
              </p>
              <button
                onClick={onUnlock}
                className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 transition-colors"
              >
                Upgrade to Pro
              </button>
            </div>
          )}
        </div>
      )}
      
      {/* Minimal Card */}
      {cardType === 'minimal' && (
        <div 
          ref={cardRef}
          className={`relative overflow-hidden bg-black border border-gray-800 rounded-lg shadow-xl mx-auto max-w-xs ${isPremium ? '' : 'hero-card-blur'}`}
        >
          {/* Background glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/10 via-transparent to-yellow-500/5"></div>
          
          <div className="relative z-10">
            {/* User image with overlay */}
            <div className="w-full aspect-[4/5] bg-gray-900 overflow-hidden relative">
              {profileImage ? (
                <img 
                  src={profileImage} 
                  alt="User profile" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500">
                  No image
                </div>
              )}
              
              {/* Overlay with stats */}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent">
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="bg-black/40 backdrop-blur-sm px-2 py-1 rounded-full">
                      <div className="text-xs font-bold text-white">
                        {heroScore.archetype || 'Standard'}
                      </div>
                    </div>
                    <div className="bg-yellow-500/90 px-2 py-1 rounded-full">
                      <div className="text-xs font-bold text-black">
                        MARK {Math.floor(heroScore.compositeScore / 10)}
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-black/60 backdrop-blur-sm p-3 rounded-lg">
                    <div className="flex items-baseline gap-2 mb-2">
                      <div className="text-2xl font-bold text-yellow-400">{heroScore.compositeScore}</div>
                      <div className="text-xs text-gray-400">APEX SCORE</div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="text-xs text-gray-400">AESTHETICS</div>
                        <div className="text-sm text-blue-400">{heroScore.aestheticScore}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gray-400">PERFORMANCE</div>
                        <div className="text-sm text-green-400">{heroScore.performanceScore}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Footer */}
            <div className="p-3 bg-black/80 border-t border-gray-800/60 flex justify-between items-center">
              <div className="text-xs text-gray-500 font-medium">HERO</div>
              <div className="text-xs text-gray-500">{Math.floor(Math.random() * 10000).toString().padStart(4, '0')}</div>
            </div>
          </div>
          
          {/* Pro upgrade overlay */}
          {!isPremium && (
            <div className="absolute inset-0 z-20 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-4">
              <div className="w-12 h-12 mb-3 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg shadow-yellow-600/20">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-black" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Unlock HD Profiles</h3>
              <p className="text-gray-400 text-sm text-center mb-4">
                Upgrade to Pro to download high-resolution profiles and unlock all metrics.
              </p>
              <button
                onClick={onUnlock}
                className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 transition-colors"
              >
                Upgrade to Pro
              </button>
            </div>
          )}
        </div>
      )}
      
      {/* Stats Card */}
      {cardType === 'stats' && (
        <div 
          ref={cardRef}
          className={`relative overflow-hidden bg-black border border-gray-800 rounded-lg shadow-xl mx-auto max-w-xs ${isPremium ? '' : 'hero-card-blur'}`}
        >
          {/* Background glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/10 via-transparent to-yellow-500/5"></div>
          
          {/* Header */}
          <div className="relative z-10 p-4 border-b border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg shadow-yellow-600/20">
                <span className="font-extrabold text-black text-xs">H</span>
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">SYSTEM METRICS</h3>
                <div className="text-xs text-gray-400">MARK {Math.floor(heroScore.compositeScore / 10)}</div>
              </div>
            </div>
            <div className="text-3xl font-bold text-yellow-400">{heroScore.compositeScore}</div>
          </div>
          
          {/* Scores */}
          <div className="relative z-10 p-4 grid grid-cols-2 gap-4">
            <div className="bg-gray-900/60 rounded-lg p-3">
              <div className="text-xs text-gray-400 mb-1">AESTHETICS</div>
              <div className="text-2xl font-bold text-blue-400">{heroScore.aestheticScore}</div>
            </div>
            
            <div className="bg-gray-900/60 rounded-lg p-3">
              <div className="text-xs text-gray-400 mb-1">PERFORMANCE</div>
              <div className="text-2xl font-bold text-green-400">{heroScore.performanceScore}</div>
            </div>
            
            <div className="bg-gray-900/60 rounded-lg p-3">
              <div className="text-xs text-gray-400 mb-1">CLASSIFICATION</div>
              <div className="text-sm font-bold text-white">{heroScore.archetype || 'Standard'}</div>
            </div>
            
            <div className="bg-gray-900/60 rounded-lg p-3">
              <div className="text-xs text-gray-400 mb-1">RANK</div>
              <div className="text-sm font-bold text-white">TOP {Math.floor(Math.random() * 10) + 1}%</div>
            </div>
          </div>
          
          {/* Main capabilities */}
          {heroScore.predictedFeats && (
            <div className="relative z-10 p-4 border-t border-gray-800">
              <div className="text-xs text-gray-400 mb-2">PROJECTED CAPABILITIES</div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                {Object.entries(heroScore.predictedFeats).map(([key, value]) => {
                  const verified = verifiedCapabilities && verifiedCapabilities[key];
                  return (
                    <div key={key} className="flex items-center gap-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${verified ? 'bg-green-400' : 'bg-yellow-400'}`}></div>
                      <div className="text-xs">
                        <span className="text-gray-400">{getCapabilityName(key)}:</span> 
                        <span className={`ml-1 ${verified ? 'text-green-400' : 'text-white'}`}>
                          {value}
                          {verified && '✓'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          
          {/* Footer */}
          <div className="relative z-10 p-3 pt-2 bg-black/60 border-t border-gray-800/60 flex justify-between items-center">
            <div className="text-xs text-gray-500">
              {new Date().toISOString().split('T')[0]}
            </div>
            <div className="text-xs text-gray-500">ID: {Math.floor(Math.random() * 10000).toString().padStart(4, '0')}</div>
          </div>
          
          {/* Pro upgrade overlay */}
          {!isPremium && (
            <div className="absolute inset-0 z-20 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center p-4">
              <div className="w-12 h-12 mb-3 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center shadow-lg shadow-yellow-600/20">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-black" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-white mb-1">Unlock HD Profiles</h3>
              <p className="text-gray-400 text-sm text-center mb-4">
                Upgrade to Pro to download high-resolution profiles and unlock all metrics.
              </p>
              <button
                onClick={onUnlock}
                className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 transition-colors"
              >
                Upgrade to Pro
              </button>
            </div>
          )}
        </div>
      )}
      
      {/* Download button */}
      {isPremium && (
        <div className="flex justify-center">
          <button
            onClick={downloadCard}
            disabled={isDownloading}
            className="mt-2 flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-700 transition-colors"
          >
            {isDownloading ? (
              <>
                <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
                <span>Generating...</span>
              </>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>Download Profile</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
} 