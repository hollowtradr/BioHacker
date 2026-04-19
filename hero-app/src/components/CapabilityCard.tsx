import React from 'react';

interface CapabilityCardProps {
  predictedFeats: {
    run5k?: string;
    deadlift?: string;
    lifespanGain?: string;
  };
  className?: string;
}

export default function CapabilityCard({
  predictedFeats,
  className = '',
}: CapabilityCardProps) {
  return (
    <div className={`bg-gray-900 p-6 rounded-lg ${className}`}>
      <h2 className="text-xl font-semibold mb-4">Predicted Feats</h2>
      
      <ul className="space-y-4">
        <li className="flex justify-between items-center">
          <div>
            <span className="text-gray-400 block text-sm">Predicted 5K Run</span>
            <span className="text-2xl font-bold">{predictedFeats.run5k || '—'}</span>
          </div>
          <div className="bg-gray-800 p-2 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
        </li>
        
        <li className="flex justify-between items-center">
          <div>
            <span className="text-gray-400 block text-sm">Predicted Deadlift</span>
            <span className="text-2xl font-bold">{predictedFeats.deadlift || '—'}</span>
          </div>
          <div className="bg-gray-800 p-2 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
        </li>
        
        <li className="flex justify-between items-center">
          <div>
            <span className="text-gray-400 block text-sm">Predicted Lifespan Gain</span>
            <span className="text-2xl font-bold">{predictedFeats.lifespanGain || '—'}</span>
          </div>
          <div className="bg-gray-800 p-2 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
        </li>
      </ul>
      
      <div className="mt-4 pt-4 border-t border-gray-800">
        <p className="text-xs text-gray-500 text-center">
          These predictions represent your potential capabilities based on your Apex Form.
        </p>
      </div>
    </div>
  );
} 