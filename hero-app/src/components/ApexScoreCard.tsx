import React from 'react';

interface ApexScoreCardProps {
  aestheticScore: number;
  performanceScore: number;
  compositeScore: number;
  className?: string;
}

export default function ApexScoreCard({
  aestheticScore,
  performanceScore,
  compositeScore,
  className = '',
}: ApexScoreCardProps) {
  return (
    <div className={`backdrop-blur-sm bg-black/30 border border-yellow-900/20 rounded-xl shadow-xl ${className}`}>
      {/* Top section with gold accent */}
      <div className="p-6 relative overflow-hidden">
        {/* Gold accent line */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-yellow-700 via-yellow-400 to-yellow-700"></div>
        
        {/* Subtle radial glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full bg-yellow-500/5 blur-3xl pointer-events-none"></div>
        
        <h2 className="text-xl font-semibold mb-4 flex items-center">
          <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full mr-2"></span>
          Apex Score
        </h2>
        
        <div className="text-5xl font-bold text-center mb-6 relative">
          {/* Score with subtle gold glow */}
          <span className="relative">
            <span className="absolute inset-0 blur-sm text-yellow-400/50">{compositeScore}</span>
            <span className="relative bg-clip-text text-transparent bg-gradient-to-b from-yellow-200 to-yellow-600">{compositeScore}</span>
          </span>
        </div>
        
        <div className="space-y-4 relative z-10">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-400">Aesthetic Score</span>
              <span className="font-medium text-yellow-400">{aestheticScore}</span>
            </div>
            <div className="w-full bg-gray-800/80 rounded-full h-1.5 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-yellow-600 to-yellow-400 h-1.5 rounded-full" 
                style={{ width: `${aestheticScore}%` }}
              ></div>
            </div>
          </div>
          
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-400">Performance Score</span>
              <span className="font-medium text-yellow-400">{performanceScore}</span>
            </div>
            <div className="w-full bg-gray-800/80 rounded-full h-1.5 overflow-hidden">
              <div 
                className="bg-gradient-to-r from-yellow-600 to-yellow-400 h-1.5 rounded-full" 
                style={{ width: `${performanceScore}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>
      
      <div className="px-6 py-4 border-t border-yellow-900/20 bg-black/40">
        <p className="text-xs text-gray-500 text-center">
          Your Apex Score represents your overall optimization potential across aesthetics and performance metrics.
        </p>
      </div>
    </div>
  );
} 