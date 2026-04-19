import React from 'react';
import { ScoreResult } from '@/lib/pose';

interface ProportionsCardProps {
  proportions: ScoreResult['proportions'];
  isRealImageData?: boolean; // New prop to indicate if data is from real image
  scores?: {
    aesthetic: number;
    performance: number;
    composite: number;
  };
}

const ProportionsCard: React.FC<ProportionsCardProps> = ({ 
  proportions, 
  isRealImageData = true
}) => {
  const { current, ideal, improvementAreas } = proportions;
  
  // Calculate progress bar percentages
  const calculateProgress = (current: number, ideal: number) => {
    const percentage = (current / ideal) * 100;
    return Math.min(100, Math.max(0, percentage));
  };
  
  // Calculate how close the current shoulder-to-hip ratio is to ideal
  const shoulderToHipProgress = ideal.shoulderToHipRatio >= current.shoulderToHipRatio
    ? calculateProgress(current.shoulderToHipRatio, ideal.shoulderToHipRatio)
    : 100 - (calculateProgress(ideal.shoulderToHipRatio, current.shoulderToHipRatio) - 50);

  // Render silhouette comparison
  const renderSilhouettes = () => (
    <div className="flex justify-between">
      <div className="text-center flex-1">
        <div className="relative w-32 h-64 mx-auto">
          {/* Simple silhouette representation of current proportions using SVG */}
          <svg viewBox="0 0 100 200" className="w-full h-full">
            {/* Head */}
            <circle cx="50" cy="30" r="15" fill="#374151" />
            
            {/* Shoulders */}
            <rect 
              x={50 - (current.shoulderWidth * 40)} 
              y="50" 
              width={current.shoulderWidth * 80} 
              height="10" 
              fill="#4B5563" 
              rx="5"
            />
            
            {/* Torso */}
            <path 
              d={`M${50 - (current.shoulderWidth * 40)} 55 
                  L${50 - (current.hipWidth * 40)} 110 
                  L${50 + (current.hipWidth * 40)} 110 
                  L${50 + (current.shoulderWidth * 40)} 55 Z`} 
              fill="#4B5563" 
            />
            
            {/* Hips */}
            <rect 
              x={50 - (current.hipWidth * 40)} 
              y="110" 
              width={current.hipWidth * 80} 
              height="10" 
              fill="#4B5563" 
              rx="5"
            />
            
            {/* Legs */}
            <rect x="40" y="120" width="8" height="70" fill="#4B5563" rx="4" />
            <rect x="52" y="120" width="8" height="70" fill="#4B5563" rx="4" />
          </svg>
          <p className="text-xs mt-2">Your Proportions</p>
        </div>
      </div>
      
      <div className="text-center flex-1">
        <div className="relative w-32 h-64 mx-auto">
          {/* Simple silhouette representation of ideal proportions using SVG */}
          <svg viewBox="0 0 100 200" className="w-full h-full">
            {/* Head */}
            <circle cx="50" cy="30" r="15" fill="#FBBF24" />
            
            {/* Shoulders */}
            <rect 
              x={50 - (current.hipWidth * ideal.shoulderToHipRatio * 40)} 
              y="50" 
              width={current.hipWidth * ideal.shoulderToHipRatio * 80} 
              height="10" 
              fill="#F59E0B" 
              rx="5"
            />
            
            {/* Torso */}
            <path 
              d={`M${50 - (current.hipWidth * ideal.shoulderToHipRatio * 40)} 55 
                  L${50 - (current.hipWidth * 40)} 110 
                  L${50 + (current.hipWidth * 40)} 110 
                  L${50 + (current.hipWidth * ideal.shoulderToHipRatio * 40)} 55 Z`} 
              fill="#F59E0B" 
            />
            
            {/* Hips */}
            <rect 
              x={50 - (current.hipWidth * 40)} 
              y="110" 
              width={current.hipWidth * 80} 
              height="10" 
              fill="#F59E0B" 
              rx="5"
            />
            
            {/* Legs */}
            <rect x="40" y="120" width="8" height="70" fill="#F59E0B" rx="4" />
            <rect x="52" y="120" width="8" height="70" fill="#F59E0B" rx="4" />
          </svg>
          <p className="text-xs mt-2">Ideal Proportions</p>
        </div>
      </div>
    </div>
  );
  
  return (
    <div className="bg-gray-900 text-white p-6 rounded-lg shadow-lg mb-6">
      <h2 className="text-xl font-bold mb-3 text-center">Proportion Analysis</h2>
      
      {/* Data source indicator */}
      <div className="flex justify-center mb-4">
        {isRealImageData ? (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <span className="mr-1">📸</span> Based on your actual photo
          </span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            <span className="mr-1">⚠️</span> Estimated model (approximation)
          </span>
        )}
      </div>
      
      <div className="mb-4">
        <div className="flex justify-between mb-1">
          <span className="text-sm">Your Shoulder-to-Hip Ratio: {current.shoulderToHipRatio.toFixed(2)}</span>
          <span className="text-sm text-yellow-300 relative group">
            Ideal: {ideal.shoulderToHipRatio.toFixed(2)} (Golden Ratio)
            <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 absolute bottom-full right-0 mb-2 w-60 bg-black text-white text-xs rounded p-2 shadow-lg pointer-events-none z-10">
              <p className="font-semibold mb-1">Golden Ratio (1.618):</p>
              <p>The shoulder-to-hip ratio is calculated by dividing your shoulder width by hip width. A ratio of 1.618 (the golden ratio or φ) is considered aesthetically optimal across cultures and history.</p>
              <p className="mt-1">The closer your ratio is to 1.618, the higher your aesthetic score.</p>
            </div>
          </span>
        </div>
        <div className="w-full bg-gray-800 rounded-full h-2.5">
          <div 
            className="bg-yellow-300 h-2.5 rounded-full" 
            style={{ width: `${shoulderToHipProgress}%` }}
          />
        </div>
      </div>
      
      <div className="mt-6">
        <h3 className="font-semibold mb-4 text-center relative group">
          Visual Comparison
          <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 bg-black text-white text-xs rounded p-2 shadow-lg pointer-events-none z-10">
            <p className="font-semibold mb-1">How Proportions Are Measured:</p>
            <p>The visualization displays your body proportions based on {isRealImageData ? 'measurements from your uploaded photo' : 'our estimated model'}, with emphasis on shoulder width and hip width.</p>
            <p className="mt-1">The ideal visualization shows the golden ratio proportions (1.618) applied to your frame.</p>
          </div>
        </h3>
        
        {/* Visual comparison - silhouettes */}
        {renderSilhouettes()}
      </div>
      
      {improvementAreas.length > 0 && (
        <div className="mt-6">
          <h3 className="font-semibold mb-2 relative group">
            Optimization Opportunities
            <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 absolute bottom-full left-0 mb-2 w-64 bg-black text-white text-xs rounded p-2 shadow-lg pointer-events-none z-10">
              <p className="font-semibold mb-1">How Recommendations Are Generated:</p>
              <p>These suggestions are based on analyzing the difference between your current proportions and ideal proportions according to the golden ratio and biomechanical principles.</p>
              <p className="mt-1">Recommendations target the areas where improvements would most significantly impact your overall aesthetic and performance scores.</p>
            </div>
          </h3>
          <ul className="list-disc pl-5 text-sm">
            {improvementAreas.map((area, index) => (
              <li key={index} className="mb-1">{area}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ProportionsCard; 