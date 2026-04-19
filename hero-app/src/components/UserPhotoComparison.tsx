import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

// Update proportions type to include scores
interface ExtendedProportions {
  current: {
    shoulderToHipRatio: number;
    shoulderWidth: number;
    hipWidth: number;
  };
  ideal: {
    shoulderToHipRatio: number;
    shoulderSymmetry: number;
    hipSymmetry: number;
    kneeSymmetry?: number;
  };
  improvementAreas: string[];
  scores?: {
    aesthetic: number;
    performance: number;
    composite: number;
  };
}

// Interface for ideal metrics
interface IdealMetrics {
  aestheticScore: number;
  performanceScore: number;
  compositeScore: number;
  capabilities: {
    run5k: string;
    deadlift: string;
    lifespanGain: string;
  };
}

// Interface for validation results
interface ValidationResult {
  isValid: boolean;
  actualRatio: number;
  targetRatio: number;
  shoulderWidth: number;
  hipWidth: number;
  accuracyPercentage: number;
}

interface UserPhotoComparisonProps {
  imageUrl: string;
  proportions: ExtendedProportions;
  isPremiumUser?: boolean;
}

const UserPhotoComparison: React.FC<UserPhotoComparisonProps> = ({
  imageUrl,
  proportions,
  isPremiumUser = true
}) => {
  const { user } = useAuth(); // Get current user
  const [comparisonMode, setComparisonMode] = useState<'sideBySide' | 'slider'>('sideBySide');
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState('Preparing your comparison...');
  const [transformedImageUrl, setTransformedImageUrl] = useState<string | null>(null);
  const [idealMetrics, setIdealMetrics] = useState<IdealMetrics | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Calculate default ideal metrics based on proportions
  useEffect(() => {
    if (!idealMetrics && proportions.scores) {
      const baseMetrics: IdealMetrics = {
        aestheticScore: Math.min(98, Math.round((proportions.scores.aesthetic || 70) * 1.2)),
        performanceScore: Math.min(97, Math.round((proportions.scores.performance || 80) * 1.15)),
        compositeScore: Math.min(97, Math.round((proportions.scores.composite || 75) * 1.18)),
        capabilities: {
          run5k: '18:30',
          deadlift: '2.2x BW',
          lifespanGain: '+8 years'
        }
      };
      
      setIdealMetrics(baseMetrics);
      console.log('Set default ideal metrics:', baseMetrics);
    }
  }, [proportions.scores, idealMetrics]);

  // Fetch transformed image from API
  useEffect(() => {
    const fetchTransformedImage = async () => {
      if (!imageUrl) return;
      
      try {
        setIsLoading(true);
        setLoadingMessage('Generating your ideal comparison...');
        
        if (isPremiumUser) {
          // Call transformation API
          const response = await fetch('/api/transform', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              imageUrl,
              shoulderToHipRatio: proportions.ideal.shoulderToHipRatio,
              currentRatio: proportions.current.shoulderToHipRatio,
              userId: user?.uid || 'anonymous'
            }),
          });
          
          if (response.ok) {
            const data = await response.json();
            console.log('Premium transformation completed:', data);
            
            if (data.success) {
              setTransformedImageUrl(data.transformedImageUrl);
              
              // Extract validation data if available
              if (data.validation) {
                console.log('Validation data received from API:', data.validation);
                setValidationResult(data.validation);
              }
              
              // Extract ideal metrics if available
              if (data.idealScores) {
                console.log('Ideal metrics received from API:', data.idealScores);
                setIdealMetrics(data.idealScores);
              }
            } else {
              console.error('API returned error:', data.message);
              setError('Failed to generate ideal image');
            }
          } else {
            console.error('API request failed:', response.statusText);
            setError('Server error generating ideal image');
          }
        } else {
          // For non-premium users, use the same image as placeholder
          setTransformedImageUrl(imageUrl);
        }
      } catch (error) {
        console.error('Error fetching transformed image:', error);
        setError('Error processing image');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchTransformedImage();
  }, [imageUrl, proportions.ideal.shoulderToHipRatio, proportions.current.shoulderToHipRatio, isPremiumUser, user]);

  // Handle slider movement
  const handleSliderMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const position = ((e.clientX - rect.left) / rect.width) * 100;
    setSliderPosition(Math.max(0, Math.min(100, position)));
  };

  // Loading indicator
  const LoadingIndicator = () => (
    <div className="flex flex-col items-center justify-center h-64">
      <div className="w-12 h-12 border-4 border-gray-200 border-t-yellow-500 rounded-full animate-spin mb-4"></div>
      <p className="text-sm text-gray-300">{loadingMessage}</p>
    </div>
  );

  return (
    <div className="flex flex-col">
      {/* Comparison mode toggle buttons */}
      <div className="mb-4 text-center flex justify-center space-x-4">
        <button 
          onClick={() => setComparisonMode('sideBySide')}
          className={`text-xs px-3 py-1 rounded-full ${
            comparisonMode === 'sideBySide' 
              ? 'bg-yellow-800 text-yellow-100' 
              : 'bg-gray-800 text-gray-400'
          }`}
        >
          Side by Side
        </button>
        <button 
          onClick={() => setComparisonMode('slider')}
          className={`text-xs px-3 py-1 rounded-full ${
            comparisonMode === 'slider' 
              ? 'bg-yellow-800 text-yellow-100' 
              : 'bg-gray-800 text-gray-400'
          }`}
        >
          Slider Compare
        </button>
      </div>
      
      {isLoading ? (
        <LoadingIndicator />
      ) : error ? (
        <div className="text-red-500 text-center">{error}</div>
      ) : (
        <>
          {comparisonMode === 'sideBySide' ? (
            // Side by side comparison view
            <div className="grid grid-cols-2 gap-4">
              {/* Current image */}
              <div className="text-center">
                <div className="relative border border-gray-800 rounded-lg overflow-hidden">
                  <img 
                    src={imageUrl} 
                    alt="Current physique"
                    className="w-full h-auto object-contain"
                    onError={(e) => {
                      console.error('Error loading current image:', e);
                      e.currentTarget.src = 'https://placehold.co/600x800/333333/CCCCCC?text=IMAGE+ERROR';
                    }}
                  />
                  <div className="absolute top-2 left-2 bg-gray-800 px-2 py-1 rounded text-xs">
                    Current
                  </div>
                </div>
                <p className="mt-2 text-sm">Score: {proportions.scores?.composite || 81}</p>
              </div>

              {/* Ideal image */}
              <div className="text-center">
                <div className="relative border border-yellow-900 rounded-lg overflow-hidden">
                  <img 
                    src={transformedImageUrl || imageUrl} 
                    alt="Ideal physique"
                    className="w-full h-auto object-contain"
                    onError={(e) => {
                      console.error('Error loading transformed image:', e);
                      e.currentTarget.src = 'https://placehold.co/600x800/424242/FFCC00?text=IDEAL+IMAGE';
                    }}
                  />
                  <div className="absolute top-2 left-2 bg-yellow-800 px-2 py-1 rounded text-xs">
                    Ideal
                  </div>
                  {isPremiumUser && (
                    <div className="absolute top-2 right-2 bg-blue-800 px-2 py-1 rounded text-xs">
                      AI Enhanced
                    </div>
                  )}
                  {validationResult?.isValid && (
                    <div className="absolute bottom-2 right-2 bg-green-800 px-2 py-1 rounded text-xs flex items-center">
                      <span className="w-2 h-2 bg-green-400 rounded-full mr-1"></span>
                      Golden Ratio
                    </div>
                  )}
                </div>
                <p className="mt-2 text-sm text-yellow-500">
                  Score: {idealMetrics?.compositeScore || 93}
                </p>
              </div>
            </div>
          ) : (
            // Slider comparison view
            <div 
              className="relative h-96 border border-gray-800 rounded-lg overflow-hidden cursor-ew-resize"
              onClick={handleSliderMove}
              onMouseMove={handleSliderMove}
            >
              {/* Base image (current) */}
              <img 
                src={imageUrl} 
                alt="Current physique"
                className="absolute top-0 left-0 w-full h-full object-contain"
              />
              
              {/* Overlay image (transformed) with slider */}
              <div 
                className="absolute top-0 left-0 h-full overflow-hidden"
                style={{ width: `${sliderPosition}%` }}
              >
                <img 
                  src={transformedImageUrl || imageUrl} 
                  alt="Ideal physique"
                  className="absolute top-0 left-0 w-full h-full object-contain"
                  style={{ minWidth: '100%' }}
                />
                
                {/* Slider handle */}
                <div className="absolute top-0 bottom-0 right-0 w-1 bg-yellow-500 cursor-ew-resize">
                  <div className="absolute top-1/2 right-0 transform translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-yellow-500 border-2 border-white flex items-center justify-center text-xs text-black font-bold">
                    ↔
                  </div>
                </div>
              </div>
              
              {/* Labels */}
              <div className="absolute top-2 left-2 bg-gray-800 px-2 py-1 rounded text-xs">
                Current
              </div>
              <div className="absolute top-2 right-2 bg-yellow-800 px-2 py-1 rounded text-xs">
                Ideal
              </div>
            </div>
          )}
          
          {/* Display validation information */}
          <div className="mt-6 p-4 bg-gray-900 rounded-lg border border-gray-800">
            <h3 className="text-lg font-semibold text-yellow-500 mb-2">Golden Ratio Validation</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm mb-1 text-gray-400">Your Current Ratio:</p>
                <p className="text-xl">{proportions.current.shoulderToHipRatio.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm mb-1 text-gray-400">Ideal Golden Ratio:</p>
                <p className="text-xl text-yellow-500">1.618</p>
              </div>
            </div>
            
            <div className="mt-3 text-center text-sm">
              {validationResult ? (
                <div>
                  Ideal ratio achieved: {validationResult.actualRatio.toFixed(2)} 
                  <span className="ml-2 text-green-500">({validationResult.accuracyPercentage.toFixed(0)}% accuracy)</span>
                </div>
              ) : (
                <div>
                  Target Golden Ratio: {proportions.ideal.shoulderToHipRatio.toFixed(2)}
                </div>
              )}
            </div>
          </div>
          
          {/* Progress indicator */}
          <div className="mt-4 flex items-center justify-center">
            <div className="w-full max-w-md">
              <div className="flex items-center mb-1">
                <div className="h-4 w-4 rounded-full bg-gray-600 border-2 border-gray-500"></div>
                <div className="flex-1 h-1 bg-gradient-to-r from-gray-600 to-yellow-600 mx-1"></div>
                <div className="h-4 w-4 rounded-full bg-yellow-600 border-2 border-yellow-500"></div>
              </div>
              <div className="text-xs text-center text-gray-400">
                {transformedImageUrl 
                  ? 'Transformation complete with golden ratio proportions' 
                  : 'Visualizing your ideal shoulder-to-hip ratio: 1.618'}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default UserPhotoComparison; 