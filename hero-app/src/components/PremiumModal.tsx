'use client'

import { useState, useEffect } from 'react'

interface PremiumModalProps {
  onClose: () => void
}

/**
 * Premium Modal Component
 * Displays a modal with premium upgrade options
 */
export default function PremiumModal({ onClose }: PremiumModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly')
  
  // Close modal when Escape key is pressed
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose])
  
  // Prevent scrolling while modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = 'auto'
    }
  }, [])
  
  // Handle subscription plan selection
  const handlePlanChange = (plan: 'monthly' | 'yearly') => {
    setSelectedPlan(plan)
  }
  
  // Handle premium purchase (mock for now)
  const handlePurchase = () => {
    console.log(`Processing ${selectedPlan} subscription`)
    // In a real app, this would trigger a payment gateway integration
    
    // Simulate successful purchase
    setTimeout(() => {
      alert('Subscription activated successfully!')
      onClose()
    }, 800)
  }
  
  // Premium features list
  const premiumFeatures = [
    'Full Augmentation Profile analysis with detailed measurements',
    'Complete body archetype breakdown with training recommendations',
    'Advanced capability metrics and personalized targets',
    'Performance tracking and progress timeline',
    'Custom training plans based on your Augmentation Profile',
    'Priority access to new features'
  ]
  
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 px-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm" 
        onClick={onClose}
      ></div>
      
      {/* Modal content */}
      <div className="relative z-10 bg-gray-900 rounded-xl shadow-xl max-w-md w-full overflow-hidden">
        {/* Hero gradient header */}
        <div className="h-32 bg-gradient-to-r from-yellow-700 to-yellow-500 flex items-center justify-center relative">
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-black/20"></div>
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-gray-900 to-transparent"></div>
          </div>
          
          <div className="relative text-center">
            <h2 className="text-3xl font-bold text-white">Upgrade to Pro</h2>
            <p className="text-gray-200 mt-1">Unlock advanced features</p>
          </div>
          
          {/* Close button */}
          <button 
            onClick={onClose}
            className="absolute top-3 right-3 text-white/80 hover:text-white"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        {/* Pro Features */}
        <div className="p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Pro Benefits:</h3>
          
          <ul className="space-y-3 mb-6">
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <div>
                <span className="text-white">HD Augmentation Profile</span>
                <p className="text-sm text-gray-400">High-resolution profile with detailed analysis</p>
              </div>
            </li>
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <div>
                <span className="text-white">Advanced System Analysis</span>
                <p className="text-sm text-gray-400">Detailed metrics and insights about your configuration</p>
              </div>
            </li>
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <div>
                <span className="text-white">Shareable Profile Card</span>
                <p className="text-sm text-gray-400">Share your stats with friends and trainers</p>
              </div>
            </li>
            <li className="flex items-start">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-yellow-400 mr-2 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <div>
                <span className="text-white">Upgrade Path Recommendations</span>
                <p className="text-sm text-gray-400">Personalized enhancement protocols</p>
              </div>
            </li>
          </ul>
          
          {/* Subscription options */}
          <div className="bg-gray-800 rounded-lg p-4 mb-6">
            <div className="flex mb-4">
              <button
                onClick={() => setSelectedPlan('monthly')}
                className={`flex-1 py-2 text-center text-sm rounded-l-md transition-colors ${
                  selectedPlan === 'monthly'
                    ? 'bg-yellow-500 text-black font-medium'
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setSelectedPlan('yearly')}
                className={`flex-1 py-2 text-center text-sm rounded-r-md transition-colors ${
                  selectedPlan === 'yearly'
                    ? 'bg-yellow-500 text-black font-medium'
                    : 'bg-gray-700 text-gray-300'
                }`}
              >
                Yearly (Save 20%)
              </button>
            </div>
            
            <div className="text-center">
              <div className="flex items-center justify-center">
                <span className="text-3xl font-bold text-white">
                  {selectedPlan === 'monthly' ? '$9.99' : '$95.88'}
                </span>
                <span className="text-gray-400 ml-1">
                  {selectedPlan === 'monthly' ? '/month' : '/year'}
                </span>
              </div>
              
              {selectedPlan === 'yearly' && (
                <div className="text-sm text-yellow-400 mt-1">
                  Save $23.88 compared to monthly
                </div>
              )}
            </div>
          </div>
          
          {/* CTA buttons */}
          <div className="flex flex-col space-y-3">
            <button className="w-full px-6 py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-black font-medium rounded-md hover:from-yellow-400 hover:to-yellow-500 shadow-lg shadow-yellow-600/20 transition-all duration-200">
              Upgrade Now
            </button>
            <button
              onClick={onClose}
              className="w-full px-6 py-3 bg-gray-800 text-white font-medium rounded-md hover:bg-gray-700 transition-colors"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  )
} 