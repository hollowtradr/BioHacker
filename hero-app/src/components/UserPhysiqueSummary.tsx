import React from 'react';

interface UserPhysiqueSummaryProps {
  score: number;
  proportions: {
    shoulderToHipRatio: number;
  };
  estimates?: {
    height: string;
    weight: string;
    bmi: number;
  };
  capabilities: {
    run5k: string;
    deadlift: string;
    lifespanGain: string;
  };
  type: 'current' | 'ideal';
}

const UserPhysiqueSummary: React.FC<UserPhysiqueSummaryProps> = ({
  score,
  proportions,
  estimates,
  capabilities,
  type
}) => {
  const isIdeal = type === 'ideal';
  const getBmiCategory = (bmi: number) => {
    if (bmi < 18.5) return 'Underweight';
    if (bmi < 25) return 'Healthy';
    if (bmi < 30) return 'Overweight';
    return 'Obese';
  };
  
  return (
    <div className="w-full">
      {/* Summary Header */}
      <div className="flex justify-between items-center mb-3">
        <div className="text-sm text-gray-400">Apex Score</div>
        <div className={`text-lg font-semibold ${isIdeal ? 'text-yellow-400' : 'text-white'}`}>
          {score}
        </div>
      </div>
      
      {/* Proportions */}
      <div className="mb-4 p-4 backdrop-blur-sm bg-gray-950/50 rounded-lg border border-gray-800/80">
        <div className="mb-3 text-sm flex justify-between items-center">
          <span className="text-gray-400">Shoulder-to-Hip Ratio: </span>
          <span className={isIdeal 
            ? 'bg-clip-text text-transparent bg-gradient-to-r from-yellow-300 to-yellow-500 font-medium' 
            : 'text-white'
          }>
            {proportions.shoulderToHipRatio.toFixed(2)}
            {isIdeal && (
              <span className="ml-1 text-xs text-yellow-600">(Golden Ratio)</span>
            )}
          </span>
        </div>
        
        {estimates && (
          <>
            <div className="mb-3 text-sm flex justify-between items-center">
              <span className="text-gray-400">Height: </span>
              <span className="text-white">{estimates.height}</span>
            </div>
            
            <div className="mb-3 text-sm flex justify-between items-center">
              <span className="text-gray-400">Weight: </span>
              <span className={isIdeal ? 'text-yellow-400' : 'text-white'}>
                {estimates.weight}
              </span>
            </div>
            
            <div className="text-sm flex justify-between items-center">
              <span className="text-gray-400">BMI: </span>
              <span className="flex items-center">
                <span className={isIdeal ? 'text-yellow-400' : 'text-white'}>
                  {estimates.bmi.toFixed(1)}
                </span>
                <span className="ml-1 text-xs text-gray-500">
                  ({getBmiCategory(estimates.bmi)})
                </span>
              </span>
            </div>
          </>
        )}
      </div>
      
      {/* Physical Capabilities */}
      <div className="text-sm text-gray-400 mb-2">Performance Capabilities</div>
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className={`backdrop-blur-sm ${isIdeal ? 'bg-yellow-900/10' : 'bg-gray-900/70'} p-3 rounded-lg text-center border ${isIdeal ? 'border-yellow-800/30' : 'border-gray-800/50'}`}>
          <div className="text-xs text-gray-500 mb-1">5K Run</div>
          <div className={`text-sm font-medium ${isIdeal ? 'text-yellow-400' : 'text-white'}`}>
            {capabilities.run5k}
          </div>
        </div>
        
        <div className={`backdrop-blur-sm ${isIdeal ? 'bg-yellow-900/10' : 'bg-gray-900/70'} p-3 rounded-lg text-center border ${isIdeal ? 'border-yellow-800/30' : 'border-gray-800/50'}`}>
          <div className="text-xs text-gray-500 mb-1">Deadlift</div>
          <div className={`text-sm font-medium ${isIdeal ? 'text-yellow-400' : 'text-white'}`}>
            {capabilities.deadlift}
          </div>
        </div>
        
        <div className={`backdrop-blur-sm ${isIdeal ? 'bg-yellow-900/10' : 'bg-gray-900/70'} p-3 rounded-lg text-center border ${isIdeal ? 'border-yellow-800/30' : 'border-gray-800/50'}`}>
          <div className="text-xs text-gray-500 mb-1">Lifespan</div>
          <div className={`text-sm font-medium ${isIdeal ? 'text-yellow-400' : 'text-white'}`}>
            {capabilities.lifespanGain}
          </div>
        </div>
      </div>
      
      {/* Highlight for ideal physique */}
      {isIdeal && (
        <div className="text-center mt-4">
          <div className="inline-block px-4 py-1.5 bg-gradient-to-r from-yellow-800/30 to-yellow-700/30 backdrop-blur-sm rounded-full text-xs font-medium text-yellow-400 border border-yellow-800/30">
            Golden Ratio Optimized
          </div>
        </div>
      )}
    </div>
  );
};

export default UserPhysiqueSummary; 