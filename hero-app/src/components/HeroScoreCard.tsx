'use client'

import { useState } from 'react'

interface HeroScoreCardProps {
  score: number
  aestheticScore: number
  performanceScore: number
  isPremium: boolean
  onUnlock: () => void
}

export default function HeroScoreCard({ 
  score, 
  aestheticScore, 
  performanceScore,
  isPremium,
  onUnlock
}: HeroScoreCardProps) {
  const [showScoreInfo, setShowScoreInfo] = useState(false)
  
  // Derive score tier
  const getTier = (score: number) => {
    if (score >= 90) return 'Mythic'
    if (score >= 80) return 'Elite'
    if (score >= 70) return 'Advanced'
    if (score >= 60) return 'Proficient'
    return 'Developing'
  }
  
  // Get color based on tier
  const getTierColor = (score: number) => {
    if (score >= 90) return 'from-purple-500 to-fuchsia-600'
    if (score >= 80) return 'from-yellow-400 to-yellow-600'
    if (score >= 70) return 'from-blue-400 to-blue-600'
    if (score >= 60) return 'from-green-400 to-green-600'
    return 'from-gray-400 to-gray-500'
  }
  
  // Get description based on tier
  const getTierDescription = (score: number) => {
    if (score >= 90) return 'Exceptional development across all metrics'
    if (score >= 80) return 'Superior form and capability'
    if (score >= 70) return 'Above average form with good potential'
    if (score >= 60) return 'Solid foundation with room to grow'
    return 'Beginning your journey to excellence'
  }
  
  const scorePercentile = ((score - 50) / 50) * 100 // Assuming scores range from 50-100

  return (
    <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Hero Score</h2>
        <button
          onClick={() => setShowScoreInfo(!showScoreInfo)}
          className="text-gray-400 hover:text-white"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
      
      {showScoreInfo && (
        <div className="mb-4 p-3 bg-black/30 border border-gray-700 rounded-lg text-sm text-gray-300">
          <p>Your Hero Score combines aesthetic and performance metrics to quantify your form's development. The higher your score, the closer you are to your projected optimal Hero Form.</p>
        </div>
      )}
      
      <div className="flex flex-col items-center">
        <div className="relative w-32 h-32 mb-4">
          {/* Score display */}
          <div className="absolute inset-0 flex items-center justify-center flex-col">
            <div className="text-4xl font-bold">{score}</div>
            <div className="text-sm text-gray-400">{getTier(score)}</div>
          </div>
          
          {/* Circle background */}
          <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
            {/* Background circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="#2A2A2A"
              strokeWidth="10"
            />
            
            {/* Progress circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke={`url(#${getTier(score).toLowerCase()}-gradient)`}
              strokeWidth="10"
              strokeDasharray="283"
              strokeDashoffset={283 - (283 * scorePercentile) / 100}
              strokeLinecap="round"
            />
            
            {/* Gradient definitions */}
            <defs>
              <linearGradient id="mythic-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#9333EA" />
                <stop offset="100%" stopColor="#D946EF" />
              </linearGradient>
              
              <linearGradient id="elite-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              
              <linearGradient id="advanced-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="100%" stopColor="#2563EB" />
              </linearGradient>
              
              <linearGradient id="proficient-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
              
              <linearGradient id="developing-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#9CA3AF" />
                <stop offset="100%" stopColor="#4B5563" />
              </linearGradient>
            </defs>
          </svg>
        </div>
        
        <p className="text-sm text-center text-gray-300 mb-4">
          {getTierDescription(score)}
        </p>
        
        <div className="w-full grid grid-cols-2 gap-3">
          {/* Aesthetic score */}
          <div className="flex flex-col items-center p-3 bg-gray-800/50 rounded-lg">
            <div className="text-sm text-gray-400 mb-1">Aesthetic</div>
            <div className="text-2xl font-medium">{aestheticScore}</div>
          </div>
          
          {/* Performance score */}
          <div className="flex flex-col items-center p-3 bg-gray-800/50 rounded-lg">
            <div className="text-sm text-gray-400 mb-1">Performance</div>
            <div className="text-2xl font-medium">{performanceScore}</div>
          </div>
        </div>
        
        {!isPremium && (
          <button
            onClick={onUnlock}
            className="w-full mt-4 text-sm text-yellow-400 py-2 border border-yellow-900/50 rounded-lg bg-yellow-900/20 hover:bg-yellow-900/30 transition-colors"
          >
            Unlock Detailed Analysis
          </button>
        )}
      </div>
    </div>
  )
} 