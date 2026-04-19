import React from 'react';

interface OptimizationPathProps {
  proportions: {
    current: {
      shoulderToHipRatio: number;
      shoulderWidth: number;
      hipWidth: number;
    };
    ideal: {
      shoulderToHipRatio: number;
      shoulderSymmetry: number;
      hipSymmetry: number;
      kneeSymmetry: number;
    };
    improvementAreas: string[];
  };
  physicalEstimates: {
    currentHeight: string;
    currentWeight: string;
    idealWeight: string;
    changeRequired: string;
    bmi: { current: number; ideal: number };
  } | null;
}

const OptimizationPath: React.FC<OptimizationPathProps> = ({ proportions, physicalEstimates }) => {
  // Calculate optimization steps based on proportions
  const getOptimizationSteps = () => {
    const steps = [];
    const currentRatio = proportions.current.shoulderToHipRatio;
    const idealRatio = proportions.ideal.shoulderToHipRatio;
    
    // Add primary optimization steps based on improvement areas
    if (proportions.improvementAreas.length > 0) {
      for (let i = 0; i < Math.min(3, proportions.improvementAreas.length); i++) {
        steps.push({
          title: proportions.improvementAreas[i],
          description: getDescriptionForArea(proportions.improvementAreas[i]),
        });
      }
    }
    
    // Add shoulder/hip ratio adjustment if needed
    if (Math.abs(currentRatio - idealRatio) > 0.1) {
      if (currentRatio < idealRatio) {
        steps.push({
          title: "Increase shoulder width",
          description: "Focus on lateral deltoid training to widen shoulders relative to hips."
        });
      } else {
        steps.push({
          title: "Hip/core development",
          description: "Focus on balanced development between upper and lower body."
        });
      }
    }
    
    // Add physique-based recommendation
    if (physicalEstimates) {
      const weightChange = physicalEstimates.changeRequired;
      if (weightChange.includes("Gain")) {
        steps.push({
          title: "Lean muscle gain",
          description: `${weightChange} of quality muscle tissue through progressive overload and proper nutrition.`
        });
      } else if (weightChange.includes("Lose")) {
        steps.push({
          title: "Strategic fat loss",
          description: `${weightChange} through caloric deficit while maintaining muscle mass.`
        });
      }
    }
    
    // Ensure at least 3 steps
    while (steps.length < 3) {
      steps.push({
        title: "Balanced development",
        description: "Continue focused training with proper nutrition for overall strength and aesthetics."
      });
    }
    
    return steps.slice(0, 3); // Return maximum 3 steps
  };
  
  // Helper to get descriptions for improvement areas
  const getDescriptionForArea = (area: string) => {
    const descriptions: {[key: string]: string} = {
      "posture": "Strengthen posterior chain and core muscles to improve standing alignment.",
      "shoulder development": "Focus on all three deltoid heads for balanced shoulder development.",
      "hip symmetry": "Address muscle imbalances through unilateral training movements.",
      "leg development": "Progressive lower body training focusing on quadriceps and hamstrings.",
      "core strength": "Develop abdominal and lower back muscles to improve stability and appearance."
    };
    
    return descriptions[area.toLowerCase()] || "Focus on this area through targeted training protocols.";
  };
  
  const steps = getOptimizationSteps();
  
  return (
    <div className="mt-4">
      <div className="flex justify-between mb-2">
        <h3 className="text-sm font-medium">Optimization Path</h3>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {steps.map((step, index) => (
          <div 
            key={index}
            className="flex items-start bg-gray-950 p-3 rounded-lg border border-gray-800"
          >
            <div className="mr-3 h-6 w-6 bg-yellow-700 rounded-full flex items-center justify-center text-sm">
              {index + 1}
            </div>
            <div>
              <h4 className="text-sm font-medium text-yellow-500">{step.title}</h4>
              <p className="text-xs text-gray-400 mt-1">{step.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default OptimizationPath; 