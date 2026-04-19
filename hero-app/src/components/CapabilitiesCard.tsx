'use client'

import { useState } from 'react'

interface VerifiedCapability {
  value: string;
  date: string;
  verified: boolean;
}

interface CapabilitiesCardProps {
  capabilities: {
    run5k?: string
    deadlift?: string
    lifespanGain?: string
    [key: string]: string | undefined
  }
  verifiedCapabilities?: Record<string, VerifiedCapability>
  isPremium: boolean
  onUnlock: () => void
}

export default function CapabilitiesCard({
  capabilities,
  verifiedCapabilities,
  isPremium,
  onUnlock
}: CapabilitiesCardProps) {
  const [showInfo, setShowInfo] = useState(false)
  
  // Default capabilities if none provided
  const defaultCapabilities = {
    run5k: '25:30',
    deadlift: '1.2x BW',
    lifespanGain: '+3.5 years'
  }
  
  // Use provided capabilities or defaults
  const displayedCapabilities = {
    ...defaultCapabilities,
    ...capabilities
  }
  
  // Get capabilities with verification status
  const getCapabilityValue = (key: string, defaultVal: string) => {
    // If we have a verified value, use it and mark as verified
    if (verifiedCapabilities && verifiedCapabilities[key]?.verified) {
      return {
        value: verifiedCapabilities[key].value,
        verified: true
      }
    }
    
    // Otherwise use the predicted value
    return {
      value: displayedCapabilities[key] || defaultVal,
      verified: false
    }
  }
  
  // Full list of capabilities for premium users
  const allCapabilities = isPremium ? [
    { 
      name: '5K Run', 
      ...getCapabilityValue('run5k', '25:30'),
      icon: '🏃' 
    },
    { 
      name: 'Deadlift', 
      ...getCapabilityValue('deadlift', '1.2x BW'),
      icon: '🏋️' 
    },
    { 
      name: 'Lifespan Impact', 
      value: displayedCapabilities.lifespanGain, 
      verified: false,
      icon: '⏳' 
    },
    { 
      name: 'Vertical Jump', 
      ...getCapabilityValue('verticalJump', '18 inches'),
      icon: '⬆️' 
    },
    { 
      name: 'Sprint Speed', 
      ...getCapabilityValue('sprintSpeed', '15 mph'),
      icon: '⚡' 
    },
    { 
      name: 'Reaction Time', 
      ...getCapabilityValue('reactionTime', '220ms'),
      icon: '👁️' 
    }
  ] : [
    { 
      name: '5K Run', 
      ...getCapabilityValue('run5k', '25:30'),
      icon: '🏃' 
    },
    { 
      name: 'Deadlift', 
      ...getCapabilityValue('deadlift', '1.2x BW'),
      icon: '🏋️' 
    },
    { 
      name: 'Lifespan Impact', 
      value: displayedCapabilities.lifespanGain,
      verified: false,
      icon: '⏳' 
    }
  ]
  
  return (
    <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">
          {verifiedCapabilities && Object.values(verifiedCapabilities).some(c => c.verified) 
            ? 'Capabilities' 
            : 'Estimated Capabilities'}
        </h2>
        <button
          onClick={() => setShowInfo(!showInfo)}
          className="text-gray-400 hover:text-white"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
      
      {showInfo && (
        <div className="mb-6 p-3 bg-black/30 border border-gray-700 rounded-lg text-sm text-gray-300">
          <p>These metrics represent your physical capabilities based on your form and logged achievements. Verified capabilities (✓) are based on your logged achievements, while others are projections of what your body is currently optimized to achieve.</p>
        </div>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {allCapabilities.map((capability, index) => (
          <div 
            key={index} 
            className="flex items-center p-4 bg-gray-800/50 rounded-lg"
          >
            <div className="w-10 h-10 rounded-full bg-yellow-500/20 text-yellow-400 flex items-center justify-center mr-3 text-xl">
              {capability.icon}
            </div>
            <div>
              <div className="text-sm text-gray-400">{capability.name}</div>
              <div className="font-medium flex items-center">
                {capability.value}
                {capability.verified && (
                  <span className="ml-1 text-green-400 text-xs">✓</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {!isPremium && (
        <div className="mt-6 pt-6 border-t border-gray-800">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-yellow-500/20 text-yellow-400 flex items-center justify-center text-xl">
              🔒
            </div>
            <div>
              <div className="font-medium">Unlock Advanced Metrics</div>
              <div className="text-sm text-gray-400">See more capabilities and get personalized training targets</div>
            </div>
          </div>
          
          <button
            onClick={onUnlock}
            className="w-full mt-3 py-2.5 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 transition-colors"
          >
            Upgrade to Pro
          </button>
        </div>
      )}
    </div>
  )
} 