'use client'

import { useState } from 'react'

// Define the available archetypes and their descriptions
const archetypeData = {
  'Warrior': {
    description: 'Built for strength and power. Your body is naturally suited for explosive movements and combat sports.',
    strengths: ['Strength training', 'Sprinting', 'Combat sports'],
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    )
  },
  'Athlete': {
    description: 'Versatile and well-rounded. Your body excels at coordination, speed, and adaptability across multiple activities.',
    strengths: ['Team sports', 'Agility training', 'Mixed activities'],
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    )
  },
  'Endurance': {
    description: 'Built for going the distance. Your body naturally excels at sustained effort and aerobic activities.',
    strengths: ['Long-distance running', 'Cycling', 'Swimming'],
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )
  },
  'Aesthetic': {
    description: 'Naturally symmetrical with balanced proportions. Your body is suited for activities that showcase form and physique.',
    strengths: ['Bodybuilding', 'Gymnastics', 'Dance'],
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      </svg>
    )
  },
  'Tactician': {
    description: 'Precision and control focused. Your body-mind connection excels in activities requiring technical mastery.',
    strengths: ['Martial arts', 'Rock climbing', 'Precision sports'],
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    )
  }
}

interface ArchetypeMatchProps {
  archetype: string
  matchPercent: number
  isPremium: boolean
  onUnlock: () => void
}

export default function ArchetypeMatch({
  archetype,
  matchPercent,
  isPremium,
  onUnlock
}: ArchetypeMatchProps) {
  const [showInfo, setShowInfo] = useState(false)
  
  // Default to Warrior if the provided archetype isn't recognized
  const archetypeInfo = archetypeData[archetype as keyof typeof archetypeData] || archetypeData.Warrior
  
  return (
    <div className="bg-gray-900/40 backdrop-blur-md p-6 rounded-xl border border-gray-800">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Your Archetype</h2>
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
        <div className="mb-4 p-3 bg-black/30 border border-gray-700 rounded-lg text-sm text-gray-300">
          <p>Your Hero Archetype identifies your body's natural capabilities and optimal training focus. Each archetype excels at different activities.</p>
        </div>
      )}
      
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-full bg-yellow-500/20 text-yellow-400 flex items-center justify-center">
          {archetypeInfo.icon}
        </div>
        
        <div>
          <h3 className="font-semibold text-lg">{archetype}</h3>
          <div className="text-sm text-gray-400">{matchPercent}% match</div>
        </div>
      </div>
      
      <p className="text-sm text-gray-300 mb-4">
        {isPremium 
          ? archetypeInfo.description
          : archetypeInfo.description.split('.')[0] + '...' /* Show only first sentence if not premium */}
      </p>
      
      {isPremium ? (
        <div>
          <h4 className="font-medium text-sm text-yellow-400 mb-2">Optimal Activities</h4>
          <ul className="text-sm text-gray-300 space-y-1">
            {archetypeInfo.strengths.map((strength, index) => (
              <li key={index} className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-yellow-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                {strength}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <button
          onClick={onUnlock}
          className="w-full text-sm text-yellow-400 py-2 border border-yellow-900/50 rounded-lg bg-yellow-900/20 hover:bg-yellow-900/30 transition-colors"
        >
          Unlock Full Archetype Analysis
        </button>
      )}
    </div>
  )
} 